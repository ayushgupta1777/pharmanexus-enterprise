// backend/src/routes/cartRoutes.js - COMPLETE FIXED VERSION
const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Tablet = require('../models/Tablet');
const authMiddleware = require('../middleware/authMiddleware');

// 🛒 GET USER CART
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    let cart = await Cart.findOne({ worker: userId })
      .populate({
        path: 'items.tablet',
        select: 'name brand company strength price stock category description isActive packaging looseUnits'
      })
      .lean();

    if (!cart) {
      cart = {
        worker: userId,
        items: [],
        totalItems: 0,
        totalAmount: 0,
        updatedAt: new Date()
      };
    } else {
      // Calculate totals with tablet/strip pricing
      let totalItems = 0;
      let totalAmount = 0;

      cart.items = cart.items.filter(item => {
        // Just check if tablet exists
        if (!item.tablet) {
          return false;
        }


        // ✅ Add packaging data here
        item.packaging = item.tablet.packaging || {
          packType: null,
          unitsPerPack: null,
          unitType: null,
          packPrice: null,
          unitPrice: null,
          canSellByPack: false,
          canSellByUnit: false
        };

        // ✅ Get pricing info (with defaults if packaging missing)
        const tabletsPerStrip = item.tablet.packaging?.unitsPerPack || 10;
        const stripPrice = item.tablet.packaging?.packPrice || item.tablet.price || 0;
        const tabletPrice = item.tablet.packaging?.unitPrice || (item.tablet.price / 10) || 0;

        // Calculate strips and loose tablets
        const fullStrips = Math.floor(item.quantity / tabletsPerStrip);
        const looseTablets = item.quantity % tabletsPerStrip;

        // Calculate item total
        let itemTotal = 0;
        const breakdown = [];

        if (fullStrips > 0) {
          const stripTotal = fullStrips * stripPrice;
          itemTotal += stripTotal;
          breakdown.push({
            type: 'strip',
            quantity: fullStrips,
            price: stripPrice,
            subtotal: stripTotal
          });
        }

        if (looseTablets > 0) {
          const tabletTotal = looseTablets * tabletPrice;
          itemTotal += tabletTotal;
          breakdown.push({
            type: 'tablet',
            quantity: looseTablets,
            price: tabletPrice,
            subtotal: tabletTotal
          });
        }

        // Store calculated values in item
        item.calculatedPrice = itemTotal;
        item.priceBreakdown = breakdown;

        // Create display text
        const displayParts = [];
        if (fullStrips > 0) {
          displayParts.push(`${fullStrips} Strip${fullStrips > 1 ? 's' : ''}`);
        }
        if (looseTablets > 0) {
          displayParts.push(`${looseTablets} Tablet${looseTablets > 1 ? 's' : ''}`);
        }
        item.displayText = displayParts.join(' + ');

        // Update availability
        const totalAvailable = (item.tablet.stock * tabletsPerStrip) + (item.tablet.looseUnits || 0);
        item.tablet.available = totalAvailable >= item.quantity;
        item.tablet.maxAvailable = totalAvailable;

        totalItems += item.quantity;
        totalAmount += itemTotal;

        return true;
      });

      cart.totalItems = totalItems;
      cart.totalAmount = totalAmount;

    }

    res.json({
      success: true,
      cart
    });

  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch cart',
      error: error.message
    });
  }
});

// ➕ ADD ITEM TO CART - Starts with 1 tablet
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { tabletId, quantity = 1 } = req.body;
    const userId = req.user.id;

    if (!tabletId) {
      return res.status(400).json({
        success: false,
        message: 'Tablet ID is required'
      });
    }

    if (quantity < 1 || quantity > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be between 1 and 1000'
      });
    }

    const tablet = await Tablet.findById(tabletId);
    if (!tablet) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found'
      });
    }

    // if (!tablet.isActive) {
    //   return res.status(400).json({ 
    //     success: false,
    //     message: 'Medicine is not available' 
    //   });
    // }

    // ✅ Get packaging info with defaults
    const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
    const tabletPrice = tablet.packaging?.unitPrice / tabletsPerStrip * quantity;

    // Check availability (stock is in strips)
    // const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);

    // if (totalAvailable < quantity) {
    //   return res.status(400).json({ 
    //     success: false,
    //     message: `Only ${totalAvailable} tablets available`,
    //     availableStock: totalAvailable
    //   });
    // }

    // ✅ No stock validation - always allow adding to cart
    const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);
    // Stock check removed - users can order any quantity

    let cart = await Cart.findOne({ worker: userId });
    if (!cart) {
      cart = new Cart({ worker: userId, items: [] });
    }

    const existingItemIndex = cart.items.findIndex(
      item => item.tablet.toString() === tabletId
    );

    if (existingItemIndex > -1) {
      const newQuantity = cart.items[existingItemIndex].quantity + quantity;

      // if (totalAvailable < newQuantity) {
      //   return res.status(400).json({ 
      //     success: false,
      //     message: `Cannot add ${quantity} more. Only ${totalAvailable - cart.items[existingItemIndex].quantity} tablets available`,
      //     availableStock: totalAvailable
      //   });
      // }

      cart.items[existingItemIndex].quantity = newQuantity;
      cart.items[existingItemIndex].updatedAt = new Date();
    } else {
      // Add new item - starting with tablets
      cart.items.push({
        tablet: tabletId,
        quantity,
        priceAtTime: tabletPrice,
        addedAt: new Date()
      });
    }

    await updateCartTotals(cart);
    await cart.save();

    await cart.populate({
      path: 'items.tablet',
      select: 'name brand company strength price stock category packaging looseUnits'
    });

    res.json({
      success: true,
      message: 'Item added to cart successfully',
      cart
    });

  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add item to cart',
      error: error.message
    });
  }
});

