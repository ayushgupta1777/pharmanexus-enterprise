import React, { useState } from 'react';
import { AlertCircle, Minus, Plus, Heart, Trash2 } from 'lucide-react';
import '../../Styling/components/Cart/CartItemPremium.css';

const CartItem = ({ item, onUpdateQuantity, onRemoveItem, onSaveForLater }) => {
  const [quantity, setQuantity] = useState(item.quantity);
  const [updating, setUpdating] = useState(false);

  const isOutOfStock = false;
  const isLowStock = false;

  const handleQuantityChange = async (newQuantity) => {
    if (newQuantity < 1) return;
    
    try {
      setUpdating(true);
      setQuantity(newQuantity);
      await onUpdateQuantity(item._id, newQuantity);
    } catch (error) {
      console.error('Failed to update quantity:', error);
      setQuantity(item.quantity);
    } finally {
      setUpdating(false);
    }
  };

  // ✅ FIXED: Clear field on focus, proper number handling
  const handleInputChange = (e) => {
    const value = e.target.value;
    
    // Allow empty string while typing
    if (value === '') {
      setQuantity('');
      return;
    }
    
    const numValue = parseInt(value);
    
    // Only update if valid number >= 1
    if (!isNaN(numValue) && numValue >= 1) {
      setQuantity(numValue);
    }
  };

  // ✅ NEW: Handle focus - select all text
  const handleInputFocus = (e) => {
    e.target.select();
  };

  // ✅ NEW: Handle blur - save changes or revert
  const handleInputBlur = () => {
    if (quantity === '' || quantity < 1) {
      setQuantity(item.quantity); // Revert if empty or invalid
    } else if (quantity !== item.quantity) {
      handleQuantityChange(quantity); // Save if changed
    }
  };

  const totalPrice = item.calculatedPrice || ((item.tablet?.price || 0) * quantity);
  const pricePerUnit = item.tablet?.price * item.tablet?.packaging?.unitsPerPack;

  return (
    <div className={`cart-item-premium-container ${isOutOfStock ? 'out-of-stock' : ''}`}>
      <div className="cart-item-premium-info-section">
        <div className="cart-item-premium-details">
          <div className="cart-item-premium-header">
            <div>
              {/* ✅ CHANGED: Brand first (bigger), then name */}
              <h3 className="cart-item-premium-title" style={{fontSize: '16px', fontWeight: '700'}}>
                {item.tablet?.brand}
              </h3>
              <p className="cart-item-premium-meta" style={{fontSize: '13px'}}>
                {item.tablet?.name} • {item.tablet?.company}
              </p>
              <span className="cart-item-premium-strength">
                {item.tablet?.strength}
              </span>
            </div>
            
            <div className="cart-item-premium-price-box">
              <p className="cart-item-premium-price">
                ₹{pricePerUnit.toFixed(2)}
              </p>
              <span className="cart-item-premium-unit-label">
                per {item.packaging?.packType || item.tablet?.packaging?.packType}
              </span>
            </div>
          </div>

          {item.displayText && (
            <div className="cart-item-premium-display-text">
              <span>📦 {item.displayText}</span>
            </div>
          )}

          {item.priceBreakdown && item.priceBreakdown.length > 0 && (
            <div className="cart-item-premium-price-breakdown">
              {item.priceBreakdown.map((breakdown, idx) => (
                <div key={idx} className="breakdown-item">
                  <span>
                    {breakdown.quantity} {breakdown.type}
                    {breakdown.quantity > 1 ? 's' : ''} × ₹{breakdown.price.toFixed(2)} = ₹{breakdown.subtotal.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="cart-item-premium-controls">
            <div className="cart-item-premium-quantity-section">
              <span className="cart-item-premium-quantity-label">Quantity:</span>
              
              <div className="cart-item-premium-quantity-controls">
                <button
                  onClick={() => handleQuantityChange(quantity - 1)}
                  disabled={quantity <= 1 || updating}
                  className="cart-item-premium-qty-btn"
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} />
                </button>
                
                {/* ✅ FIXED: Proper input handling */}
                <input
                  type="number"
                  value={quantity === '' ? '' : quantity} // ✅ Show empty string properly
                  onChange={handleInputChange}
                  onFocus={handleInputFocus} // ✅ Select all on focus
                  onBlur={handleInputBlur} // ✅ Save or revert on blur
                  disabled={updating}
                  className="cart-item-premium-qty-input"
                  min="1"
                  placeholder="1"
                />
                
                <button
                  onClick={() => handleQuantityChange(Number(quantity) + 1)}
                  disabled={updating}
                  className="cart-item-premium-qty-btn"
                  aria-label="Increase quantity"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="cart-item-premium-total-price">
              <p className="cart-item-premium-total-amount">
                ₹{totalPrice.toFixed(2)}
              </p>
              <span className="cart-item-premium-breakdown">
                {item.displayText ? item.displayText : `${quantity} × ₹${(item.tablet?.price || 0).toFixed(2)}`}
              </span>
            </div>
          </div>

          <div className="cart-item-premium-actions">
            <button
              onClick={() => onSaveForLater(item._id)}
              className="cart-item-premium-action-btn save"
              disabled={updating}
            >
              {updating ? (
                <div className="cart-item-premium-spinner" />
              ) : (
                <Heart size={18} />
              )}
              <span>Save for Later</span>
            </button>
            
            <button
              onClick={() => onRemoveItem(item._id)}
              className="cart-item-premium-action-btn remove"
              disabled={updating}
            >
              {updating ? (
                <div className="cart-item-premium-spinner" />
              ) : (
                <Trash2 size={18} />
              )}
              <span>Remove</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartItem;