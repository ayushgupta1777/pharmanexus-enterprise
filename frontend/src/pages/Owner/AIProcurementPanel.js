// src/pages/Owner/AIProcurementPanel.js
import React, { useState, useEffect, useRef } from 'react';
import { 
  Brain, Play, Search, AlertCircle, Sparkles, CheckCircle2, 
  Settings, DollarSign, ArrowRight, ShieldCheck, HelpCircle 
} from 'lucide-react';
import OwnerSidebarNavigation from './OwnerSidebarNavigation';
import '../../Styling/pages/Owner/AIProcurementPanelPremium.css';
import { ownerService } from '../../services/ownerService';

const AIProcurementPanel = () => {
  const [medicines, setMedicines] = useState([]);
  const [filteredMeds, setFilteredMeds] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMed, setSelectedMed] = useState(null);
  const [budgetLimit, setBudgetLimit] = useState(6000);
  
  // Execution states
  const [isRunning, setIsRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState(''); // 'forecaster', 'sourcer', 'auditor', 'clerk', 'done'
  const [terminalLogs, setTerminalLogs] = useState([]);
  const [proposal, setProposal] = useState(null);
  const [approvedState, setApprovedState] = useState(false);
  
  const terminalEndRef = useRef(null);

  // Load all medicines on mount
  useEffect(() => {
    fetchMedicines();
  }, []);

  // Filter medicines based on search term
  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredMeds(medicines);
    } else {
      const filtered = medicines.filter(m => 
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.brand.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredMeds(filtered);
    }
  }, [searchTerm, medicines]);

  // Auto-scroll terminal
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLogs]);

  const fetchMedicines = async () => {
    try {
      // Query low-stock alert items or all medicines to show which ones need replenishment
      const data = await ownerService.getAllMedicines({ limit: 100 });
      if (data && data.medicines) {
        // Filter medicines to show those below min stock or low stock first
        const sorted = data.medicines.sort((a, b) => (a.stock - a.minStockLevel) - (b.stock - b.minStockLevel));
        setMedicines(sorted);
        setFilteredMeds(sorted);
        if (sorted.length > 0) {
          setSelectedMed(sorted[0]);
        }
      }
    } catch (err) {
      console.error("Failed to load medicines:", err);
    }
  };

  // Helper to append logs in a delayed, realistic flow
  const streamLogs = (fullLogs, onComplete) => {
    setTerminalLogs([]);
    let index = 0;
    
    const interval = setInterval(() => {
      if (index < fullLogs.length) {
        const log = fullLogs[index];
        setTerminalLogs(prev => [...prev, log]);
        
        // Update active agent node on the visual tracker
        const agent = log.agent.toLowerCase();
        if (agent.includes("forecaster")) {
          setActiveAgent("forecaster");
        } else if (agent.includes("sourcer")) {
          setActiveAgent("sourcer");
        } else if (agent.includes("auditor")) {
          setActiveAgent("auditor");
        } else if (agent.includes("clerk")) {
          setActiveAgent("clerk");
        } else if (agent.includes("orchestrator")) {
          setActiveAgent("orchestrator");
        }
        
        index++;
      } else {
        clearInterval(interval);
        setActiveAgent("done");
        if (onComplete) onComplete();
      }
    }, 400); // 400ms per log line creates a super immersive effect!
  };

  const handleRunAudit = async (med) => {
    if (isRunning) return;
    
    setIsRunning(true);
    setProposal(null);
    setApprovedState(false);
    setActiveAgent("forecaster");
    
    // Initial loading log
    setTerminalLogs([
      {
        timestamp: new Date().toLocaleTimeString(),
        agent: "Orchestrator",
        message: `Booting Multi-Agent System. Target: ${med.name}...`
      }
    ]);

    try {
      const response = await ownerService.runAIProcurement(med._id, budgetLimit);
      
      // Delay displaying the results to let the logs stream naturally
      streamLogs(response.logs, () => {
        setIsRunning(false);
        if (response.success) {
          setProposal({
            requestId: response.requestId,
            ...response.summary
          });
        } else {
          alert(`AI Sourcing Halted: ${response.message || response.reason}`);
        }
      });

    } catch (err) {
      setIsRunning(false);
      setTerminalLogs(prev => [...prev, {
        timestamp: new Date().toLocaleTimeString(),
        agent: "Orchestrator",
        message: `CRITICAL ERROR: Failed to contact AI API gateway. ${err.message}`
      }]);
    }
  };

  const handleApprovePO = async () => {
    if (!proposal || approvedState) return;
    
    try {
      await ownerService.approveStockRequest(proposal.requestId);
      setApprovedState(true);
      
      // Add a success log to terminal
      setTerminalLogs(prev => [...prev, {
        timestamp: new Date().toLocaleTimeString(),
        agent: "Orchestrator",
        message: `✓ Requisition ID ${proposal.requestId} has been verified and AUTHORIZED by Owner. Sent to suppliers!`
      }]);
      
      // Refresh list to update stock metrics
      fetchMedicines();
      
    } catch (err) {
      alert(`Approval failed: ${err.message}`);
    }
  };

  return (
    <div className="ai-panel-container">
      <OwnerSidebarNavigation currentPage="ai-procurement" />
      
      <div className="ai-panel-content">
        {/* Header Block */}
        <div className="ai-panel-header">
          <div className="ai-header-title">
            <h1>
              <Brain size={28} style={{ verticalAlign: 'middle', marginRight: '8px', color: '#60a5fa' }} />
              Autonomous Inventory Procurement Console
            </h1>
            <p>Deploy specialized AI agents to forecast demand, audit vendor catalogs, and negotiate bulk order pricing.</p>
          </div>
          
          <div className="ai-control-group">
            <div className="ai-budget-control">
              <DollarSign size={18} style={{ color: '#38bdf8' }} />
              <label htmlFor="budgetLimitInput">Financial Buffer Limit (₹):</label>
              <input 
                id="budgetLimitInput"
                type="number" 
                value={budgetLimit} 
                onChange={(e) => setBudgetLimit(Math.max(500, parseInt(e.target.value) || 0))}
              />
            </div>
            
            <button 
              className="ai-run-all-btn"
              disabled={isRunning || filteredMeds.length === 0}
              onClick={() => handleRunAudit(selectedMed)}
            >
              <Play size={18} fill="currentColor" />
              <span>Run AI Sourcing Team</span>
            </button>
          </div>
        </div>

        {/* Dashboard Grid */}
        <div className="ai-dashboard-grid">
          
          {/* Left Side: Medicine selection list */}
          <div className="ai-inventory-card">
            <h2 className="ai-card-title">
              <AlertCircle size={22} />
              Stock Health & Sourcing Targets
            </h2>
            
            {/* Search Input */}
            <div style={{ position: 'relative', marginBottom: '1.2rem' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748b' }} />
              <input 
                type="text" 
                placeholder="Search low stock medicines..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '0.8rem 1rem 0.8rem 2.5rem',
                  color: '#f1f5f9',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
            </div>

            <div className="ai-meds-list">
              {filteredMeds.map(med => {
                const isSelected = selectedMed && selectedMed._id === med._id;
                const isLow = med.stock <= med.minStockLevel;
                const isOut = med.stock === 0;
                
                return (
                  <div 
                    key={med._id} 
                    className={`ai-med-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      if (!isRunning) {
                        setSelectedMed(med);
                        setProposal(null);
                        setTerminalLogs([]);
                        setActiveAgent('');
                      }
                    }}
                  >
                    <div className="ai-med-info">
                      <h4>{med.name} {med.strength}</h4>
                      <span>Brand: {med.brand} • Current: {med.stock} packs</span>
                    </div>
                    <div className="ai-med-status">
                      {isOut ? (
                        <span className="ai-badge out">Out of stock</span>
                      ) : isLow ? (
                        <span className="ai-badge low">Low Stock</span>
                      ) : (
                        <span className="ai-badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>Healthy</span>
                      )}
                      
                      {!isSelected && (
                        <button 
                          className="ai-audit-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMed(med);
                            handleRunAudit(med);
                          }}
                          disabled={isRunning}
                        >
                          <Sparkles size={14} />
                          <span>Audit</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              
              {filteredMeds.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  No replenishment targets match your search.
                </div>
              )}
            </div>

            {/* Visual Agent Flow Tracker */}
            <div className="ai-agent-tracker">
              <h4>Collaborating Agents Pipeline</h4>
              <div className="ai-tracker-flow">
                <div className={`ai-tracker-node ${activeAgent === 'forecaster' ? 'active' : activeAgent === 'sourcer' || activeAgent === 'auditor' || activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>
                  <div className={`ai-node-circle ${activeAgent === 'forecaster' ? 'active' : activeAgent === 'sourcer' || activeAgent === 'auditor' || activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>1</div>
                  <span>Demand Forecaster</span>
                </div>
                <div className={`ai-tracker-node ${activeAgent === 'sourcer' ? 'active' : activeAgent === 'auditor' || activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>
                  <div className={`ai-node-circle ${activeAgent === 'sourcer' ? 'active' : activeAgent === 'auditor' || activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>2</div>
                  <span>Vendor Sourcer</span>
                </div>
                <div className={`ai-tracker-node ${activeAgent === 'auditor' ? 'active' : activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>
                  <div className={`ai-node-circle ${activeAgent === 'auditor' ? 'active' : activeAgent === 'clerk' || activeAgent === 'done' ? 'done' : ''}`}>3</div>
                  <span>Financial Auditor</span>
                </div>
                <div className={`ai-tracker-node ${activeAgent === 'clerk' ? 'active' : activeAgent === 'done' ? 'done' : ''}`}>
                  <div className={`ai-node-circle ${activeAgent === 'clerk' ? 'active' : activeAgent === 'done' ? 'done' : ''}`}>4</div>
                  <span>PO Clerk</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Log Console + Draft Proposals */}
          <div>
            <div className="ai-terminal-card">
              <div className="ai-terminal-header">
                <div className="ai-terminal-dots">
                  <div className="ai-dot red"></div>
                  <div className="ai-dot yellow"></div>
                  <div className="ai-dot green"></div>
                </div>
                <div className="ai-terminal-title">agent-orchestrator.sh</div>
                <div style={{ width: '40px' }}></div>
              </div>
              
              <div className="ai-terminal-logs">
                {terminalLogs.length === 0 ? (
                  <div style={{ color: '#475569', fontStyle: 'italic', padding: '1rem' }}>
                    Select a medicine and click "Run AI Sourcing Team" to view live agent reasoning...
                  </div>
                ) : (
                  terminalLogs.map((log, index) => {
                    const agentClass = log.agent.toLowerCase().replace(/ /g, '-');
                    return (
                      <div key={index} className="ai-log-line">
                        <span className="ai-log-time">[{log.timestamp}]</span>
                        <span className={`ai-log-tag ${agentClass}`}>{log.agent}</span>
                        <span className="ai-log-text">{log.message}</span>
                      </div>
                    );
                  })
                )}
                <div ref={terminalEndRef} />
              </div>
            </div>

            {/* Generated Proposal Card */}
            {proposal ? (
              <div className="ai-proposal-box">
                <div className="ai-proposal-header">
                  <div>
                    <h3>Replenishment Purchase Order Draft</h3>
                    <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Draft ID: {proposal.requestId}</span>
                  </div>
                  <span className="ai-badge" style={{ background: 'rgba(52, 211, 153, 0.15)', color: '#34d399', fontSize: '0.85rem' }}>
                    Audited & Safe
                  </span>
                </div>
                
                <div className="ai-proposal-grid">
                  <div className="ai-proposal-item">
                    <span>Target Medicine</span>
                    <p>{proposal.tabletName}</p>
                  </div>
                  <div className="ai-proposal-item">
                    <span>Negotiated Quantity</span>
                    <p className="highlight">{proposal.recommendedPacks} Packs</p>
                  </div>
                  <div className="ai-proposal-item">
                    <span>Selected Wholesaler</span>
                    <p>{proposal.vendorName}</p>
                  </div>
                  <div className="ai-proposal-item">
                    <span>Total Cost (Net)</span>
                    <p className="cost">₹{proposal.totalCost}</p>
                  </div>
                </div>

                <div className="ai-proposal-reason">
                  <h4>Audited Procurement Justification:</h4>
                  <p>AI Demand Forecaster predicted high safety stock margins. Pricing negotiated successfully with preferred vendor. Order fits within safety financial limit of ₹{budgetLimit} after {proposal.negotiationAttempts} negotiation loops.</p>
                </div>

                <div className="ai-proposal-actions">
                  <button 
                    className="ai-approve-btn"
                    disabled={approvedState}
                    onClick={handleApprovePO}
                    style={{
                      background: approvedState ? '#1e293b' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      cursor: approvedState ? 'default' : 'pointer'
                    }}
                  >
                    {approvedState ? (
                      <>
                        <ShieldCheck size={20} />
                        <span>Requisition Approved & Active</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={20} />
                        <span>Authorize Purchase Requisition</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : isRunning ? (
              <div className="ai-empty-proposal">
                <div className="spinner" style={{
                  border: '3px solid rgba(56, 189, 248, 0.1)',
                  borderTop: '3px solid #38bdf8',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  animation: 'spin 1s linear infinite',
                  marginBottom: '1rem'
                }}></div>
                <span>Agents are actively negotiating supplier price agreements...</span>
              </div>
            ) : (
              <div className="ai-empty-proposal">
                <HelpCircle size={32} />
                <span>No pending procurement drafts generated for this cycle.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIProcurementPanel;