// 🔢 UPDATE CART ITEM QUANTITY
router.put('/update/:itemId', authMiddleware, async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    if (!quantity || quantity < 1 || quantity > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be between 1 and 1000'
      });
    }

    const cart = await Cart.findOne({ worker: userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(item => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    const tablet = await Tablet.findById(cart.items[itemIndex].tablet);
    if (!tablet) {
      return res.status(400).json({
        success: false,
        message: 'Medicine not found'
      });
    }
    // if (!tablet || !tablet.isActive) {
    //   return res.status(400).json({ 
    //     success: false,
    //     message: 'Medicine is no longer available' 
    //   });
    // }

    // ✅ Check availability
    const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
    // const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);

    // if (totalAvailable < quantity) {
    //   return res.status(400).json({ 
    //     success: false,
    //     message: `Only ${totalAvailable} tablets available`,
    //     availableStock: totalAvailable
    //   });
    // }

    // ✅ No stock validation - always allow adding to cart
    const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);
    // Stock check removed - users can order any quantity

    cart.items[itemIndex].quantity = quantity;
    cart.items[itemIndex].updatedAt = new Date();

    await updateCartTotals(cart);
    await cart.save();

    await cart.populate({
      path: 'items.tablet',
      select: 'name brand company strength price stock category packaging looseUnits'
    });

    res.json({
      success: true,
      message: 'Cart updated successfully',
      cart
    });

  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update cart',
      error: error.message
    });
  }
});

// ❌ REMOVE ITEM FROM CART
router.delete('/remove/:itemId', authMiddleware, async (req, res) => {
  try {
    const { itemId } = req.params;
    const userId = req.user.id;

    const cart = await Cart.findOne({ worker: userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(item => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    cart.items.splice(itemIndex, 1);
    await updateCartTotals(cart);
    await cart.save();

    await cart.populate({
      path: 'items.tablet',
      select: 'name brand company strength price stock category packaging looseUnits'
    });

    res.json({
      success: true,
      message: 'Item removed from cart successfully',
      cart
    });

  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove item from cart',
      error: error.message
    });
  }
});

// 🗑️ CLEAR ENTIRE CART
router.delete('/clear', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const cart = await Cart.findOne({ worker: userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    cart.items = [];
    cart.totalItems = 0;
    cart.totalAmount = 0;
    await cart.save();

    res.json({
      success: true,
      message: 'Cart cleared successfully',
      cart
    });

  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear cart',
      error: error.message
    });
  }
});

// 📊 GET CART SUMMARY
router.get('/summary', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const cart = await Cart.findOne({ worker: userId });

    if (!cart || cart.items.length === 0) {
      return res.json({
        success: true,
        summary: {
          totalItems: 0,
          totalAmount: 0,
          uniqueItems: 0,
          isEmpty: true
        }
      });
    }

    const availableItems = await Promise.all(
      cart.items.map(async (item) => {
        const tablet = await Tablet.findById(item.tablet);
        if (!tablet || !tablet.isActive) return false;

        const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
        const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);
        return totalAvailable >= item.quantity;
      })
    );

    const availableCount = availableItems.filter(Boolean).length;

    res.json({
      success: true,
      summary: {
        totalItems: cart.totalItems,
        totalAmount: cart.totalAmount,
        uniqueItems: cart.items.length,
        availableItems: availableCount,
        unavailableItems: cart.items.length - availableCount,
        isEmpty: cart.items.length === 0,
        lastUpdated: cart.updatedAt
      }
    });

  } catch (error) {
    console.error('Get cart summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch cart summary',
      error: error.message
    });
  }
});

