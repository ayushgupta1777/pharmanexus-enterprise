import React, { useState } from 'react';
import { X, Percent } from 'lucide-react';
import { billService } from '../../services/billService';
import '../../Styling/components/Billing/BillingModalPremium.css';

const BillingModal = ({ cart, onClose, onBillGenerated }) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [globalDiscount, setGlobalDiscount] = useState(''); // ✅ NEW

  const handleDiscountChange = (itemIndex, discount) => {
    const discountValue = Math.min(Math.max(parseFloat(discount) || 0, 0), 100);
    setItemDiscounts(prev => ({
      ...prev,
      [itemIndex]: discountValue
    }));
  };

  // ✅ NEW: Apply global discount to all items with 0% discount
  const handleGlobalDiscountApply = () => {
    if (!globalDiscount || parseFloat(globalDiscount) === 0) return;
    
    const discountValue = Math.min(Math.max(parseFloat(globalDiscount) || 0, 0), 100);
    const newDiscounts = { ...itemDiscounts };
    
    cart?.items?.forEach((item, index) => {
      // Only apply to items with 0% or no discount
      if (!itemDiscounts[index] || itemDiscounts[index] === 0) {
        newDiscounts[index] = discountValue;
      }
    });
    
    setItemDiscounts(newDiscounts);
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let totalDiscount = 0;

    cart?.items?.forEach((item, index) => {
      const itemPrice = item.calculatedPrice || (item.tablet.packaging?.unitPrice * item.quantity);
      subtotal += itemPrice;

      const discount = itemDiscounts[index] || 0;
      const discountAmount = itemPrice * (discount / 100);
      totalDiscount += discountAmount;
    });

    return {
      subtotal: subtotal.toFixed(2),
      totalDiscount: totalDiscount.toFixed(2),
      total: (subtotal - totalDiscount).toFixed(2)
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (customerPhone && customerPhone.length !== 10) {
      setError('Phone number must be 10 digits (or leave blank)');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const billData = {
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim() || null,
        paymentMethod,
        items: cart.items.map((item, index) => ({
          tablet: item.tablet._id,
          quantity: item.quantity,
          price: item.calculatedPrice || (item.tablet.packaging?.unitPrice * item.quantity),
          discountPercentage: itemDiscounts[index] || 0
        }))
      };

      const response = await billService.generateBill(billData);
      
      if (response.bill) {
        await billService.printBillDirect(response.bill._id);
      }

      if (onBillGenerated) {
        onBillGenerated();
      }

      setTimeout(() => {
        onClose();
      }, 500);

    } catch (error) {
      console.error('Bill generation error:', error);
      setError(error.message || 'Failed to generate bill');
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  return (
    <div className="billing-premium-overlay">
      <div className="billing-premium-container">
        <div className="billing-premium-header">
          <div className="billing-premium-header-content">
            <div className="billing-premium-header-icon">💳</div>
            <h2 className="billing-premium-title">Generate Invoice</h2>
          </div>
          <button onClick={onClose} className="billing-premium-close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="billing-premium-form-wrapper">
          <div className="billing-premium-body">
            {error && (
              <div className="billing-premium-error">
                <span className="billing-premium-error-icon">⚠️</span>
                {error}
              </div>
            )}

            <div className="billing-premium-customer-section">
              <h3 className="billing-premium-section-title">Customer Details</h3>
              
              <div className="billing-premium-form-group">
                <label className="billing-premium-label">
                  Customer Name
                  <span className="billing-premium-optional">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Leave blank for Walk-in Customer"
                  className="billing-premium-input"
                />
              </div>

              <div className="billing-premium-form-group">
                <label className="billing-premium-label">
                  Phone Number
                  <span className="billing-premium-optional">(Optional)</span>
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit phone number"
                  className="billing-premium-input"
                />
              </div>

              <div className="billing-premium-form-group">
                <label className="billing-premium-label">Payment Method</label>
                <div className="billing-premium-payment-options">
                  <label className={`billing-premium-payment-option ${paymentMethod === 'cash' ? 'active' : ''}`}>
                    <input
                      type="radio"
                      value="cash"
                      checked={paymentMethod === 'cash'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="billing-premium-payment-icon">💵</span>
                    <span>Cash</span>
                  </label>
                  <label className={`billing-premium-payment-option ${paymentMethod === 'card' ? 'active' : ''}`}>
                    <input
                      type="radio"
                      value="card"
                      checked={paymentMethod === 'card'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="billing-premium-payment-icon">💳</span>
                    <span>Card</span>
                  </label>
                  <label className={`billing-premium-payment-option ${paymentMethod === 'upi' ? 'active' : ''}`}>
                    <input
                      type="radio"
                      value="upi"
                      checked={paymentMethod === 'upi'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="billing-premium-payment-icon">📱</span>
                    <span>UPI</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="billing-premium-items-section">
              <div className="billing-premium-section-header">
                <Percent className="billing-premium-section-icon" />
                <h3 className="billing-premium-section-title">Item Discounts</h3>
              </div>

              {/* ✅ NEW: Global Discount Section */}
              <div style={{
                padding: '12px 16px',
                background: '#F0F9FF',
                borderRadius: '8px',
                marginBottom: '16px',
                border: '1px solid #BFDBFE'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}>
                  <label style={{
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#1E40AF',
                    flex: '0 0 auto'
                  }}>
                    Apply discount to all (0% items):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={globalDiscount}
                    onChange={(e) => setGlobalDiscount(e.target.value)}
                    placeholder="Enter %"
                    style={{
                      width: '100px',
                      padding: '6px 10px',
                      border: '1px solid #93C5FD',
                      borderRadius: '6px',
                      fontSize: '14px',
                      textAlign: 'center'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleGlobalDiscountApply}
                    disabled={!globalDiscount || parseFloat(globalDiscount) === 0}
                    style={{
                      padding: '6px 16px',
                      background: '#2563EB',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      opacity: (!globalDiscount || parseFloat(globalDiscount) === 0) ? 0.5 : 1
                    }}
                  >
                    Apply to All
                  </button>
                </div>
                <p style={{
                  fontSize: '11px',
                  color: '#64748B',
                  marginTop: '6px',
                  marginBottom: 0
                }}>
                  This will apply the discount only to items with 0% discount
                </p>
              </div>

              <div className="billing-premium-items-list">
                {cart?.items?.map((item, index) => {
                  const itemTotal = item.calculatedPrice || (item.tablet.packaging?.unitPrice * item.quantity);
                  const discount = itemDiscounts[index] || 0;
                  const discountAmount = itemTotal * (discount / 100);
                  const finalPrice = itemTotal - discountAmount;

                  return (
                    <div key={index} className="billing-premium-item-card">
                      <div className="billing-premium-item-header">
                        <div className="billing-premium-item-info">
                          {/* ✅ CHANGED: Brand first, then name */}
                          <strong className="billing-premium-item-name" style={{fontSize: '15px'}}>
                            {item.tablet.brand}
                          </strong>
                          <div className="billing-premium-item-calculation" style={{fontSize: '12px', color: '#64748B'}}>
                            {item.tablet.name} • {item.tablet.company}
                          </div>
                          <div style={{fontSize: '11px', color: '#94A3B8', marginTop: '2px'}}>
                            {item.quantity} × ₹{(item.tablet.packaging?.unitPrice || 0).toFixed(2)} = ₹{itemTotal.toFixed(2)}
                          </div>
                        </div>
                      </div>

                      <div className="billing-premium-discount-row">
                        <label className="billing-premium-discount-label">Discount %:</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={discount || ''} // ✅ FIXED: Show empty instead of 0
                          onChange={(e) => handleDiscountChange(index, e.target.value)}
                          placeholder="0"
                          className="billing-premium-discount-input"
                        />
                        <span className="billing-premium-discount-amount">
                          = ₹{discountAmount.toFixed(2)} off
                        </span>
                        <span className="billing-premium-item-final">
                          Final: ₹{finalPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="billing-premium-summary">
              <h3 className="billing-premium-summary-title">Order Summary</h3>
              <div className="billing-premium-summary-content">
                <div className="billing-premium-summary-row">
                  <span>Subtotal:</span>
                  <span className="billing-premium-summary-value">₹{totals.subtotal}</span>
                </div>
                {parseFloat(totals.totalDiscount) > 0 && (
                  <div className="billing-premium-summary-row billing-premium-discount-row-summary">
                    <span>Total Discount:</span>
                    <span className="billing-premium-summary-value">- ₹{totals.totalDiscount}</span>
                  </div>
                )}
                <div className="billing-premium-summary-divider"></div>
                <div className="billing-premium-summary-row billing-premium-summary-total">
                  <span>Grand Total:</span>
                  <span className="billing-premium-summary-total-value">₹{totals.total}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="billing-premium-footer">
            <button
              type="button"
              onClick={onClose}
              className="billing-premium-button billing-premium-button-secondary"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="billing-premium-button billing-premium-button-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="billing-premium-spinner"></span>
                  Generating & Printing...
                </>
              ) : (
                <>
                  <span>🖨️</span>
                  Generate & Print Bill
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingModal;