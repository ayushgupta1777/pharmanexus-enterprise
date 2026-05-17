// backend/src/services/procurementAgentSystem.js
const mongoose = require('mongoose');
const { OpenAI } = require('openai');
const Tablet = require('../models/Tablet');
const Bill = require('../models/Bill');
const Vendor = require('../models/Vendor');
const StockRequest = require('../models/StockRequest');

// Shared State Structure for the Pipeline
class ProcurementState {
  constructor(tabletId, budgetLimit = 5000) {
    this.tabletId = tabletId;
    this.tabletName = "";
    this.currentStockPacks = 0;
    this.minStockLevel = 0;
    this.unitsSoldLastMonth = 0;
    
    // Calculated recommendations
    this.recommendedOrderPacks = 0;
    this.urgencyLevel = "Medium";
    this.reasoning = "";
    
    // Vendor options & selection
    this.vendorOptions = [];
    this.selectedVendor = null; // Full Vendor Object
    this.pricePerPack = 0;
    this.totalCost = 0;
    
    // Audit & Negotiation State
    this.budgetLimit = budgetLimit;
    this.auditApproved = false;
    this.auditMessage = "";
    this.negotiationCount = 0;
    
    // Logs for the interactive frontend terminal
    this.logs = [];
    
    // Final output ID
    this.draftedRequestId = null;
  }
  
  addLog(agentName, message) {
    const timestamp = new Date().toLocaleTimeString();
    this.logs.push({
      timestamp,
      agent: agentName,
      message
    });
    console.log(`[${agentName}] ${message}`);
  }
}

// Helper to initialize OpenAI securely
function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey.includes('YOUR_ACTUAL_API_KEY') || apiKey.includes('your_copied_sk')) {
    return null;
  }
  return new OpenAI({ apiKey });
}