// 🔄 SYNC CART
router.post('/sync', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const cart = await Cart.findOne({ worker: userId });

    if (!cart || cart.items.length === 0) {
      return res.json({
        success: true,
        message: 'Cart is empty',
        cart: { items: [], totalItems: 0, totalAmount: 0 }
      });
    }

    let hasChanges = false;
    const unavailableItems = [];

    for (let i = cart.items.length - 1; i >= 0; i--) {
      const item = cart.items[i];
      const tablet = await Tablet.findById(item.tablet);

      if (!tablet) {
        unavailableItems.push({
          name: item.name || 'Unknown medicine',
          reason: 'Medicine deleted'
        });
        cart.items.splice(i, 1);
        hasChanges = true;
      } else {
        // Inactive/Out of stock items are ALLOWED now
        const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
        const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);

        // Only update price if changed, don't remove items
        // if (totalAvailable === 0) {
        //   cart.items.splice(i, 1);
        //   hasChanges = true;
        //   unavailableItems.push({
        //     name: tablet.name,
        //     reason: 'Out of stock'
        //   });
        // } else if (totalAvailable < item.quantity) {
        //   item.quantity = totalAvailable;
        //   hasChanges = true;
        //   unavailableItems.push({
        //     name: tablet.name,
        //     reason: `Quantity reduced to ${totalAvailable} tablets`
        //   });
        // }

        const currentTabletPrice = tablet.packaging?.unitPrice || (tablet.price / 10) || 0;
        if (Math.abs(currentTabletPrice - item.priceAtTime) > 0.01) {
          item.priceAtTime = currentTabletPrice;
          hasChanges = true;
        }
      }
    }

    if (hasChanges) {
      await updateCartTotals(cart);
      await cart.save();
    }

    await cart.populate({
      path: 'items.tablet',
      select: 'name brand company strength price stock category packaging looseUnits'
    });

    res.json({
      success: true,
      message: hasChanges ? 'Cart has been updated' : 'Cart is up to date',
      cart,
      changes: {
        hasChanges,
        unavailableItems
      }
    });

  } catch (error) {
    console.error('Sync cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync cart',
      error: error.message
    });
  }
});

// 💾 SAVE FOR LATER
router.post('/save-for-later', authMiddleware, async (req, res) => {
  try {
    const { itemId } = req.body;
    const userId = req.user.id;

    if (!itemId) {
      return res.status(400).json({
        success: false,
        message: 'Item ID is required'
      });
    }

    const cart = await Cart.findOne({ worker: userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(item => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    const savedItem = cart.items[itemIndex];
    savedItem.savedForLater = true;
    savedItem.savedAt = new Date();

    if (!cart.savedItems) {
      cart.savedItems = [];
    }

    cart.savedItems.push(savedItem);
    cart.items.splice(itemIndex, 1);

    await updateCartTotals(cart);
    await cart.save();

    res.json({
      success: true,
      message: 'Item saved for later',
      cart
    });

  } catch (error) {
    console.error('Save for later error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save item for later',
      error: error.message
    });
  }
});

// 🛒 MOVE TO CART
router.post('/move-to-cart', authMiddleware, async (req, res) => {
  try {
    const { savedItemId } = req.body;
    const userId = req.user.id;

    if (!savedItemId) {
      return res.status(400).json({
        success: false,
        message: 'Saved item ID is required'
      });
    }

    const cart = await Cart.findOne({ worker: userId });
    if (!cart || !cart.savedItems) {
      return res.status(404).json({
        success: false,
        message: 'No saved items found'
      });
    }

    const savedItemIndex = cart.savedItems.findIndex(
      item => item._id.toString() === savedItemId
    );

    if (savedItemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Saved item not found'
      });
    }

    const savedItem = cart.savedItems[savedItemIndex];
    const tablet = await Tablet.findById(savedItem.tablet);

    if (!tablet) {
      return res.status(400).json({
        success: false,
        message: 'Medicine not found'
      });
    }
    // if (!tablet || !tablet.isActive) {
    //   return res.status(400).json({ 
    //     success: false,
    //     message: 'Medicine is no longer available' 
    //   });
    // }

    const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
    const totalAvailable = (tablet.stock * tabletsPerStrip) + (tablet.looseUnits || 0);

    if (totalAvailable < savedItem.quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${totalAvailable} tablets available`,
        availableStock: totalAvailable
      });
    }

    delete savedItem.savedForLater;
    delete savedItem.savedAt;
    savedItem.updatedAt = new Date();

    cart.items.push(savedItem);
    cart.savedItems.splice(savedItemIndex, 1);

    await updateCartTotals(cart);
    await cart.save();

    res.json({
      success: true,
      message: 'Item moved back to cart',
      cart
    });

  } catch (error) {
    console.error('Move to cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to move item to cart',
      error: error.message
    });
  }
});

// ✅ Helper: Update cart totals with tablet/strip pricing
async function updateCartTotals(cart) {
  let totalItems = 0;
  let totalAmount = 0;

  for (const item of cart.items) {
    totalItems += item.quantity;

    const tablet = await Tablet.findById(item.tablet);
    if (tablet) {
      // Get pricing with defaults
      const tabletsPerStrip = tablet.packaging?.unitsPerPack || 10;
      const stripPrice = tablet.packaging?.packPrice || tablet.price || 0;
      const tabletPrice = tablet.packaging?.unitPrice || (tablet.price / 10) || 0;

      const fullStrips = Math.floor(item.quantity / tabletsPerStrip);
      const looseTablets = item.quantity % tabletsPerStrip;

      let itemTotal = 0;

      if (fullStrips > 0) {
        itemTotal += fullStrips * stripPrice;
      }

      if (looseTablets > 0) {
        itemTotal += looseTablets * tabletPrice;
      }

      totalAmount += itemTotal;
      item.priceAtTime = tabletPrice;
    }
  }

  cart.totalItems = totalItems;
  cart.totalAmount = totalAmount;
  cart.updatedAt = new Date();
}

module.exports = router;