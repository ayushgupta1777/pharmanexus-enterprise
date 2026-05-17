// backend/src/controllers/aiProcurementController.js
const mongoose = require('mongoose');
const Tablet = require('../models/Tablet');
const { runProcurementOrchestrator } = require('../services/procurementAgentSystem');

/**
 * Triggers a procurement audit for a single medicine ID using the 4-agent AI pipeline
 */
exports.runProcurementAudit = async (req, res) => {
  try {
    const { tabletId } = req.params;
    const { budgetLimit = 5000 } = req.body;
    
    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(tabletId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medicine (tablet) ID format."
      });
    }

    const tablet = await Tablet.findById(tabletId);
    if (!tablet) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found."
      });
    }

    // Extract requester ID from auth middleware (fallback to new ID for testing)
    const requestUserId = req.user?._id || req.user?.id || new mongoose.Types.ObjectId();

    console.log(`🤖 [AI Procurement Controller] Triggering audit for ${tablet.name}...`);
    
    const result = await runProcurementOrchestrator(
      tabletId,
      parseFloat(budgetLimit),
      requestUserId
    );

    if (!result.success) {
      return res.status(200).json({
        success: false,
        message: "AI Sourcing negotiation halted due to budget constraints or agent error.",
        reason: result.reason,
        summary: result.summary,
        logs: result.logs
      });
    }

    res.status(200).json({
      success: true,
      message: `AI agents successfully negotiated and drafted Purchase Order for ${tablet.name}.`,
      requestId: result.requestId,
      summary: result.summary,
      logs: result.logs
    });

  } catch (error) {
    console.error("AI Procurement single audit error:", error);
    res.status(500).json({
      success: false,
      message: "An internal error occurred during agent orchestration.",
      error: error.message
    });
  }
};

/**
 * Scans MongoDB for all low-stock medicines and processes them concurrently through the AI pipeline
 */
exports.auditAllLowStock = async (req, res) => {
  try {
    const { budgetLimitPerItem = 3000 } = req.body;
    
    // Find all active tablets where stock <= minStockLevel
    const lowStockTablets = await Tablet.find({
      isActive: true,
      $expr: { $lte: ["$stock", "$minStockLevel"] }
    });

    if (lowStockTablets.length === 0) {
      return res.status(200).json({
        success: true,
        message: "All inventory stock levels are healthy! No replenishment audits required.",
        auditsProcessed: 0,
        results: []
      });
    }

    const requestUserId = req.user?._id || req.user?.id || new mongoose.Types.ObjectId();
    console.log(`🤖 [AI Procurement Controller] Auditing ${lowStockTablets.length} low-stock medicines concurrently...`);

    const auditPromises = lowStockTablets.map(tablet => 
      runProcurementOrchestrator(tablet._id, parseFloat(budgetLimitPerItem), requestUserId)
    );

    const auditResults = await Promise.all(auditPromises);
    
    const processedAudits = auditResults.map((result, idx) => ({
      tabletId: lowStockTablets[idx]._id,
      tabletName: lowStockTablets[idx].name,
      success: result.success,
      reason: result.reason || null,
      summary: result.summary || null,
      requestId: result.requestId || null
    }));

    const successCount = processedAudits.filter(a => a.success).length;

    res.status(200).json({
      success: true,
      message: `Successfully processed inventory audit. Compiled ${successCount} new purchase drafts out of ${lowStockTablets.length} low-stock items.`,
      totalLowStockTablets: lowStockTablets.length,
      successCount,
      results: processedAudits
    });

  } catch (error) {
    console.error("AI Procurement bulk audit error:", error);
    res.status(500).json({
      success: false,
      message: "An internal error occurred during bulk inventory orchestration.",
      error: error.message
    });
  }
};