// =========================================================
// AGENT 1: 📈 THE DEMAND FORECASTER AGENT
// =========================================================
async function demandForecasterAgent(state, openai) {
  state.addLog("Demand Forecaster", `Auditing sales velocity for tablet ID: ${state.tabletId}...`);
  
  const tablet = await Tablet.findById(state.tabletId);
  if (!tablet) {
    throw new Error(`Tablet not found: ${state.tabletId}`);
  }
  
  state.tabletName = tablet.displayName || tablet.name;
  state.currentStockPacks = tablet.stock || 0;
  state.minStockLevel = tablet.minStockLevel || 10;
  
  // Real DB Analysis: Query total loose units sold in the past 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  const salesResult = await Bill.aggregate([
    {
      $match: {
        status: 'Completed',
        createdAt: { $gte: thirtyDaysAgo }
      }
    },
    { $unwind: '$items' },
    {
      $match: {
        'items.tablet': new mongoose.Types.ObjectId(state.tabletId)
      }
    },
    {
      $group: {
        _id: null,
        totalUnits: { $sum: '$items.quantity' }
      }
    }
  ]);
  
  const totalUnitsSold = salesResult[0]?.totalUnits || 0;
  state.unitsSoldLastMonth = totalUnitsSold;
  
  const unitsPerPack = tablet.packaging?.unitsPerPack || 10;
  const packsSoldLastMonth = Math.ceil(totalUnitsSold / unitsPerPack);
  
  state.addLog("Demand Forecaster", `Found ${totalUnitsSold} loose units (~${packsSoldLastMonth} packs) sold in the past 30 days.`);
  
  let aiRecommendation = null;
  let reason = "";
  
  if (openai) {
    try {
      state.addLog("Demand Forecaster", "Requesting LLM seasonal and demand forecast analysis...");
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert pharmaceutical demand forecaster. Analyze the current inventory metrics and determine:
            1. Recommended replenishment quantity (in packs).
            2. Urgency level ('Low', 'Medium', 'High', 'Critical').
            3. Detailed reason explaining your analysis (seasonal factors, low stock trigger, etc.).
            
            Output ONLY a strict JSON object:
            {"recommendedPacks": number, "urgency": "...", "reason": "..."}`
          },
          {
            role: "user",
            content: `Medicine Name: ${state.tabletName}
            Current Stock (Packs): ${state.currentStockPacks}
            Minimum Stock Level (Packs): ${state.minStockLevel}
            Packs Sold Last Month: ${packsSoldLastMonth}
            Units Sold Last Month: ${totalUnitsSold}
            Units Per Pack: ${unitsPerPack}`
          }
        ],
        response_format: { type: "json_object" }
      });
      
      const result = JSON.parse(response.choices[0].message.content);
      aiRecommendation = result.recommendedPacks;
      state.urgencyLevel = result.urgency;
      reason = result.reason;
    } catch (err) {
      state.addLog("Demand Forecaster", `AI forecast failed, falling back to offline mathematical forecasting: ${err.message}`);
    }
  }
  
  // Fallback / Offline deterministic calculation
  if (!aiRecommendation) {
    const safetyBuffer = state.minStockLevel * 2;
    const computedReplenish = Math.max(safetyBuffer, packsSoldLastMonth * 1.5);
    aiRecommendation = Math.ceil(computedReplenish - state.currentStockPacks);
    if (aiRecommendation <= 0) aiRecommendation = state.minStockLevel * 2; // base reorder
    
    // Determine urgency dynamically
    if (state.currentStockPacks === 0) {
      state.urgencyLevel = "Critical";
    } else if (state.currentStockPacks <= state.minStockLevel / 2) {
      state.urgencyLevel = "High";
    } else {
      state.urgencyLevel = "Medium";
    }
    
    reason = `Inventory fell below min stock level (${state.minStockLevel} packs). Sales velocity was ${packsSoldLastMonth} packs/month. Applying safety multiplier of 1.5x to prevent stockout.`;
  }
  
  state.recommendedOrderPacks = aiRecommendation;
  state.reasoning = reason;
  state.addLog("Demand Forecaster", `Forecast completed. Suggested order: ${state.recommendedOrderPacks} packs. Urgency: ${state.urgencyLevel}.`);
  state.addLog("Demand Forecaster", `Reason: "${state.reasoning}"`);
}

// =========================================================
// AGENT 2: 💼 THE VENDOR SOURCING AGENT
// =========================================================
async function vendorSourcingAgent(state, openai, budgetEnforcementQty = null) {
  state.addLog("Vendor Sourcer", "Sourcing suppliers and auditing pricing sheets...");
  
  const tablet = await Tablet.findById(state.tabletId).populate('suppliers.vendor');
  
  // Fetch all active Vendors in the database to cross-reference categories and pricing
  const allVendors = await Vendor.find({ isActive: true });
  
  if (allVendors.length === 0) {
    throw new Error("No active suppliers found in database to fulfill request.");
  }
  
  const options = [];
  
  // 1. Gather all suppliers already registered in the Tablet document
  if (tablet.suppliers && tablet.suppliers.length > 0) {
    tablet.suppliers.forEach(s => {
      if (s.vendor && s.vendor.isActive) {
        options.push({
          vendorId: s.vendor._id,
          name: s.vendor.name,
          company: s.vendor.company,
          pricePerPack: s.supplierPrice || tablet.packaging.packPrice || 50,
          leadTimeDays: s.vendor.paymentTerms?.creditDays || 30, // proxy lead time
          onTimeDelivery: s.vendor.performance?.onTimeDeliveryRate || 100,
          isPreferred: s.isPreferred || false
        });
      }
    });
  }
  
  // 2. If no tablet suppliers exist, match against general vendors matching tablet category
  if (options.length === 0) {
    allVendors.forEach(v => {
      // Check if vendor categories match medicine category (e.g. Antibiotic, Cardio)
      const matchesCategory = v.categories && v.categories.some(cat => 
        cat.toLowerCase() === tablet.category.toLowerCase() || cat === 'General'
      );
      
      if (matchesCategory) {
        options.push({
          vendorId: v._id,
          name: v.name,
          company: v.company,
          pricePerPack: tablet.packaging.packPrice || 50, // default base pack price
          leadTimeDays: 3, // standard default lead time
          onTimeDelivery: v.performance?.onTimeDeliveryRate || 95,
          isPreferred: false
        });
      }
    });
  }
  
  // 3. Fallback: Add the first active vendor if no match found
  if (options.length === 0 && allVendors.length > 0) {
    options.push({
      vendorId: allVendors[0]._id,
      name: allVendors[0].name,
      company: allVendors[0].company,
      pricePerPack: tablet.packaging.packPrice || 50,
      leadTimeDays: 5,
      onTimeDelivery: 90,
      isPreferred: false
    });
  }
  
  state.vendorOptions = options;
  state.addLog("Vendor Sourcer", `Found ${options.length} potential distributor quotes.`);
  
  // Check if we need to enforce a down-negotiated quantity due to budget audits
  const targetQuantity = budgetEnforcementQty || state.recommendedOrderPacks;
  if (budgetEnforcementQty) {
    state.addLog("Vendor Sourcer", `Budget enforcement triggered! Adjusting target order quantity from ${state.recommendedOrderPacks} packs to ${budgetEnforcementQty} packs.`);
    state.recommendedOrderPacks = budgetEnforcementQty;
  }
  
  let chosenOption = null;
  
  if (openai) {
    try {
      state.addLog("Vendor Sourcer", "Consulting LLM Vendor Analyst to pick optimal quote...");
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert pharmaceutical sourcing analyst. Select the best vendor option based on:
            1. Total price per pack (cheapest preferred).
            2. On-time delivery rate (reliability).
            3. Vendor preference (if marked isPreferred).
            
            Return the exact 'name' of the selected vendor in this strict JSON format:
            {"selectedVendorName": "..."}`
          },
          {
            role: "user",
            content: `Wholesale Options: ${JSON.stringify(options)}
            Target Quantity: ${targetQuantity} packs
            Tablet Name: ${state.tabletName}`
          }
        ],
        response_format: { type: "json_object" }
      });
      
      const result = JSON.parse(response.choices[0].message.content);
      chosenOption = options.find(o => o.name === result.selectedVendorName);
    } catch (err) {
      state.addLog("Vendor Sourcer", `LLM selection failed, falling back to programmatic matching: ${err.message}`);
    }
  }
  
  // Programmatic Selector (Fallback / Offline)
  if (!chosenOption) {
    // Sort by: Preferred Supplier first, then cheapest price
    const sorted = [...options].sort((a, b) => {
      if (a.isPreferred && !b.isPreferred) return -1;
      if (!a.isPreferred && b.isPreferred) return 1;
      return a.pricePerPack - b.pricePerPack;
    });
    chosenOption = sorted[0];
  }
  
  state.selectedVendor = await Vendor.findById(chosenOption.vendorId);
  state.pricePerPack = chosenOption.pricePerPack;
  state.totalCost = Number((state.recommendedOrderPacks * state.pricePerPack).toFixed(2));
  
  state.addLog("Vendor Sourcer", `Selected supplier: ${chosenOption.name} (${chosenOption.company})`);
  state.addLog("Vendor Sourcer", `Pack cost: ₹${state.pricePerPack}. Net projected PO value: ₹${state.totalCost}`);
}

