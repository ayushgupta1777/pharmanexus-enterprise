// src/components/MedicineSearchWithPackaging.js - WITH CART STATE REFRESH
import React, { useState, useRef, useEffect, useContext,useCallback } from 'react';
import { useSearch } from '../hooks/useSearch';
import SearchBar from './SearchBar';
import { ShoppingCart, X, Receipt, Package, Tag, Heart } from 'lucide-react';
import { CartContext } from '../context/CartContext';
import '../Styling/components/MedicineSearchPremium.css';

const MedicineSearchWithPackaging = ({ onSwitchToCart }) => {
  const {
    query,
    setQuery,
    results,
    isLoading,
    error,
    startVoiceSearch,
  } = useSearch();

  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showResults, setShowResults] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const { cart, addToCart, removeFromCart, updateQuantity, getTotalAmount, refreshCart } = useContext(CartContext);
const [editingQuantities, setEditingQuantities] = useState({});
  useEffect(() => {
    if (results.length > 0 && query.length >= 2) {
      setShowResults(true);
      setSelectedIndex(-1);
    } else {
      setShowResults(false);
    }
  }, [results, query]);

  console.log('Search Results with Packaging:', results);
  console.log('Current Cart:', cart);

    // Check if item is in cart
  const isInCart = useCallback((tabletId) => {
    return cart?.items?.some(item => item.tablet?._id === tabletId) || false;
  }, [cart]);

  // Get cart item quantity
  const getItemQuantity = useCallback((tabletId) => {
    const item = cart?.items?.find(item => item.tablet?._id === tabletId);
    return item?.quantity || 0;
  }, [cart]);
  // ----------------------------------------------------

  const handleAddToCart = async (medicine) => {
    try {
      setAddingToCart(true);
      console.log('Adding to cart:', medicine);
      
      // Add 1 tablet by default and wait for completion
      await addToCart(medicine, 1);
      
      // Force refresh cart if refreshCart function exists
      if (refreshCart) {
        await refreshCart();
      }
      
      console.log('Cart after adding:', cart);
      // setQuery('');
      
      // ✅ INSTANT SWITCH TO CART VIEW after cart is updated
      // if (onSwitchToCart) {
      //   setTimeout(() => {
      //     onSwitchToCart();
      //   }, 600); // Wait for state propagation
      // }
    } catch (error) {
      console.error('Failed to add to cart:', error);
      alert('Failed to add item to cart. Please try again.');
      setQuery('');
    } finally {
      setAddingToCart(false);
    }
  };

  const cartTotal = getTotalAmount();
  const cartItemCount = cart.items.reduce((total, item) => total + item.quantity, 0);

  const handleClearCart = () => {
    cart.items.forEach(item => removeFromCart(item._id));
  };

  // const handleQuantityChange = (itemId, newQty) => {
  //   updateQuantity(itemId, newQty);
  // };

  

