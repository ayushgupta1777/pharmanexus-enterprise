// backend/src/routes/billRoutes.js - UPDATED VERSION
const express = require('express');
const router = express.Router();
const Bill = require('../models/Bill');
const Cart = require('../models/Cart');
const Tablet = require('../models/Tablet');
const Customer = require('../models/Customer');
const authMiddleware = require('../middleware/authMiddleware');

// 📄 GENERATE BILL
router.post('/generate', authMiddleware, async (req, res) => {
  try {
    const { customerName, customerPhone, paymentMethod, items } = req.body;
    const userId = req.user.id;

    console.log('📝 Bill generation request');

    // ✅ CHANGED: Get cart (no longer checking customer details)
    const cart = await Cart.findOne({ worker: userId })
      .populate({
        path: 'items.tablet',
        select: 'name brand company strength price stock packaging looseUnits isActive'
      });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cart is empty'
      });
    }

    // Validate items from request
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No items provided'
      });
    }

    // ✅ STEP 1: Validate and build bill items with per-item discounts
    console.log('\n📋 STEP 1: Validating items with discounts...');
    const billItems = [];
    const errors = [];
    let subtotal = 0;
    let totalDiscount = 0;

    for (let i = 0; i < items.length; i++) {
      const requestItem = items[i];
      const cartItem = cart.items.find(ci => ci.tablet._id.toString() === requestItem.tablet);

      if (!cartItem) {
        errors.push(`Item not found in cart`);
        continue;
      }

      const tablet = cartItem.tablet;

      // if (tablet.isActive === false) {
      //   errors.push(`${tablet.name} is no longer available`);
      //   continue;
      // }

      const itemCalculatedPrice = requestItem.price || cartItem.calculatedPrice || 0;
      const discountPercentage = Math.min(Math.max(requestItem.discountPercentage || 0, 0), 100);
      const discountAmount = itemCalculatedPrice * (discountPercentage / 100);
      const finalPrice = itemCalculatedPrice - discountAmount;

      console.log(`  Item: ${tablet.name}`);
      console.log(`    Price: ₹${itemCalculatedPrice.toFixed(2)}, Discount: ${discountPercentage}%, Final: ₹${finalPrice.toFixed(2)}`);

      billItems.push({
        tablet: tablet._id,
        name: tablet.name,
        brand: tablet.brand,
        company: tablet.company,
        strength: tablet.strength,
        quantity: cartItem.quantity,
        priceAtTime: cartItem.priceAtTime || 0,
        calculatedPrice: itemCalculatedPrice,
        priceBreakdown: cartItem.priceBreakdown || [],
        displayText: cartItem.displayText,
        // ✅ NEW: Per-item discount
        discountPercentage,
        discountAmount,
        finalPrice
      });

      subtotal += itemCalculatedPrice;
      totalDiscount += discountAmount;
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors.join('; ')
      });
    }

    if (billItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No items could be processed'
      });
    }

    const total = subtotal - totalDiscount;

    console.log('\n💵 STEP 2: Totals calculated');
    console.log(`  Subtotal: ₹${subtotal.toFixed(2)}`);
    console.log(`  Total Discount: ₹${totalDiscount.toFixed(2)}`);
    console.log(`  Final Total: ₹${total.toFixed(2)}`);

    // ✅ STEP 3: Generate invoice number
    console.log('\n📋 STEP 3: Generating invoice number...');
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const billCount = await Bill.countDocuments({
      date: { $gte: todayStart, $lte: todayEnd }
    });

    const invoiceNumber = `INV-${dateStr}-${String(billCount + 1).padStart(4, '0')}`;
    console.log('✅ Invoice number:', invoiceNumber);

    // ✅ STEP 4: Create or update customer
    console.log('\n👤 STEP 4: Processing customer...');
    let customerId = null;

    if (customerPhone) {
      console.log(`  Phone: ${customerPhone}, Name: ${customerName || 'Not provided'}`);
      
      let customer = await Customer.findOne({ phone: customerPhone });

      if (!customer) {
        customer = new Customer({
          name: customerName || `Customer-${customerPhone}`,
          phone: customerPhone,
          firstPurchaseDate: new Date()
        });
      } else {
        customer.name = customerName || customer.name;
      }

      // Add purchase to history
      billItems.forEach(item => {
        customer.purchases.push({
          tabletId: item.tablet,
          tabletName: item.name,
          quantity: item.quantity,
          discount: item.discountPercentage
        });
      });

      customer.totalPurchases = (customer.totalPurchases || 0) + billItems.length;
      customer.totalSpent = (customer.totalSpent || 0) + total;
      customer.lastPurchaseDate = new Date();

      await customer.save();
      customerId = customer._id;
      console.log(`  ✅ Customer updated: ${customer._id}`);
    }

    // ✅ STEP 5: Create bill
    console.log('\n💾 STEP 5: Creating bill...');
    const bill = new Bill({
      invoiceNumber,
      worker: userId,
      customerName: customerName || 'Walk-in Customer', // ✅ Default value
      customerPhone: customerPhone || null, // ✅ Optional
      customerId,
      items: billItems,
      subtotal,
      totalDiscount,
      total,
      paymentMethod: paymentMethod || 'cash',
      date: new Date()
    });

    const savedBill = await bill.save();
    console.log('✅ Bill saved:', savedBill._id);

    // ✅ STEP 6: Clear cart
    console.log('\n🧹 STEP 6: Clearing cart...');
    cart.items = [];
    cart.totalItems = 0;
    cart.totalAmount = 0;
    await cart.save();
    console.log('✅ Cart cleared');

    // Populate for response
    await savedBill.populate('items.tablet', 'name brand company strength packaging');

    console.log('\n✨ Bill generation completed successfully!\n');

    res.json({
      success: true,
      message: 'Bill generated successfully',
      bill: savedBill
    });

  } catch (error) {
    console.error('\n❌ FATAL ERROR:', error.message);
    
    res.status(500).json({
      success: false,
      message: 'Failed to generate bill',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// 📋 GET ALL BILLS
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, startDate, endDate } = req.query;
    const userId = req.user.id;

    const query = { worker: userId };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const bills = await Bill.find(query)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .select('invoiceNumber customerName customerPhone total date paymentMethod')
      .lean();

    const totalBills = await Bill.countDocuments(query);

    res.json({
      success: true,
      bills,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        totalBills,
        totalPages: Math.ceil(totalBills / limit)
      }
    });

  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bills'
    });
  }
});