// =========================================================
// AGENT 3: 🛡️ THE FINANCIAL RISK AUDITOR AGENT
// =========================================================
async function financialRiskAuditorAgent(state) {
  state.addLog("Financial Auditor", `Auditing cost ₹${state.totalCost} against budget allowance: ₹${state.budgetLimit}...`);
  
  if (state.totalCost > state.budgetLimit) {
    const overrun = state.totalCost - state.budgetLimit;
    state.auditApproved = false;
    state.auditMessage = `REJECTED: Order cost (₹${state.totalCost}) exceeds safety budget buffer limit (₹${state.budgetLimit}) by ₹${overrun.toFixed(2)}.`;
    state.addLog("Financial Auditor", `⚠️ BUDGET EXCEEDED! ${state.auditMessage}`);
  } else {
    state.auditApproved = true;
    state.auditMessage = `APPROVED: Purchase total (₹${state.totalCost}) fits within safety budget limit (₹${state.budgetLimit}).`;
    state.addLog("Financial Auditor", `✅ BUDGET APPROVED. ${state.auditMessage}`);
  }
}

// =========================================================
// AGENT 4: 📝 THE PO DRAFT CLERK AGENT
// =========================================================
async function poDraftClerkAgent(state, requestUserId) {
  state.addLog("PO Draft Clerk", "Formatting final verified Purchase Requisition draft...");
  
  const tablet = await Tablet.findById(state.tabletId);
  
  // Format the reasoning logs nicely to document the AI's smart logic
  const formattedLogs = state.logs
    .map(l => `[${l.timestamp} - ${l.agent}] ${l.message}`)
    .join('\n');
    
  const requestNumber = `SR-AI-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
  
  const newRequest = new StockRequest({
    requestNumber,
    tablet: state.tabletId,
    requestedBy: requestUserId,
    currentStock: state.currentStockPacks,
    requestedQuantity: state.recommendedOrderPacks,
    urgencyLevel: state.urgencyLevel,
    reason: `[AI Procurement Assistant Audit] ${state.reasoning}`,
    estimatedCost: state.totalCost,
    status: "Pending", // Requires final owner verification
    preferredVendor: state.selectedVendor._id,
    adminNotes: `Autonomous Agent Audit Log:\n\n${formattedLogs}`,
    isUrgent: state.urgencyLevel === "High" || state.urgencyLevel === "Critical"
  });
  
  await newRequest.save();
  
  state.draftedRequestId = newRequest._id;
  state.addLog("PO Draft Clerk", `Saved pending Purchase Order draft in MongoDB: ${state.draftedRequestId}`);
  state.addLog("PO Draft Clerk", `Draft Request Number: ${requestNumber}`);
}

// =========================================================
// CENTRAL STATE-MACHINE ORCHESTRATOR
// =========================================================
async function runProcurementOrchestrator(tabletId, budgetLimit, requestUserId) {
  console.log(`\n🚀 Starting Multi-Agent Procurement Orchestrator for Tablet: ${tabletId} | Budget: ₹${budgetLimit}`);
  
  const openai = getOpenAIClient();
  const state = new ProcurementState(tabletId, budgetLimit);
  
  state.addLog("Orchestrator", `Initializing AI Agents team pipeline. OpenAI connectivity: ${openai ? "ONLINE (GPT-4o-mini)" : "OFFLINE (Smart Simulator Mode)"}`);
  
  try {
    // Step 1: Demand Forecaster predicts replenishment need
    await demandForecasterAgent(state, openai);
    
    // Step 2: Sourcing Agent gathers quotes & selects best vendor
    await vendorSourcingAgent(state, openai);
    
    // Step 3: Financial Auditor checks budget compliance
    await financialRiskAuditorAgent(state);
    
    // =========================================================
    // DYNAMIC COLLABORATION LOOP: NEGOTIATE & BACKTRACK IF OVER-BUDGET
    // =========================================================
    const maxNegotiations = 3;
    
    while (!state.auditApproved && state.negotiationCount < maxNegotiations) {
      state.negotiationCount++;
      state.addLog("Orchestrator", `🔄 INITIATING NEGOTIATION CYCLE #${state.negotiationCount} due to budget overrun...`);
      
      // Calculate how many packs we can actually afford under the budget limit
      const affordablePacks = Math.floor(state.budgetLimit / state.pricePerPack);
      
      if (affordablePacks <= 0) {
        state.addLog("Orchestrator", "❌ Budget is too low to purchase even a single pack! Aborting negotiation.");
        break;
      }
      
      state.addLog("Orchestrator", `Feedback to Sourcing Agent: Re-negotiate quantity down to a maximum of ${affordablePacks} packs.`);
      
      // Force the Sourcing Agent to recalculate using the down-negotiated quantity
      await vendorSourcingAgent(state, openai, affordablePacks);
      
      // Re-run the Financial Auditor on the new cost estimate
      await financialRiskAuditorAgent(state);
    }
    
    // Final check
    if (!state.auditApproved) {
      state.addLog("Orchestrator", "⚠️ Pipeline halted. Procurement request could not be negotiated within budget limit.");
      return {
        success: false,
        reason: "BUDGET_OVERRUN",
        logs: state.logs,
        summary: {
          tabletName: state.tabletName,
          recommendedPacks: state.recommendedOrderPacks,
          totalCost: state.totalCost,
          budgetLimit: state.budgetLimit,
          negotiationAttempts: state.negotiationCount
        }
      };
    }
    
    // Step 4: Clerk saves the approved requisition to database
    await poDraftClerkAgent(state, requestUserId);
    
    state.addLog("Orchestrator", "🎉 Autonomous agent procurement cycle completed successfully!");
    
    return {
      success: true,
      requestId: state.draftedRequestId,
      logs: state.logs,
      summary: {
        tabletName: state.tabletName,
        recommendedPacks: state.recommendedOrderPacks,
        urgency: state.urgencyLevel,
        vendorName: state.selectedVendor.name,
        pricePerPack: state.pricePerPack,
        totalCost: state.totalCost,
        negotiationAttempts: state.negotiationCount
      }
    };
    
  } catch (error) {
    state.addLog("Orchestrator", `❌ CRITICAL FAILURE: ${error.message}`);
    console.error("Multi-Agent pipeline aborted:", error);
    return {
      success: false,
      reason: "PIPELINE_ERROR",
      error: error.message,
      logs: state.logs
    };
  }
}

module.exports = { runProcurementOrchestrator };