/**
   * Universal handler for quantity change (+, -, and final input commit).
   * This is the function that triggers the cart update API call.
   */
  const handleQuantityChange = async (itemId, newQty) => {
    newQty = parseInt(newQty, 10);
    
    // Safety check
    if (isNaN(newQty) || newQty < 0) {
      newQty = 0;
    }
    
    if (newQty === 0) {
      // Explicit removal
      await removeFromCart(itemId);
      return;
    }
    
    // Otherwise, update the quantity
    await updateQuantity(itemId, newQty);
  };
  
  // 🌟 NEW: Local change handler (ONLY updates local state, not the cart API)
  const handleLocalChange = (itemId, value) => {
    // Only allow digits (or empty string, which is crucial for the fix)
    if (value === '' || /^\d+$/.test(value)) {
      setEditingQuantities(prev => ({
        ...prev,
        [itemId]: value,
      }));
    }
    // Note: No call to handleQuantityChange (no cart API update yet)
  };
  
  // 🌟 NEW: Blur handler (Commits the final value to the cart API)
  const handleInputBlur = (itemId, itemQuantityFromCart, value) => {
    const trimmedValue = value.trim();
    let newQty = parseInt(trimmedValue, 10);

    if (trimmedValue === '' || isNaN(newQty) || newQty <= 0) {
      // 1. If empty or invalid, check if the user wanted to remove (typed '0').
      // If the field is empty, we assume they didn't intend to remove, 
      // so we restore the quantity from the cart state.
      if (trimmedValue === '') {
        // Restore the previous valid quantity from the cart context
        newQty = itemQuantityFromCart;
      } else {
        // If they typed 0 or a negative/invalid number, force removal.
        newQty = 0;
      }
    }
    
    // Update the cart state with the validated new quantity (0 for removal, or the new number)
    handleQuantityChange(itemId, newQty);
    
    // IMPORTANT: After API call, the useEffect runs and syncs the new quantity back, 
    // replacing the local editing state.
  };

  

  // Calculate packaging-based price display
  const calculatePackagingDisplay = (medicine, quantity) => {
    if (!medicine.packaging) return null;
    
    const unitsPerPack = medicine.packaging.unitsPerPack;
    const fullPacks = Math.floor(quantity / unitsPerPack);
    const looseUnits = quantity % unitsPerPack;
    
    const packPrice = medicine.packaging.packPrice;
    const unitPrice = medicine.packaging.unitPrice;
    
    let total = 0;
    let breakdown = [];
    
    if (fullPacks > 0) {
      total += fullPacks * packPrice;
      breakdown.push(`${fullPacks} ${medicine.packaging.packType}${fullPacks > 1 ? 's' : ''} × ₹${packPrice}`);
    }
    
    if (looseUnits > 0) {
      total += looseUnits * unitPrice;
      breakdown.push(`${looseUnits} ${medicine.packaging.unitType}${looseUnits > 1 ? 's' : ''} × ₹${unitPrice}`);
    }
    
    return { total, breakdown, fullPacks, looseUnits };
  };

  return (
    <div className="medicine-premium-wrapper">
      {/* Search Section */}
      <div className="medicine-premium-search-container">
        <SearchBar
          query={query}
          setQuery={setQuery}
          isLoading={isLoading}
          onVoiceSearch={startVoiceSearch}
          placeholder="Search medicines by name, brand, company..."
        />

        {error && (
          <div className="medicine-premium-error-alert">
            <p>Search error: {error}</p>
          </div>
        )}

        {/* Search Results with TABLET PRICING */}
        {showResults && (
          <div className="medicine-premium-results-dropdown">
            <div className="searchresult-premium-container">
              {/* Header */}
              <div className="searchresult-premium-header">
                <p className="searchresult-premium-header-text">
                  {results.length} medicine{results.length !== 1 ? 's' : ''} found
                  {query && <span className="searchresult-premium-header-term"> for "{query}"</span>}
                </p>
                <p style={{fontSize: '11px', color: '#6B7280', marginTop: '4px'}}>
                  Prices shown per tablet • Add to cart starts with 1 tablet
                </p>
              </div>
              
              {/* Results List */}
              <div className="searchresult-premium-list">
                {results.map((result, index) => {
                  const medicine = result.item;
                  console.log('Rendering Medicine:', medicine);
                  const packaging = medicine.packaging || {};
                  console.log('Medicine Packaging:', packaging);
                  
                  // Calculate tablet-based pricing
                  const unitsPerPack = packaging.unitsPerPack || 10;
                  const packPrice = packaging.packPrice || medicine.price * unitsPerPack || 0;
                  const unitPrice = packaging.unitPrice || packPrice|| 0;
                  
                  // Total availability in tablets
                  const totalTablets = (medicine.stock * unitsPerPack) + (medicine.looseUnits || 0);
                  const inStock = true;
                  
                  // Pack savings
                  const packSavings = unitsPerPack > 0 
                    ? (((unitPrice * unitsPerPack) - packPrice) / (unitPrice * unitsPerPack) * 100) 
                    : 0;

                                      const currentCartQuantity = getItemQuantity(medicine._id);

                  
                  return (
                    <div
                      key={medicine._id}
                      className={`searchresult-premium-item ${
                        selectedIndex === index ? 'searchresult-premium-item--selected' : ''
                      }`}
                      onClick={() => setSelectedIndex(index)}
                    >
                      <div className="searchresult-premium-item-content">
                        {/* LEFT SIDE - Medicine Info */}
                        <div className="searchresult-premium-item-main">
                          {/* Title */}
                          <h3 className="searchresult-premium-title">
                            <span> {medicine.brand}</span>
                            {medicine.brand && (
                              <span className="searchresult-premium-brand">
                                ({medicine.name})
                              </span>
                            )}
                          </h3>
                          
                          {/* Details */}
                          <div className="searchresult-premium-details">
                            <span className="searchresult-premium-company">
                              {medicine.company}
                            </span>
                            <span className="searchresult-premium-separator">•</span>
                            <span className="searchresult-premium-strength">
                              {medicine.strength}
                            </span>
                          </div>
                          
                          {/* Pricing Section */}
                          <div className="searchresult-premium-pricing-section">
                            {/* Per Tablet Price */}
                            <div className="searchresult-premium-price-main">
                              <span className="searchresult-premium-price-tablet">
                                ₹{unitPrice.toFixed(2)}
                              </span>
                              <span className="searchresult-premium-price-unit-label">
                                per {packaging.unitType || 'tablet'}
                              </span>
                            </div>
                            
                            {/* Pack Price */}
                            <div className="searchresult-premium-pack-price-box">
                              <span className="searchresult-premium-pack-price-label">
                                Full {packaging.packType || 'Strip'}
                              </span>
                              <div className="searchresult-premium-pack-price-value">
                                <span className="searchresult-premium-pack-price-amount">
                                  ₹{packPrice.toFixed(2)}
                                </span>
                                <span className="searchresult-premium-pack-price-units">
                                  ({unitsPerPack} {packaging.unitType || 'tablets'})
                                </span>
                              </div>
                              {packSavings > 0 && (
                                <span className="searchresult-premium-pack-savings">
                                  Save {packSavings.toFixed(0)}% ₹{((unitPrice * unitsPerPack) - packPrice).toFixed(2)} off
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* Packaging Info */}
                          <div className="searchresult-premium-packaging">
                            <Package className="searchresult-premium-packaging-icon" />
                            <div className="searchresult-premium-packaging-content">
                              <span className="searchresult-premium-packaging-main">
                                {unitsPerPack} {packaging.unitType || 'tablets'} per {packaging.packType?.toLowerCase() || 'strip'}
                              </span>
                              {packSavings > 0 && (
                                <span className="searchresult-premium-packaging-savings">
                                  Best value: Buy full pack & save!
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* Stock info - display only, not blocking */}
                          <div className="searchresult-premium-stock-detailed">
                            <Package className="w-4 h-4" />
                            <span className="searchresult-premium-stock-available">
                              {totalTablets} {packaging.unitType || 'tablets'} in inventory
                            </span>
                            <span className="searchresult-premium-stock-breakdown">
                              ({medicine.stock} {packaging.packType?.toLowerCase() || 'strips'}
                              {medicine.looseUnits > 0 && ` + ${medicine.looseUnits} loose`})
                            </span>
                          </div>
                          
                        </div> 
                        
                        {/* RIGHT SIDE - Action Button */}
                        <div className="searchresult-premium-action">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddToCart(medicine);
                            }}
                            disabled={addingToCart}
                            className="searchresult-premium-btn-add"
                            style={{
                              opacity: addingToCart ? 0.6 : 1,
                              cursor: addingToCart ? 'wait' : 'pointer'
                            }}
                          >
                            <ShoppingCart className="searchresult-premium-btn-icon" />
                            {addingToCart ? 'Adding...' : 'Add 1 Tablet'}
                          </button>

                                                    {/* 🌟 NEW: QUANTITY ADDED TO CART DISPLAY 🌟 */}
                          {currentCartQuantity > 0 && (
                            <div className="searchresult-premium-added-count">
                              <span className="searchresult-premium-added-value">
                                {currentCartQuantity}
                              </span>
                              <span className="searchresult-premium-added-label">
                                item{currentCartQuantity > 1 ? 's' : ''} added to cart
                              </span>
                            </div>
                          )}



                        </div>
                        
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Cart Section with Packaging Display */}
      <div className="medicine-premium-cart-container">
        <div className="medicine-premium-cart-header">
          <h2 className="medicine-premium-cart-title">
            <ShoppingCart className="medicine-premium-cart-icon" />
            Shopping Cart
            {cartItemCount > 0 && (
              <span className="medicine-premium-cart-badge">{cartItemCount}</span>
            )}
          </h2>
          
          <div style={{display: 'flex', gap: '8px'}}>
            {cart.savedItems?.length > 0 && (
              <button 
                onClick={() => window.location.href = '/worker/saved-items'}
                className="medicine-premium-saved-btn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  background: '#FEF3C7',
                  color: '#92400E',
                  border: '1px solid #FCD34D',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => e.target.style.background = '#FDE68A'}
                onMouseOut={(e) => e.target.style.background = '#FEF3C7'}
              >
                <Heart className="w-4 h-4" style={{fill: '#92400E'}} />
                Saved ({cart.savedItems.length})
              </button>
            )}
            
            {cart.items.length > 0 && (
              <button onClick={handleClearCart} className="medicine-premium-clear-btn">
                <X className="medicine-premium-clear-icon" />
                Clear Cart
              </button>
            )}
          </div>
        </div>

        {cart.items.length === 0 ? (
          <div className="medicine-premium-empty-state">
            <ShoppingCart className="medicine-premium-empty-icon" />
            <p className="medicine-premium-empty-text">Your cart is empty</p>
            <p className="medicine-premium-empty-subtext">Search and add medicines above</p>
          </div>
        ) : (
          <>
            <div className="medicine-premium-cart-items">
              {cart.items.map((item) => {
                const medicine = item.tablet;
                const packagingCalc = calculatePackagingDisplay(medicine, item.quantity);
                      // 🌟 Get local editing value, falling back to global cart quantity string
                const inputQuantity = editingQuantities[item._id] !== undefined 
                    ? editingQuantities[item._id] 
                    : String(item.quantity);
                return (
                  <div key={item._id} className="medicine-premium-cart-item-detailed">
                    <div className="medicine-premium-item-header">
                      <div className="medicine-premium-item-info">
                        <span className="medicine-premium-item-name">{medicine?.brand}</span>
                        <span className="medicine-premium-item-brand">({medicine?.name})</span>
                      </div>
                      <button
                        onClick={() => removeFromCart(item._id)}
                        className="medicine-premium-remove-btn"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    
                    {/* Packaging Breakdown */}
                    {packagingCalc && (
                      <div className="medicine-premium-packaging-breakdown">
                        <Tag className="w-3 h-3" style={{color: '#6366F1'}} />
                        <div className="medicine-premium-breakdown-text">
                          {packagingCalc.fullPacks > 0 && (
                            <span>
                              {packagingCalc.fullPacks} {medicine.packaging.packType}
                              {packagingCalc.fullPacks > 1 ? 's' : ''}
                            </span>
                          )}
                          {packagingCalc.looseUnits > 0 && (
                            <span>
                              {packagingCalc.fullPacks > 0 && ' + '}
                              {packagingCalc.looseUnits} {medicine.packaging.unitType}
                              {packagingCalc.looseUnits > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <div className="medicine-premium-item-controls">
                      <div className="medicine-premium-quantity-controls">
                        <button
                          className="medicine-premium-qty-btn"
                          onClick={() => handleQuantityChange(item._id, Math.max(item.quantity - 1, 1))}
                          disabled={item.quantity <= 1}
                        >
                          -
                        </button>
                        {/* <span className="medicine-premium-qty-value">{item.quantity}</span> */}
                        <input
                          type="number"
                          className="medicine-premium-qty-input"
                          // 🌟 Bind to local state for smooth typing
                          value={inputQuantity}
                          min="0"
                          // 🌟 ONLY update local state on change
                          onChange={(e) => handleLocalChange(item._id, e.target.value)}
                          // 🌟 Commit to global cart state on blur
                          onBlur={(e) => handleInputBlur(item._id, item.quantity, e.target.value)}
                          // Allow "Enter" key to function like Blur/Tab out
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                // Prevent form submission if applicable and trigger blur handler manually
                                e.preventDefault();
                                e.target.blur(); 
                            }
                          }}
                        />
                        
                        <button
                          className="medicine-premium-qty-btn medicine-premium-qty-btn-add"
                          onClick={() => handleQuantityChange(item._id, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      
                      <div className="medicine-premium-item-pricing">
                        {packagingCalc ? (
                          <>
                            <div className="medicine-premium-price-breakdown">
                              {packagingCalc.breakdown.map((line, idx) => (
                                <div key={idx} className="medicine-premium-breakdown-line">
                                  {line}
                                </div>
                              ))}
                            </div>
                            <div className="medicine-premium-item-total">
                              Total: ₹{packagingCalc.total.toFixed(2)}
                            </div>
                          </>
                        ) : (
                          <div className="medicine-premium-item-price">
                            ₹{((medicine?.price || item.priceAtTime) * item.quantity).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="medicine-premium-cart-footer">
              <div className="medicine-premium-cart-summary">
                <div className="medicine-premium-summary-item">
                  <span className="medicine-premium-summary-label">Total Tablets: </span>
                  <span className="medicine-premium-summary-value">{cartItemCount}</span>
                </div>
                <div className="medicine-premium-cart-total">
                  Total: ₹{cartTotal.toFixed(2)}
                </div>
              </div>
              <div className="medicine-premium-action-buttons">
                <button 
                  onClick={() => onSwitchToCart && onSwitchToCart()}
                  className="medicine-premium-btn medicine-premium-btn-primary"
                >
                  <Receipt className="medicine-premium-btn-icon" />
                  View Full Cart
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default MedicineSearchWithPackaging;