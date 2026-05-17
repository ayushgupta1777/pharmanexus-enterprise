// backend/src/models/Tablet.js - COMPLETE PACKAGING & VENDOR SYSTEM
const mongoose = require('mongoose');

const tabletSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Medicine name is required'],
    trim: true,
    index: true
  },
  brand: {
    type: String,
    required: [true, 'Brand name is required'],
    trim: true,
    index: true
  },
  company: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true,
    index: true
  },
  strength: {
    type: String,
    required: [true, 'Strength is required'],
    trim: true
  },
  
  // ⭐ NEW: PACKAGING INFORMATION
  packaging: {
    packType: {
      type: String,
      enum: ['Blister', 'Strip', 'Bottle', 'Box', 'Vial', 'Tube', 'Sachet', 'Ampoule'],
      default: 'Strip',
      required: true
    },
    unitsPerPack: {
      type: Number,
      required: [true, 'Units per pack is required'],
      min: [1, 'Units per pack must be at least 1'],
      default: 10
    },
    unitType: {
      type: String,
      enum: ['Tablet', 'Capsule', 'ml', 'gm', 'Piece'],
      default: 'Tablet'
    },
    packPrice: {
      type: Number,
      required: [true, 'Pack price is required'],
      min: [0, 'Pack price cannot be negative']
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required'],
      min: [0, 'Unit price cannot be negative']
    },
    canSellByPack: {
      type: Boolean,
      default: true
    },
    canSellByUnit: {
      type: Boolean,
      default: true
    }
  },

  // ⭐ DEPRECATED (kept for backward compatibility)
  price: {
    type: Number,
    min: [0, 'Price cannot be negative']
  },

  // ⭐ STOCK MANAGEMENT (in PACKS)
  stock: {
    type: Number,
  required: false, // ✅ Not required anymore
    min: [0, 'Stock cannot be negative'],
    default: 0,
    index: true
  },
  looseUnits: {
    type: Number,
    default: 0,
    min: [0, 'Loose units cannot be negative']
  },
  
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    index: true
  },
  description: {
    type: String,
    trim: true
  },

  // ⭐ NEW: MULTI-VENDOR SUPPORT
  suppliers: [{
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true
    },
    vendorName: {
      type: String,
      // required: true
    },
    supplierPrice: {
      type: Number,
      required: true,
      min: 0
    },
    isPreferred: {
      type: Boolean,
      default: false
    },
    lastSupplied: {
      type: Date
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // For quick access
  preferredSupplier: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor'
  },

  // Search optimization
  searchTerms: [{
    type: String,
    lowercase: true
  }],
  popularity: {
    type: Number,
    default: 0,
    index: true
  },

  // Medicine specific fields
  dosageForm: {
    type: String,
    enum: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Drops', 'Other'],
    default: 'Tablet'
  },
  expiryDate: {
    type: Date
  },
  batchNumber: {
    type: String,
    trim: true
  },

  // Inventory management
  minStockLevel: {
    type: Number,
    default: 10
  },
  maxStockLevel: {
    type: Number,
    default: 100
  },

  // Pricing history
  priceHistory: [{
    packPrice: Number,
    unitPrice: Number,
    date: { type: Date, default: Date.now },
    reason: String
  }],

  // Status
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },

  // SEO and search optimization
  tags: [String],
  barcode: {
    type: String,
    unique: true,
    sparse: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound indexes for optimized searching
tabletSchema.index({ name: 'text', brand: 'text', company: 'text', category: 'text' });
tabletSchema.index({ name: 1, brand: 1 });
tabletSchema.index({ category: 1, 'packaging.packPrice': 1 });
tabletSchema.index({ popularity: -1, stock: -1 });
tabletSchema.index({ stock: 1, isActive: 1 });

// ⭐ NEW VIRTUALS
tabletSchema.virtual('totalUnitsAvailable').get(function() {
  return (this.stock * this.packaging.unitsPerPack) + this.looseUnits;
});

tabletSchema.virtual('stockStatus').get(function() {
  if (this.stock === 0 && this.looseUnits === 0) return 'Out of Stock';
  if (this.stock <= this.minStockLevel) return 'Low Stock';
  return 'In Stock';
});

tabletSchema.virtual('displayName').get(function() {
  return `${this.name} ${this.strength} - ${this.brand}`;
});

// ⭐ NEW: Display price (for backward compatibility)
tabletSchema.virtual('displayPrice').get(function() {
  return this.packaging?.unitPrice || this.price || 0;
});

// Pre-save middleware
tabletSchema.pre('save', function(next) {
  // Update search terms
  if (this.isModified('name') || this.isModified('brand') || this.isModified('company')) {
    this.searchTerms = [
      this.name.toLowerCase(),
      this.brand.toLowerCase(),
      this.company.toLowerCase(),
      this.category.toLowerCase(),
      ...this.name.toLowerCase().split(' '),
      ...this.brand.toLowerCase().split(' ')
    ].filter(term => term.length > 2);
  }

  // Auto-calculate unit price if not provided
  if (this.packaging && this.packaging.packPrice && !this.packaging.unitPrice) {
    this.packaging.unitPrice = this.packaging.packPrice / this.packaging.unitsPerPack;
  }

  // Set legacy price field for backward compatibility
  if (this.packaging && this.packaging.unitPrice) {
    this.price = this.packaging.unitPrice;
  }

  // Find preferred supplier
  if (this.suppliers && this.suppliers.length > 0) {
    const preferred = this.suppliers.find(s => s.isPreferred);
    if (preferred) {
      this.preferredSupplier = preferred.vendor;
    } else {
      // If no preferred, set first one as preferred
      this.suppliers[0].isPreferred = true;
      this.preferredSupplier = this.suppliers[0].vendor;
    }
  }

  next();
});

// ⭐ NEW METHODS

// Calculate sale amount based on quantity
tabletSchema.methods.calculateSaleAmount = function(quantity) {
  const unitsPerPack = this.packaging.unitsPerPack;
  const packPrice = this.packaging.packPrice;
  const unitPrice = this.packaging.unitPrice;

  // Calculate how many full packs and loose units
  const fullPacks = Math.floor(quantity / unitsPerPack);
  const looseUnits = quantity % unitsPerPack;

  let totalAmount = 0;
  let breakdown = [];

  if (fullPacks > 0 && this.packaging.canSellByPack) {
    totalAmount += fullPacks * packPrice;
    breakdown.push({
      type: 'pack',
      quantity: fullPacks,
      price: packPrice,
      subtotal: fullPacks * packPrice
    });
  }

  if (looseUnits > 0 && this.packaging.canSellByUnit) {
    totalAmount += looseUnits * unitPrice;
    breakdown.push({
      type: 'unit',
      quantity: looseUnits,
      price: unitPrice,
      subtotal: looseUnits * unitPrice
    });
  }

  // If can't sell by pack/unit, calculate all as units
  if (!this.packaging.canSellByPack || !this.packaging.canSellByUnit) {
    totalAmount = quantity * unitPrice;
    breakdown = [{
      type: 'unit',
      quantity: quantity,
      price: unitPrice,
      subtotal: totalAmount
    }];
  }

  return {
    totalAmount,
    breakdown,
    displayText: this.generateSaleDisplayText(quantity)
  };
};

// Generate display text for sale
tabletSchema.methods.generateSaleDisplayText = function(quantity) {
  const unitsPerPack = this.packaging.unitsPerPack;
  const fullPacks = Math.floor(quantity / unitsPerPack);
  const looseUnits = quantity % unitsPerPack;

  let text = '';
  if (fullPacks > 0) {
    text += `${fullPacks} ${this.packaging.packType}${fullPacks > 1 ? 's' : ''}`;
  }
  if (looseUnits > 0) {
    if (text) text += ' + ';
    text += `${looseUnits} ${this.packaging.unitType}${looseUnits > 1 ? 's' : ''}`;
  }

  return text || `${quantity} ${this.packaging.unitType}${quantity > 1 ? 's' : ''}`;
};

// Reduce stock after sale
tabletSchema.methods.reduceStock = function(quantitySold) {
  const unitsPerPack = this.packaging.unitsPerPack;
  let remainingToSell = quantitySold;

  // First use loose units
  if (this.looseUnits > 0) {
    const unitsFromLoose = Math.min(this.looseUnits, remainingToSell);
    this.looseUnits -= unitsFromLoose;
    remainingToSell -= unitsFromLoose;
  }

  // Then open packs as needed
  while (remainingToSell > 0) {
    if (this.stock <= 0) {
      throw new Error('Insufficient stock');
    }

    // Open a pack
    this.stock -= 1;
    this.looseUnits += unitsPerPack;

    // Use from newly opened pack
    const unitsToUse = Math.min(this.looseUnits, remainingToSell);
    this.looseUnits -= unitsToUse;
    remainingToSell -= unitsToUse;
  }

  return {
    success: true,
    remainingStock: this.stock,
    looseUnits: this.looseUnits,
    totalUnitsAvailable: this.totalUnitsAvailable
  };
};

// Check if quantity is available
tabletSchema.methods.checkAvailability = function(quantity) {
  const totalAvailable = this.totalUnitsAvailable;
  return {
    available: totalAvailable >= quantity,
    totalAvailable,
    requested: quantity,
    shortfall: totalAvailable < quantity ? quantity - totalAvailable : 0
  };
};

module.exports = mongoose.model('Tablet', tabletSchema);