// 📄 GET SINGLE BILL
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate('items.tablet', 'name brand company strength packaging')
      .populate('worker', 'name email');

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    res.json({
      success: true,
      bill
    });

  } catch (error) {
    console.error('Get bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bill'
    });
  }
});

// ✏️ UPDATE BILL (Modify existing bill)
router.put('/:billId', authMiddleware, async (req, res) => {
  try {
    const { billId } = req.params;
    const { customerName, customerPhone, items } = req.body;

    const bill = await Bill.findById(billId);

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    // ✅ Update customer details if provided
    if (customerName !== undefined) {
      bill.customerName = customerName || 'Walk-in Customer';
    }

    if (customerPhone !== undefined) {
      bill.customerPhone = customerPhone || null;
    }

    // ✅ Update items with new discounts if provided
    if (Array.isArray(items)) {
      let newSubtotal = 0;
      let newTotalDiscount = 0;

      bill.items = items.map(updatedItem => {
        const item = bill.items.find(i => i.tablet.toString() === updatedItem.tablet);
        
        if (item) {
          const calculatedPrice = updatedItem.price || item.calculatedPrice;
          const discountPercentage = Math.min(Math.max(updatedItem.discountPercentage || 0, 0), 100);
          const discountAmount = calculatedPrice * (discountPercentage / 100);
          const finalPrice = calculatedPrice - discountAmount;

          newSubtotal += calculatedPrice;
          newTotalDiscount += discountAmount;

          return {
            ...item,
            discountPercentage,
            discountAmount,
            finalPrice,
            calculatedPrice
          };
        }

        return item;
      });

      bill.subtotal = newSubtotal;
      bill.totalDiscount = newTotalDiscount;
      bill.total = newSubtotal - newTotalDiscount;
    }

    bill.isModified = true;
    bill.modifiedAt = new Date();

    const updatedBill = await bill.save();

    await updatedBill.populate('items.tablet', 'name brand company strength packaging');

    res.json({
      success: true,
      message: 'Bill updated successfully',
      bill: updatedBill
    });

  } catch (error) {
    console.error('Update bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update bill',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;