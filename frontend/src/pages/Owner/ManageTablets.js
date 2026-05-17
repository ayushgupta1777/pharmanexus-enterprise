// src/pages/Owner/ManageTablets.js - UPDATED WITH IMPORT
import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Edit, Trash2, Package, Upload, Download,
  AlertTriangle, CheckCircle, X, Building2, DollarSign, Box, UserPlus, ArrowLeft
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ownerService } from '../../services/ownerService';
import MedicineImportModal from './MedicineImportModal'; // ✅ NEW IMPORT
import '../../Styling/pages/Owner/ManageTabletsPremium.css';
import { useNavigate } from 'react-router-dom';

const ManageTablets = () => {
  const [tablets, setTablets] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState([
    'General', 'Pain Relief', 'Antibiotic', 'Vitamin', 'Diabetes', 'Cardio'
  ]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    category: '',
    stockStatus: ''
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false); // ✅ NEW STATE

  const [editingTablet, setEditingTablet] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalPages: 1
  });

    const navigate = useNavigate();

  useEffect(() => {
    fetchTablets();
    fetchVendors();
    loadCategories();
  }, [searchQuery, filters, pagination.page]);

  const loadCategories = () => {
    const savedCategories = localStorage.getItem('medicineCategories');
    if (savedCategories) {
      setCategories(JSON.parse(savedCategories));
    }
  };

  const saveCategories = (newCategories) => {
    localStorage.setItem('medicineCategories', JSON.stringify(newCategories));
    setCategories(newCategories);
  };

  const fetchTablets = async () => {
    try {
      setLoading(true);
      const data = await ownerService.getAllMedicines({
        page: pagination.page,
        limit: pagination.limit,
        search: searchQuery,
        category: filters.category,
        stockStatus: filters.stockStatus
      });

      setTablets(data.medicines || []);
      setPagination(prev => ({
        ...prev,
        totalPages: data.pagination?.totalPages || 1
      }));
    } catch (error) {
      console.error('Failed to fetch tablets:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchVendors = async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/vendors`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setVendors(data.vendors || []);
      }
    } catch (error) {
      console.error('Failed to fetch vendors:', error);
    }
  };

  const handleDeleteTablet = async (tabletId, tabletName) => {
    if (window.confirm(`Are you sure you want to delete ${tabletName}?`)) {
      try {
        await ownerService.deleteMedicine(tabletId);
        fetchTablets();
      } catch (error) {
        console.error('Failed to delete tablet:', error);
      }
    }
  };

  const getStockStatusBadge = (tablet) => {
    const packaging = tablet.packaging || { unitsPerPack: 1 };
    const totalUnits = (tablet.stock * packaging.unitsPerPack) + (tablet.looseUnits || 0);
    
    if (totalUnits === 0) {
      return <span className="tablets-premium-badge tablets-premium-badge-danger">Out of Stock</span>;
    }
    if (tablet.stock <= (tablet.minStockLevel || 10)) {
      return <span className="tablets-premium-badge tablets-premium-badge-warning">Low Stock</span>;
    }
    return <span className="tablets-premium-badge tablets-premium-badge-success">In Stock</span>;
  };

  const handleAddVendorRedirect = () => {
    window.location.href = '/owner/suppliers';
  };

  return (
    <div className="tablets-premium-container">
      {/* Header */}
      <div className="tablets-premium-header">
        <div className="tablets-premium-header-content">
          <div className="tablets-premium-header-top">

                <button
                  className="tablets-premium-back-btn"
                  onClick={() => navigate(-1)}
                >
                  <ArrowLeft className="tablets-premium-back-icon" />
                  <span>Back</span>
                </button>
            
            
            <div className="tablets-premium-header-text">
              <h1 className="tablets-premium-title">Manage Medicines</h1>
              <p className="tablets-premium-subtitle">
                Add, edit, and manage your medicine inventory with packaging details
              </p>
            </div>
            <div className="tablets-premium-header-actions">
              {/* ✅ NEW: Import Button */}
              <button
                onClick={() => setShowImportModal(true)}
                className="tablets-premium-btn tablets-premium-btn-secondary"
                title="Import from Excel"
              >
                <Upload className="tablets-premium-btn-icon" />
                <span>Import Excel</span>
              </button>
              
              <button
                onClick={() => setShowAddModal(true)}
                className="tablets-premium-btn tablets-premium-btn-primary"
              >
                <Plus className="tablets-premium-btn-icon" />
                <span>Add Medicine</span>
              </button>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="tablets-premium-filters">
            <div className="tablets-premium-search-wrapper">
              <div className="tablets-premium-search-icon">
                <Search className="tablets-premium-icon" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="tablets-premium-search-input"
                placeholder="Search medicines..."
              />
            </div>

            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="tablets-premium-select"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            <select
              value={filters.stockStatus}
              onChange={(e) => setFilters({ ...filters, stockStatus: e.target.value })}
              className="tablets-premium-select"
            >
              <option value="">All Stock Status</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>

            <button
              onClick={() => setShowCategoryModal(true)}
              className="tablets-premium-btn tablets-premium-btn-secondary"
              title="Manage Categories"
            >
              <Package className="tablets-premium-btn-icon" />
              <span>Categories</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tablets Table */}
      <div className="tablets-premium-main">
        {loading ? (
          <div className="tablets-premium-loading">
            <div className="tablets-premium-spinner"></div>
          </div>
        ) : tablets.length === 0 ? (
          <div className="tablets-premium-empty">
            <Package className="tablets-premium-empty-icon" />
            <h3 className="tablets-premium-empty-title">No medicines found</h3>
            <p className="tablets-premium-empty-text">Get started by adding your first medicine or importing from Excel</p>
          </div>
        ) : (
          <>
            <div className="tablets-premium-table-wrapper">
              <table className="tablets-premium-table">
                <thead className="tablets-premium-thead">
                  <tr>
                    <th className="tablets-premium-th">Medicine</th>
                    <th className="tablets-premium-th">Packaging</th>
                    <th className="tablets-premium-th">Pricing</th>
                    <th className="tablets-premium-th">Stock</th>
                    <th className="tablets-premium-th">Vendor</th>
                    <th className="tablets-premium-th">Status</th>
                    <th className="tablets-premium-th tablets-premium-th-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="tablets-premium-tbody">
                  {tablets.map((tablet) => {
                    const packaging = tablet.packaging || {
                      packType: 'Strip',
                      unitsPerPack: 1,
                      unitType: 'Unit',
                      packPrice: tablet.price || 0,
                      unitPrice: tablet.price || 0
                    };
                    const totalUnits = (tablet.stock * packaging.unitsPerPack) + (tablet.looseUnits || 0);
                    
                    return (
                      <tr key={tablet._id} className="tablets-premium-tr">
                        <td className="tablets-premium-td">
                          <div className="tablets-premium-medicine-info">
                            <div className="tablets-premium-medicine-name">{tablet.name}</div>
                            <div className="tablets-premium-medicine-meta">
                              {tablet.brand} • {tablet.company} • {tablet.strength}
                            </div>
                          </div>
                        </td>
                        <td className="tablets-premium-td">
                          <div className="tablets-premium-pack-info">
                            <div className="tablets-premium-pack-type">
                              <Box className="w-3 h-3" />
                              {packaging.packType}
                            </div>
                            <div className="tablets-premium-pack-units">
                              {packaging.unitsPerPack} {packaging.unitType}{packaging.unitsPerPack > 1 ? 's' : ''}/pack
                            </div>
                          </div>
                        </td>
                        <td className="tablets-premium-td">
                          <div className="tablets-premium-pricing-info">
                            <div className="tablets-premium-pack-price">
                              Pack: ₹{packaging.packPrice?.toFixed(2) || '0.00'}
                            </div>
                            <div className="tablets-premium-unit-price">
                              Unit: ₹{packaging.unitPrice?.toFixed(2) || '0.00'}
                            </div>
                          </div>
                        </td>
                        <td className="tablets-premium-td">
                          <div className="tablets-premium-stock-info">
                            <div className="tablets-premium-stock-value">
                              {tablet.stock} packs
                            </div>
                            {tablet.looseUnits > 0 && (
                              <div className="tablets-premium-stock-loose">
                                +{tablet.looseUnits} loose
                              </div>
                            )}
                            <div className="tablets-premium-stock-total">
                              ({totalUnits} units total)
                            </div>
                          </div>
                        </td>
                        <td className="tablets-premium-td">
                          <div className="tablets-premium-vendor-info">
                            {tablet.suppliers && tablet.suppliers.length > 0 ? (
                              <>
                                <div className="tablets-premium-vendor-primary">
                                  {tablet.suppliers[0].vendorName || 'Vendor'}
                                </div>
                                {tablet.suppliers.length > 1 && (
                                  <div className="tablets-premium-vendor-count">
                                    +{tablet.suppliers.length - 1} more
                                  </div>
                                )}
                              </>
                            ) : (
                              <span className="tablets-premium-vendor-none">No vendor</span>
                            )}
                          </div>
                        </td>
                        <td className="tablets-premium-td">{getStockStatusBadge(tablet)}</td>
                        <td className="tablets-premium-td tablets-premium-td-actions">
                          <button
                            onClick={() => setEditingTablet(tablet)}
                            className="tablets-premium-action-btn tablets-premium-action-btn-edit"
                          >
                            <Edit className="tablets-premium-action-icon" />
                          </button>
                          <button
                            onClick={() => handleDeleteTablet(tablet._id, tablet.name)}
                            className="tablets-premium-action-btn tablets-premium-action-btn-delete"
                          >
                            <Trash2 className="tablets-premium-action-icon" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="tablets-premium-pagination">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                  disabled={pagination.page === 1}
                  className="tablets-premium-pagination-btn"
                >
                  Previous
                </button>
                <span className="tablets-premium-pagination-text">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="tablets-premium-pagination-btn"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || editingTablet) && (
        <MedicineFormModal
          medicine={editingTablet}
          vendors={vendors}
          onClose={() => {
            setShowAddModal(false);
            setEditingTablet(null);
          }}
          onSuccess={() => {
            setShowAddModal(false);
            setEditingTablet(null);
            fetchTablets();
          }}
          categories={categories}
        />
      )}

      {/* ✅ NEW: Import Modal */}
      {showImportModal && (
        <MedicineImportModal
          vendors={vendors}
          onClose={() => setShowImportModal(false)}
          onSuccess={() => {
            setShowImportModal(false);
            fetchTablets();
          }}
        />
      )}

      {/* Category Management Modal */}
      {showCategoryModal && (
        <CategoryManagementModal
          categories={categories}
          onClose={() => setShowCategoryModal(false)}
          onSave={saveCategories}
        />
      )}

 <button
        // onClick={Navigate('/owner/suppliers')}
        onClick={() => navigate('/owner/suppliers')}
        style={styles.floatingBtn}
        title="Add New Vendor"
      >
        <UserPlus size={24} />
      </button>


      
    </div>
  );
};

// MedicineFormModal component (keep existing code)
// const MedicineFormModal = ({ medicine, vendors, onClose, onSuccess, categories }) => {
//   const [formData, setFormData] = useState({
//     name: medicine?.name || '',
//     brand: medicine?.brand || '',
//     company: medicine?.company || '',
//     strength: medicine?.strength || '',
//     category: medicine?.category || 'General',
//     description: medicine?.description || '',
    
//     packaging: medicine?.packaging || {
//       packType: 'Strip',
//       unitsPerPack: 10,
//       unitType: 'Tablet',
//       packPrice: '',
//       unitPrice: '',
//       canSellByPack: true,
//       canSellByUnit: true
//     },
    
//     stock: medicine?.stock || '',
//     looseUnits: medicine?.looseUnits || 0,
//     minStockLevel: medicine?.minStockLevel || 10,
//     maxStockLevel: medicine?.maxStockLevel || 500,
    
//     suppliers: medicine?.suppliers || [],
    
//     dosageForm: medicine?.dosageForm || 'Tablet'
//   });
  
//   const [selectedVendors, setSelectedVendors] = useState(
//     medicine?.suppliers?.map(s => s.vendor) || []
//   );
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState('');

//   const handlePackPriceChange = (packPrice, unitsPerPack) => {
//     const unitPrice = packPrice && unitsPerPack ? (packPrice / unitsPerPack).toFixed(2) : '';
//     setFormData(prev => ({
//       ...prev,
//       packaging: {
//         ...prev.packaging,
//         packPrice: packPrice,
//         unitsPerPack: unitsPerPack,
//         unitPrice: unitPrice
//       }
//     }));
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setLoading(true);
//     setError('');

//     try {
//       const suppliersData = selectedVendors.map((vendorId, index) => {
//         const vendor = vendors.find(v => v._id === vendorId);
//         return {
//           vendor: vendorId,
//           vendorName: vendor?.name || '',
//           supplierPrice: 0,
//           isPreferred: index === 0,
//           addedAt: new Date()
//         };
//       });

//       const dataToSend = {
//         ...formData,
//         suppliers: suppliersData,
//         packaging: {
//           ...formData.packaging,
//           packPrice: parseFloat(formData.packaging.packPrice) || 0,
//           unitPrice: parseFloat(formData.packaging.unitPrice) || 0,
//           unitsPerPack: parseInt(formData.packaging.unitsPerPack) || 1
//         },
//         stock: parseInt(formData.stock) || 0,
//         looseUnits: parseInt(formData.looseUnits) || 0
//       };

//       if (medicine) {
//         await ownerService.updateMedicine(medicine._id, dataToSend);
//       } else {
//         await ownerService.createMedicine(dataToSend);
//       }
//       onSuccess();
//     } catch (error) {
//       setError(error.response?.data?.message || 'Failed to save medicine');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const toggleVendor = (vendorId) => {
//     setSelectedVendors(prev => 
//       prev.includes(vendorId)
//         ? prev.filter(id => id !== vendorId)
//         : [...prev, vendorId]
//     );
//   };

//   return (
//     <div className="tablets-premium-modal-overlay">
//       <div className="tablets-premium-modal tablets-premium-modal-wide">
//         <div className="tablets-premium-modal-content">
//           <div className="tablets-premium-modal-header">
//             <h2 className="tablets-premium-modal-title">
//               {medicine ? 'Edit Medicine' : 'Add New Medicine'}
//             </h2>
//             <button onClick={onClose} className="tablets-premium-modal-close">
//               <X className="tablets-premium-icon" />
//             </button>
//           </div>

//           {error && (
//             <div className="tablets-premium-alert tablets-premium-alert-error">
//               {error}
//             </div>
//           )}

//           <form onSubmit={handleSubmit} className="tablets-premium-form">
//             {/* Basic Information */}
//             <div className="tablets-premium-form-section">
//               <h3 className="tablets-premium-form-section-title">
//                 <Package className="w-4 h-4" />
//                 Basic Information
//               </h3>
//               <div className="tablets-premium-form-grid">
//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Formula *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.name}
//                     onChange={(e) => setFormData({ ...formData, name: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="Paracetamol"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Brand *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.brand}
//                     onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="Crocin"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Company *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.company}
//                     onChange={(e) => setFormData({ ...formData, company: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="GSK Pharmaceuticals"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Strength *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.strength}
//                     onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="500mg"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Category *</label>
//                   <select
//                     value={formData.category}
//                     onChange={(e) => setFormData({ ...formData, category: e.target.value })}
//                     className="tablets-premium-select"
//                   >
//                     {categories.map((cat) => (
//                       <option key={cat} value={cat}>{cat}</option>
//                     ))}
//                   </select>
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Dosage Form</label>
//                   <select
//                     value={formData.dosageForm}
//                     onChange={(e) => setFormData({ ...formData, dosageForm: e.target.value })}
//                     className="tablets-premium-select"
//                   >
//                     <option value="Tablet">Tablet</option>
//                     <option value="Capsule">Capsule</option>
//                     <option value="Syrup">Syrup</option>
//                     <option value="Injection">Injection</option>
//                     <option value="Cream">Cream</option>
//                     <option value="Drops">Drops</option>
//                   </select>
//                 </div>
//               </div>
//             </div>

//             {/* Packaging Information */}
//             <div className="tablets-premium-form-section">
//               <h3 className="tablets-premium-form-section-title">
//                 <Box className="w-4 h-4" />
//                 Packaging & Pricing
//               </h3>
//               <div className="tablets-premium-form-grid">
//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Pack Type *</label>
//                   <select
//                     value={formData.packaging.packType}
//                     onChange={(e) => setFormData({
//                       ...formData,
//                       packaging: { ...formData.packaging, packType: e.target.value }
//                     })}
//                     className="tablets-premium-select"
//                   >
//                     <option value="Strip">Strip</option>
//                     <option value="Blister">Blister</option>
//                     <option value="Bottle">Bottle</option>
//                     <option value="Box">Box</option>
//                     <option value="Vial">Vial</option>
//                     <option value="Tube">Tube</option>
//                     <option value="Sachet">Sachet</option>
//                     <option value="Ampoule">Ampoule</option>
//                   </select>
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Pieces Per Pack *</label>
//                   <input
//                     type="number"
//                     required
//                     min="1"
//                     value={formData.packaging.unitsPerPack}
//                     onChange={(e) => handlePackPriceChange(
//                       formData.packaging.packPrice,
//                       parseInt(e.target.value) || 1
//                     )}
//                     className="tablets-premium-input"
//                     placeholder="10"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Pieces Type *</label>
//                   <select
//                     value={formData.packaging.unitType}
//                     onChange={(e) => setFormData({
//                       ...formData,
//                       packaging: { ...formData.packaging, unitType: e.target.value }
//                     })}
//                     className="tablets-premium-select"
//                   >
//                     <option value="Tablet">Tablet</option>
//                     <option value="Capsule">Capsule</option>
//                     <option value="ml">ml</option>
//                     <option value="gm">gm</option>
//                     <option value="Piece">Piece</option>
//                   </select>
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Pack Price (₹) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     step="0.01"
//                     value={formData.packaging.packPrice}
//                     onChange={(e) => handlePackPriceChange(
//                       parseFloat(e.target.value) || 0,
//                       formData.packaging.unitsPerPack
//                     )}
//                     className="tablets-premium-input"
//                     placeholder="80.00"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Pieces Price (₹) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     step="0.01"
//                     value={formData.packaging.unitPrice}
//                     onChange={(e) => setFormData({
//                       ...formData,
//                       packaging: { ...formData.packaging, unitPrice: e.target.value }
//                     })}
//                     className="tablets-premium-input"
//                     placeholder="8.00"
//                     readOnly
//                   />
//                   <p className="tablets-premium-help-text">
//                     Auto-calculated from pack price
//                   </p>
//                 </div>
//               </div>
//             </div>

//             {/* Stock Management */}
//             <div className="tablets-premium-form-section">
//               <h3 className="tablets-premium-form-section-title">
//                 <Package className="w-4 h-4" />
//                 Stock Management
//               </h3>
//               <div className="tablets-premium-form-grid">
//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Stock (in Packs) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     value={formData.stock}
//                     onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="50"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Loose Units</label>
//                   <input
//                     type="number"
//                     min="0"
//                     value={formData.looseUnits}
//                     onChange={(e) => setFormData({ ...formData, looseUnits: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="0"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Min Stock Level</label>
//                   <input
//                     type="number"
//                     min="0"
//                     value={formData.minStockLevel}
//                     onChange={(e) => setFormData({ ...formData, minStockLevel: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="10"
//                   />
//                 </div>

//                 <div className="tablets-premium-form-group">
//                   <label className="tablets-premium-label">Max Stock Level</label>
//                   <input
//                     type="number"
//                     min="0"
//                     value={formData.maxStockLevel}
//                     onChange={(e) => setFormData({ ...formData, maxStockLevel: e.target.value })}
//                     className="tablets-premium-input"
//                     placeholder="500"
//                   />
//                 </div>

//                 {formData.stock && formData.packaging.unitsPerPack && (
//                   <div className="tablets-premium-form-group tablets-premium-form-group-full">
//                     <div className="tablets-premium-stock-summary">
//                       <strong>Total Units Available:</strong>
//                       <span className="tablets-premium-stock-total-value">
//                         {(parseInt(formData.stock) * parseInt(formData.packaging.unitsPerPack)) + parseInt(formData.looseUnits || 0)} units
//                       </span>
//                       <span className="tablets-premium-stock-breakdown">
//                         ({formData.stock} packs × {formData.packaging.unitsPerPack} + {formData.looseUnits || 0} loose)
//                       </span>
//                     </div>
//                   </div>
//                 )}
//               </div>
//             </div>

//             {/* Vendor Selection */}
//             <div className="tablets-premium-form-section">
//               <h3 className="tablets-premium-form-section-title">
//                 <Building2 className="w-4 h-4" />
//                 Suppliers / Vendors (Optional)
//               </h3>





//               <div className="tablets-premium-vendor-selection">
//                 {vendors.length === 0 ? (
//                   <div className="tablets-premium-no-vendors">
//                     <AlertTriangle className="w-5 h-5" />
//                     <p>No vendors available. You can add vendors later.</p>
//                   </div>
//                 ) : (
//                   <div className="tablets-premium-vendor-grid">
//                     {vendors.map((vendor) => (
//                       <label
//                         key={vendor._id}
//                         className={`tablets-premium-vendor-card ${
//                           selectedVendors.includes(vendor._id) ? 'selected' : ''
//                         }`}
//                       >
//                         <input
//                           type="checkbox"
//                           checked={selectedVendors.includes(vendor._id)}
//                           onChange={() => toggleVendor(vendor._id)}
//                           className="tablets-premium-vendor-checkbox"
//                         />
//                         <div className="tablets-premium-vendor-info">
//                           <div className="tablets-premium-vendor-name">
//                             {vendor.name}
//                             {selectedVendors.indexOf(vendor._id) === 0 && selectedVendors.includes(vendor._id) && (
//                               <span className="tablets-premium-vendor-badge">Preferred</span>
//                             )}
//                           </div>
//                           <div className="tablets-premium-vendor-company">{vendor.company}</div>
//                           <div className="tablets-premium-vendor-contact">
//                             {vendor.phone} • {vendor.email}
//                           </div>
//                         </div>
//                       </label>
//                     ))}
//                   </div>
//                 )}
//               </div>
//             </div>

//             {/* Description */}
//             <div className="tablets-premium-form-section">
//               <div className="tablets-premium-form-group tablets-premium-form-group-full">
//                 <label className="tablets-premium-label">Description</label>
//                 <textarea
//                   value={formData.description}
//                   onChange={(e) => setFormData({ ...formData, description: e.target.value })}
//                   rows="3"
//                   className="tablets-premium-textarea"
//                   placeholder="Additional information about the medicine..."
//                 />
//               </div>
//             </div>

//             {/* Form Actions */}
//             <div className="tablets-premium-form-actions">
//               <button
//                 type="button"
//                 onClick={onClose}
//                 className="tablets-premium-btn tablets-premium-btn-secondary tablets-premium-btn-full"
//               >
//                 Cancel
//               </button>
//               <button
//                 type="submit"
//                 disabled={loading}
//                 className="tablets-premium-btn tablets-premium-btn-primary tablets-premium-btn-full"
//               >
//                 {loading ? (
//                   <>
//                     <div className="tablets-premium-spinner-small"></div>
//                     <span>Saving...</span>
//                   </>
//                 ) : (
//                   <>
//                     <CheckCircle className="w-4 h-4" />
//                     <span>{medicine ? 'Update Medicine' : 'Add Medicine'}</span>
//                   </>
//                 )}
//               </button>
//             </div>
//           </form>
//         </div>
//       </div>
//     </div>
//   );
// };


// Medicine Form Modal Component
// const MedicineFormModal = ({ product, vendors, categories, onClose,/ onSuccess }) => {
//   const [formData, setFormData] = useState({
//     // DB field: brand -> UI: Product Name
//     brand: product?.brand || '',
    
//     // DB field: category -> UI: Product Category
//     category: product?.category || 'General',
    
//     // DB field: name -> UI: Formula + Strength
//     name: product?.name || '',
    
//     // DB field: company -> UI: Company Name
//     company: product?.company || '',
    
//     // DB field: dosageForm -> UI: Package Type (merged with dosage)
//     dosageForm: product?.dosageForm || 'Tablet',
    
//     packaging: product?.packaging || {
//       // DB field: packType -> UI: Package Type
//       packType: 'Strip',
//       // DB field: unitsPerPack -> UI: Pieces per Pack
//       unitsPerPack: 10,
//       // DB field: unitType -> UI: Piece Type
//       unitType: 'Tablet',
//       // DB field: packPrice -> UI: Product MRP
//       packPrice: '',
//       // DB field: unitPrice -> UI: Per Piece Price
//       unitPrice: '',
//       canSellByPack: true,
//       canSellByUnit: true
//     },
    
//     // DB field: strength -> UI: Batch Number
//     strength: product?.strength || '',
    
//     // DB field: stock -> UI: Is Stock Available (converted to boolean)
//     stock: product?.stock || 0,
//     looseUnits: product?.looseUnits || 0,
    
//     description: product?.description || '',
//     suppliers: product?.suppliers || []
//   });

//   const [selectedVendors, setSelectedVendors] = useState(
//     product?.suppliers?.map(s => s.vendor) || []
//   );
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState('');

//   // Package type options (merged with dosage types)
//   const packageTypes = [
//     'Strip', 'Blister', 'Bottle', 'Box', 'Vial', 'Tube', 'Sachet', 'Ampoule',
//     'Strip - Tablet', 'Strip - Capsule', 'Bottle - Syrup', 'Bottle - Suspension',
//     'Box - Injection', 'Packet - Powder'
//   ];

//   const pieceTypes = ['Tablet', 'Capsule', 'ml', 'gm', 'Piece'];

//   const handlePackPriceChange = (packPrice, unitsPerPack) => {
//     const unitPrice = packPrice && unitsPerPack ? (packPrice / unitsPerPack).toFixed(2) : '';
//     setFormData(prev => ({
//       ...prev,
//       packaging: {
//         ...prev.packaging,
//         packPrice: packPrice,
//         unitsPerPack: unitsPerPack,
//         unitPrice: unitPrice
//       }
//     }));
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setLoading(true);
//     setError('');

//     try {
//       const token = localStorage.getItem('token');
      
//       // Prepare suppliers data
//       const suppliersData = selectedVendors.map((vendorId, index) => {
//         const vendor = vendors.find(v => v._id === vendorId);
//         return {
//           vendor: vendorId,
//           vendorName: vendor?.name || '',
//           supplierPrice: 0,
//           isPreferred: index === 0,
//           addedAt: new Date()
//         };
//       });

//       const dataToSend = {
//         ...formData,
//         suppliers: suppliersData,
//         packaging: {
//           ...formData.packaging,
//           packPrice: parseFloat(formData.packaging.packPrice) || 0,
//           unitPrice: parseFloat(formData.packaging.unitPrice) || 0,
//           unitsPerPack: parseInt(formData.packaging.unitsPerPack) || 1
//         },
//         stock: parseInt(formData.stock) || 0,
//         looseUnits: parseInt(formData.looseUnits) || 0
//       };

//       const url = product 
//         ? `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/owner/medicines/${product._id}`
//         : `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/owner/medicines`;
      
//       const method = product ? 'PUT' : 'POST';

//       const response = await fetch(url, {
//         method,
//         headers: {
//           'Content-Type': 'application/json',
//           'Authorization': `Bearer ${token}`
//         },
//         body: JSON.stringify(dataToSend)
//       });

//       const result = await response.json();
      
//       if (response.ok) {
//         onSuccess();
//       } else {
//         setError(result.message || 'Failed to save product');
//       }
//     } catch (error) {
//       setError(error.message || 'Failed to save product');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const toggleVendor = (vendorId) => {
//     setSelectedVendors(prev => 
//       prev.includes(vendorId)
//         ? prev.filter(id => id !== vendorId)
//         : [...prev, vendorId]
//     );
//   };

//   return (
//     <div style={styles.modalOverlay}>
//       <div style={styles.modal}>
//         <div style={styles.modalContent}>
//           <div style={styles.modalHeader}>
//             <h2 style={styles.modalTitle}>
//               {product ? 'Edit Product' : 'Add New Product'}
//             </h2>
//             <button onClick={onClose} style={styles.modalClose}>
//               <X size={24} />
//             </button>
//           </div>

//           {error && (
//             <div style={styles.alert}>{error}</div>
//           )}

//           <form onSubmit={handleSubmit} style={styles.form}>
//             {/* 1. Product Name (was: brand) */}
//             <div style={styles.formSection}>
//               <h3 style={styles.sectionTitle}>Basic Information</h3>
              
//               <div style={styles.formGrid}>
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Product Name *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.brand}
//                     onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
//                     style={styles.input}
//                     placeholder="e.g. Calpol"
//                   />
//                 </div>

//                 {/* 2. Product Category (was: category) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Product Category *</label>
//                   <select
//                     value={formData.category}
//                     onChange={(e) => setFormData({ ...formData, category: e.target.value })}
//                     style={styles.select}
//                   >
//                     {categories.map((cat) => (
//                       <option key={cat} value={cat}>{cat}</option>
//                     ))}
//                   </select>
//                 </div>

//                 {/* 3. Formula + Strength (was: name) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Formula + Strength *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.name}
//                     onChange={(e) => setFormData({ ...formData, name: e.target.value })}
//                     style={styles.input}
//                     placeholder="e.g. Paracetamol 500"
//                   />
//                 </div>

//                 {/* 4. Company Name (was: company) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Company Name *</label>
//                   <input
//                     type="text"
//                     required
//                     value={formData.company}
//                     onChange={(e) => setFormData({ ...formData, company: e.target.value })}
//                     style={styles.input}
//                     placeholder="e.g. GSK Pharmaceuticals"
//                   />
//                 </div>
//               </div>
//             </div>

//             {/* Packaging Section */}
//             <div style={styles.formSection}>
//               <h3 style={styles.sectionTitle}>Packaging & Pricing</h3>
              
//               <div style={styles.formGrid}>
//                 {/* 5. Package Type (merged with dosage) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Package Type *</label>
//                   <select
//                     value={formData.packaging.packType}
//                     onChange={(e) => setFormData({
//                       ...formData,
//                       packaging: { ...formData.packaging, packType: e.target.value }
//                     })}
//                     style={styles.select}
//                   >
//                     {packageTypes.map((type) => (
//                       <option key={type} value={type}>{type}</option>
//                     ))}
//                   </select>
//                 </div>

//                 {/* 6. Pieces per Pack */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Pieces per Pack *</label>
//                   <input
//                     type="number"
//                     required
//                     min="1"
//                     value={formData.packaging.unitsPerPack}
//                     onChange={(e) => handlePackPriceChange(
//                       formData.packaging.packPrice,
//                       parseInt(e.target.value) || 1
//                     )}
//                     style={styles.input}
//                     placeholder="10"
//                   />
//                 </div>

//                 {/* 7. Piece Type */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Piece Type *</label>
//                   <select
//                     value={formData.packaging.unitType}
//                     onChange={(e) => setFormData({
//                       ...formData,
//                       packaging: { ...formData.packaging, unitType: e.target.value }
//                     })}
//                     style={styles.select}
//                   >
//                     {pieceTypes.map((type) => (
//                       <option key={type} value={type}>{type}</option>
//                     ))}
//                   </select>
//                 </div>

//                 {/* 8. Product MRP (was: packPrice) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Product MRP (₹) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     step="0.01"
//                     value={formData.packaging.packPrice}
//                     onChange={(e) => handlePackPriceChange(
//                       parseFloat(e.target.value) || 0,
//                       formData.packaging.unitsPerPack
//                     )}
//                     style={styles.input}
//                     placeholder="80.00"
//                   />
//                 </div>

//                 {/* 9. Per Piece Price (was: unitPrice - auto-calculated) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Per Piece Price (₹) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     step="0.01"
//                     value={formData.packaging.unitPrice}
//                     readOnly
//                     style={{ ...styles.input, backgroundColor: '#f3f4f6' }}
//                     placeholder="8.00"
//                   />
//                   <p style={styles.helpText}>Auto-calculated from MRP</p>
//                 </div>

//                 {/* 10. Batch Number (was: strength) */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Batch Number</label>
//                   <input
//                     type="text"
//                     value={formData.strength}
//                     onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
//                     style={styles.input}
//                     placeholder="e.g. BATCH-102A"
//                   />
//                 </div>
//               </div>
//             </div>

//             {/* Stock Section - Simplified */}
//             <div style={styles.formSection}>
//               <h3 style={styles.sectionTitle}>Stock Management</h3>
              
//               <div style={styles.formGrid}>
//                 {/* Stock in Packs */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.label}>Stock (in Packs) *</label>
//                   <input
//                     type="number"
//                     required
//                     min="0"
//                     value={formData.stock}
//                     onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
//                     style={styles.input}
//                     placeholder="50"
//                   />
//                 </div>

//                 {/* Loose Units */}
//                 {/* <div style={styles.formGroup}>
//                   <label style={styles.label}>Loose Pieces</label>
//                   <input
//                     type="number"
//                     min="0"
//                     value={formData.looseUnits}
//                     onChange={(e) => setFormData({ ...formData, looseUnits: e.target.value })}
//                     style={styles.input}
//                     placeholder="0"
//                   />
//                 </div> */}

//                 {/* 11. Is Stock Available - Checkbox */}
//                 <div style={styles.formGroup}>
//                   <label style={styles.checkboxLabel}>
//                     <input
//                       type="checkbox"
//                       checked={formData.stock > 0 || formData.looseUnits > 0}
//                       onChange={(e) => {
//                         if (!e.target.checked) {
//                           setFormData({ ...formData, stock: 0, looseUnits: 0 });
//                         }
//                       }}
//                       style={styles.checkbox}
//                     />
//                     Is Stock Available?
//                   </label>
//                 </div>
//               </div>

//               {formData.stock && formData.packaging.unitsPerPack && (
//                 <div style={styles.stockSummary}>
//                   <strong>Total Units Available:</strong>
//                   <span style={styles.stockTotal}>
//                     {(parseInt(formData.stock) * parseInt(formData.packaging.unitsPerPack)) + parseInt(formData.looseUnits || 0)} units
//                   </span>
//                 </div>
//               )}
//             </div>

//             {/* Vendor Section */}
//             <div style={styles.formSection}>
//               <h3 style={styles.sectionTitle}>Vendors (Optional)</h3>
              
//               {vendors.length === 0 ? (
//                 <div style={styles.noVendors}>
//                   <AlertTriangle size={20} />
//                   <p>No vendors available. You can add vendors later.</p>
//                 </div>
//               ) : (
//                 <div style={styles.vendorGrid}>
//                   {vendors.map((vendor) => (
//                     <label
//                       key={vendor._id}
//                       style={{
//                         ...styles.vendorCard,
//                         ...(selectedVendors.includes(vendor._id) ? styles.vendorCardSelected : {})
//                       }}
//                     >
//                       <input
//                         type="checkbox"
//                         checked={selectedVendors.includes(vendor._id)}
//                         onChange={() => toggleVendor(vendor._id)}
//                         style={styles.vendorCheckbox}
//                       />
//                       <div>
//                         <div style={styles.vendorName}>
//                           {vendor.name}
//                           {selectedVendors.indexOf(vendor._id) === 0 && selectedVendors.includes(vendor._id) && (
//                             <span style={styles.preferredBadge}>Preferred</span>
//                           )}
//                         </div>
//                         <div style={styles.vendorCompany}>{vendor.company}</div>
//                         <div style={styles.vendorContact}>
//                           {vendor.phone} • {vendor.email}
//                         </div>
//                       </div>
//                     </label>
//                   ))}
//                 </div>
//               )}
//             </div>

//             {/* Description */}
//             <div style={styles.formSection}>
//               <div style={styles.formGroup}>
//                 <label style={styles.label}>Description</label>
//                 <textarea
//                   value={formData.description}
//                   onChange={(e) => setFormData({ ...formData, description: e.target.value })}
//                   rows="3"
//                   style={styles.textarea}
//                   placeholder="Additional information about the product..."
//                 />
//               </div>
//             </div>

//             {/* Form Actions */}
//             <div style={styles.formActions}>
//               <button
//                 type="button"
//                 onClick={onClose}
//                 style={styles.btnSecondary}
//               >
//                 Cancel
//               </button>
//               <button
//                 type="submit"
//                 disabled={loading}
//                 style={styles.btnPrimary}
//               >
//                 {loading ? (
//                   <>
//                     <div style={styles.spinner}></div>
//                     <span>Saving...</span>
//                   </>
//                 ) : (
//                   <>
//                     <CheckCircle size={16} />
//                     <span>{product ? 'Update Product' : 'Add Product'}</span>
//                   </>
//                 )}
//               </button>
//             </div>
//           </form>
//         </div>
//       </div>
//     </div>
//   );
// };

// import React, { useState } from 'react';
// import { 
//   Plus, X, CheckCircle, AlertTriangle, Building2, 
//   Box, Package, DollarSign, UserPlus
// } from 'lucide-react';      



const MedicineFormModal = ({ product, vendors, categories, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    brand: product?.brand || '',
    category: product?.category || 'General',
    name: product?.name || '',
    company: product?.company || '',
    dosageForm: product?.dosageForm || 'Tablet',
    packaging: product?.packaging || {
      packType: 'Strip',
      unitsPerPack: 10,
      unitType: 'Tablet',
      packPrice: '',
      unitPrice: '',
      canSellByPack: true,
      canSellByUnit: true
    },
    strength: product?.strength || '',
    stock: product?.stock || 0,
    looseUnits: product?.looseUnits || 0,
    description: product?.description || '',
    suppliers: product?.suppliers || []
  });

  const [selectedVendors, setSelectedVendors] = useState(
    product?.suppliers?.map(s => s.vendor) || []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const packageTypes = [
    'Strip', 'Blister', 'Bottle', 'Box', 'Vial', 'Tube', 'Sachet', 'Ampoule'
  ];

  const pieceTypes = ['Tablet', 'Capsule', 'ml', 'gm', 'Piece'];

  const handlePackPriceChange = (packPrice, unitsPerPack) => {
    const unitPrice = packPrice && unitsPerPack ? (packPrice / unitsPerPack).toFixed(2) : '';
    setFormData(prev => ({
      ...prev,
      packaging: {
        ...prev.packaging,
        packPrice: packPrice,
        unitsPerPack: unitsPerPack,
        unitPrice: unitPrice
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const suppliersData = selectedVendors.map((vendorId, index) => {
        const vendor = vendors.find(v => v._id === vendorId);
        return {
          vendor: vendorId,
          vendorName: vendor?.name || '',
          supplierPrice: 0,
          isPreferred: index === 0,
          addedAt: new Date()
        };
      });

      const dataToSend = {
        ...formData,
        suppliers: suppliersData,
        packaging: {
          ...formData.packaging,
          packPrice: parseFloat(formData.packaging.packPrice) || 0,
          unitPrice: parseFloat(formData.packaging.unitPrice) || 0,
          unitsPerPack: parseInt(formData.packaging.unitsPerPack) || 1
        },
        stock: parseInt(formData.stock) || 0,
        looseUnits: parseInt(formData.looseUnits) || 0
      };

      // Simulated API call
      console.log('Submitting:', dataToSend);
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      onSuccess();
    } catch (error) {
      setError(error.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  const toggleVendor = (vendorId) => {
    setSelectedVendors(prev => 
      prev.includes(vendorId)
        ? prev.filter(id => id !== vendorId)
        : [...prev, vendorId]
    );
  };

  const handleAddVendorRedirect = () => {
    // In real app: window.location.href = '/owner/vendors';
    alert('Redirecting to Vendor Management page...');
  };

  return (
    <div style={styles.modalOverlay}>
      <div style={styles.modal}>
        <div style={styles.modalContent}>
          {/* Header */}
          <div style={styles.modalHeader}>
            <h2 style={styles.modalTitle}>
              {product ? 'Edit Product' : 'Add New Product'}
            </h2>
            <button onClick={onClose} style={styles.closeBtn}>
              <X size={24} />
            </button>
          </div>

          {error && (
            <div style={styles.errorAlert}>
              <AlertTriangle size={20} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form}>
            {/* Basic Information */}
            <div style={styles.section}>
              <div style={styles.sectionHeader}>
                <Package size={20} style={styles.sectionIcon} />
                <h3 style={styles.sectionTitle}>Basic Information</h3>
              </div>
              
              <div style={styles.grid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    style={styles.input}
                    placeholder="e.g. Calpol"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Product Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    style={styles.select}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Formula + Strength *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    style={styles.input}
                    placeholder="e.g. Paracetamol 500mg"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Company Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    style={styles.input}
                    placeholder="e.g. GSK Pharmaceuticals"
                  />
                </div>
              </div>
            </div>

            {/* Packaging & Pricing */}
            <div style={styles.section}>
              <div style={styles.sectionHeader}>
                <Box size={20} style={styles.sectionIcon} />
                <h3 style={styles.sectionTitle}>Packaging & Pricing</h3>
              </div>
              
              <div style={styles.grid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Package Type *</label>
                  <select
                    value={formData.packaging.packType}
                    onChange={(e) => setFormData({
                      ...formData,
                      packaging: { ...formData.packaging, packType: e.target.value }
                    })}
                    style={styles.select}
                  >
                    {packageTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Packing Unit *</label>
                  <input
                    type="number"
                    required
                    // min="1"
                    value={formData.packaging.unitsPerPack}
                    onChange={(e) => {
  const value = e.target.value;
  handlePackPriceChange(
    formData.packaging.packPrice,
    value === "" ? "" : Number(value)
  );
}}

                    style={styles.input}
                    placeholder="10"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Piece Type *</label>
                  <select
                    value={formData.packaging.unitType}
                    onChange={(e) => setFormData({
                      ...formData,
                      packaging: { ...formData.packaging, unitType: e.target.value }
                    })}
                    style={styles.select}
                  >
                    {pieceTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Product MRP (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formData.packaging.packPrice}
                    onChange={(e) => handlePackPriceChange(
                      parseFloat(e.target.value) || 0,
                      formData.packaging.unitsPerPack
                    )}
                    style={styles.input}
                    placeholder="80.00"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Per Piece Price (₹)</label>
                  <input
                    type="number"
                    readOnly
                    value={formData.packaging.unitPrice}
                    style={styles.inputReadonly}
                    placeholder="Auto-calculated"
                  />
                  <span style={styles.helpText}>Auto-calculated from MRP</span>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Batch Number</label>
                  <input
                    type="text"
                    value={formData.strength}
                    onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
                    style={styles.input}
                    placeholder="e.g. BATCH-102A"
                  />
                </div>
              </div>
            </div>

            {/* Stock Management */}
            <div style={styles.section}>
              <div style={styles.sectionHeader}>
                <Package size={20} style={styles.sectionIcon} />
                <h3 style={styles.sectionTitle}>Stock Management</h3>
              </div>
              
              <div style={styles.grid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Stock (in Packs) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    style={styles.input}
                    placeholder="50"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={formData.stock > 0 || formData.looseUnits > 0}
                      onChange={(e) => {
                        if (!e.target.checked) {
                          setFormData({ ...formData, stock: 0, looseUnits: 0 });
                        }
                      }}
                      style={styles.checkbox}
                    />
                    <span style={styles.checkboxText}>Is Stock Available?</span>
                  </label>
                </div>
              </div>

              {formData.stock && formData.packaging.unitsPerPack && (
                <div style={styles.stockSummary}>
                  <strong>Total Units Available:</strong>
                  <span style={styles.stockTotal}>
                    {(parseInt(formData.stock) * parseInt(formData.packaging.unitsPerPack)) + 
                     parseInt(formData.looseUnits || 0)} units
                  </span>
                  <span style={styles.stockBreakdown}>
                    ({formData.stock} packs × {formData.packaging.unitsPerPack} 
                    {formData.looseUnits > 0 ? ` + ${formData.looseUnits} loose` : ''})
                  </span>
                </div>
              )}
            </div>

            {/* Vendors Section */}
            <div style={styles.section}>
              <div style={styles.sectionHeader}>
                <Building2 size={20} style={styles.sectionIcon} />
                <h3 style={styles.sectionTitle}>Party/ Stockist Details (Optional)</h3>
              </div>
              
              {vendors.length === 0 ? (
                <div style={styles.noVendors}>
                  <AlertTriangle size={20} />
                  <p>No vendors available. Add vendors to link them with products.</p>
                </div>
              ) : (
                <div style={styles.vendorGrid}>
                  {vendors.map((vendor) => (
                    <label
                      key={vendor._id}
                      style={{
                        ...styles.vendorCard,
                        ...(selectedVendors.includes(vendor._id) ? styles.vendorCardSelected : {})
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedVendors.includes(vendor._id)}
                        onChange={() => toggleVendor(vendor._id)}
                        style={styles.vendorCheckbox}
                      />
                      <div style={styles.vendorInfo}>
                        <div style={styles.vendorName}>
                          {vendor.name}
                          {selectedVendors.indexOf(vendor._id) === 0 && 
                           selectedVendors.includes(vendor._id) && (
                            <span style={styles.preferredBadge}>Preferred</span>
                          )}
                        </div>
                        <div style={styles.vendorCompany}>{vendor.company}</div>
                        <div style={styles.vendorContact}>
                          {vendor.phone} • {vendor.email}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Description */}
            {/* <div style={styles.section}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                  style={styles.textarea}
                  placeholder="Additional information about the product..."
                />
              </div>
            </div> */}

            {/* Form Actions */}
            <div style={styles.formActions}>
              <button
                type="button"
                onClick={onClose}
                style={styles.btnSecondary}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                style={{
                  ...styles.btnPrimary,
                  ...(loading ? styles.btnDisabled : {})
                }}
              >
                {loading ? (
                  <>
                    <div style={styles.spinner}></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle size={16} />
                    <span>{product ? 'Update Product' : 'Add Product'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Floating Add Vendor Button */}

    </div>
  );
};




// ⭐ NEW: Category Management Modal Component
const CategoryManagementModal = ({ categories, onClose, onSave }) => {
  const [localCategories, setLocalCategories] = useState([...categories]);
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');

  const handleAddCategory = () => {
    const trimmedCategory = newCategory.trim();
    
    if (!trimmedCategory) {
      setError('Category name cannot be empty');
      return;
    }

    if (localCategories.includes(trimmedCategory)) {
      setError('Category already exists');
      return;
    }

    setLocalCategories([...localCategories, trimmedCategory]);
    setNewCategory('');
    setError('');
  };

  const handleDeleteCategory = (categoryToDelete) => {
    if (localCategories.length <= 1) {
      setError('You must have at least one category');
      return;
    }

    if (window.confirm(`Are you sure you want to delete "${categoryToDelete}" category?`)) {
      setLocalCategories(localCategories.filter(cat => cat !== categoryToDelete));
      setError('');
    }
  };

  const handleSave = () => {
    if (localCategories.length === 0) {
      setError('You must have at least one category');
      return;
    }
    onSave(localCategories);
    onClose();
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCategory();
    }
  };

  return (
    <div className="tablets-premium-modal-overlay">
      <div className="tablets-premium-modal">
        <div className="tablets-premium-modal-content">
          <div className="tablets-premium-modal-header">
            <h2 className="tablets-premium-modal-title">Manage Categories</h2>
            <button onClick={onClose} className="tablets-premium-modal-close">
              <X className="tablets-premium-icon" />
            </button>
          </div>

          {error && (
            <div className="tablets-premium-alert tablets-premium-alert-error">
              {error}
            </div>
          )}

          <div className="tablets-premium-form">
            {/* Add New Category */}
            <div className="tablets-premium-form-section">
              <h3 className="tablets-premium-form-section-title">Add New Category</h3>
              <div className="tablets-premium-form-group" style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => {
                    setNewCategory(e.target.value);
                    setError('');
                  }}
                  onKeyPress={handleKeyPress}
                  className="tablets-premium-input"
                  placeholder="Enter category name (e.g., Cardiac Care)"
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="tablets-premium-btn tablets-premium-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            </div>

            {/* Existing Categories */}
            <div className="tablets-premium-form-section">
              <h3 className="tablets-premium-form-section-title">
                Existing Categories ({localCategories.length})
              </h3>
              <div className="tablets-premium-category-list">
                {localCategories.map((category) => (
                  <div key={category} className="tablets-premium-category-item">
                    <span className="tablets-premium-category-name">{category}</span>
                    <button
                      onClick={() => handleDeleteCategory(category)}
                      className="tablets-premium-action-btn tablets-premium-action-btn-delete"
                      title="Delete category"
                    >
                      <Trash2 className="tablets-premium-action-icon" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="tablets-premium-form-actions">
              <button
                type="button"
                onClick={onClose}
                className="tablets-premium-btn tablets-premium-btn-secondary tablets-premium-btn-full"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="tablets-premium-btn tablets-premium-btn-primary tablets-premium-btn-full"
              >
                <CheckCircle className="w-4 h-4" />
                Save Categories
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// const styles = {
//   container: {
//     minHeight: '100vh',
//     backgroundColor: '#f9fafb',
//     padding: '1.5rem'
//   },
//   header: {
//     backgroundColor: 'white',
//     borderRadius: '12px',
//     padding: '1.5rem',
//     marginBottom: '1.5rem',
//     boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
//   },
//   headerContent: {
//     maxWidth: '1400px',
//     margin: '0 auto'
//   },
//   headerTop: {
//     display: 'flex',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     marginBottom: '1.5rem'
//   },
//   title: {
//     fontSize: '1.875rem',
//     fontWeight: 'bold',
//     color: '#111827',
//     margin: 0
//   },
//   subtitle: {
//     color: '#6b7280',
//     marginTop: '0.25rem'
//   },
//   headerActions: {
//     display: 'flex',
//     gap: '0.75rem'
//   },
//   searchWrapper: {
//     position: 'relative',
//     maxWidth: '500px'
//   },
//   searchIcon: {
//     position: 'absolute',
//     left: '1rem',
//     top: '50%',
//     transform: 'translateY(-50%)',
//     color: '#9ca3af'
//   },
//   searchInput: {
//     width: '100%',
//     padding: '0.75rem 1rem 0.75rem 3rem',
//     border: '1px solid #e5e7eb',
//     borderRadius: '8px',
//     fontSize: '0.875rem',
//     outline: 'none'
//   },
//   main: {
//     backgroundColor: 'white',
//     borderRadius: '12px',
//     padding: '1.5rem',
//     boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
//   },
//   loading: {
//     textAlign: 'center',
//     padding: '3rem',
//     color: '#6b7280'
//   },
//   empty: {
//     textAlign: 'center',
//     padding: '3rem'
//   },
//   emptyIcon: {
//     color: '#9ca3af',
//     marginBottom: '1rem'
//   },
//   tableWrapper: {
//     overflowX: 'auto'
//   },
//   table: {
//     width: '100%',
//     borderCollapse: 'collapse'
//   },
//   th: {
//     padding: '0.75rem',
//     textAlign: 'left',
//     fontSize: '0.75rem',
//     fontWeight: '600',
//     color: '#6b7280',
//     textTransform: 'uppercase',
//     borderBottom: '1px solid #e5e7eb'
//   },
//   tr: {
//     borderBottom: '1px solid #f3f4f6'
//   },
//   td: {
//     padding: '1rem 0.75rem'
//   },
//   productInfo: {
//     display: 'flex',
//     flexDirection: 'column',
//     gap: '0.25rem'
//   },
//   productName: {
//     fontWeight: '500',
//     color: '#111827'
//   },
//   productMeta: {
//     fontSize: '0.875rem',
//     color: '#6b7280'
//   },
//   batchNumber: {
//     fontSize: '0.875rem',
//     color: '#6b7280',
//     marginTop: '0.25rem'
//   },
//   packInfo: {
//     display: 'flex',
//     flexDirection: 'column',
//     gap: '0.25rem'
//   },
//   packUnits: {
//     fontSize: '0.875rem',
//     color: '#6b7280'
//   },
//   pricing: {
//     display: 'flex',
//     flexDirection: 'column',
//     gap: '0.25rem'
//   },
//   unitPrice: {
//     fontSize: '0.875rem',
//     color: '#6b7280'
//   },
//   stockInfo: {
//     display: 'flex',
//     flexDirection: 'column',
//     gap: '0.25rem'
//   },
//   looseStock: {
//     fontSize: '0.875rem',
//     color: '#6b7280'
//   },
//   badgeSuccess: {
//     display: 'inline-block',
//     padding: '0.25rem 0.75rem',
//     backgroundColor: '#d1fae5',
//     color: '#065f46',
//     borderRadius: '9999px',
//     fontSize: '0.75rem',
//     fontWeight: '500'
//   },
//   badgeWarning: {
//     display: 'inline-block',
//     padding: '0.25rem 0.75rem',
//     backgroundColor: '#fef3c7',
//     color: '#92400e',

//     borderRadius: '9999px',
//     fontSize: '0.75rem',
//     fontWeight: '500'
//   },
//   badgeError: {
//     display: 'inline-block',
//     padding: '0.25rem 0.75rem',
//     backgroundColor: '#fee2e2',
//     color: '#b91c1c',

//     borderRadius: '9999px',
//     fontSize: '0.75rem',
//     fontWeight: '500'
//   },

// };

const styles = {
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.75)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '1rem',
    animation: 'fadeIn 0.2s ease'
  },
  modal: {
    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
    borderRadius: '24px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    maxWidth: '900px',
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    animation: 'slideUp 0.3s ease',
    border: '1px solid rgba(226, 232, 240, 0.8)'
  },
  modalContent: {
    padding: '2rem'
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '2rem',
    paddingBottom: '1rem',
    borderBottom: '2px solid #e2e8f0'
  },
  modalTitle: {
    fontSize: '1.875rem',
    fontWeight: '700',
    background: 'linear-gradient(135deg, #0066FF 0%, #00D2FF 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    margin: 0
  },
  closeBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.5rem',
    border: 'none',
    background: '#f1f5f9',
    color: '#64748b',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem'
  },
  section: {
    background: 'linear-gradient(135deg, #ffffff 0%, #fafbfc 100%)',
    borderRadius: '16px',
    padding: '1.5rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    marginBottom: '1.25rem',
    paddingBottom: '0.75rem',
    borderBottom: '2px solid #e2e8f0'
  },
  sectionIcon: {
    color: '#0066FF',
    flexShrink: 0
  },
  sectionTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    color: '#1e293b',
    margin: 0
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '1.25rem'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem'
  },
  label: {
    fontSize: '0.875rem',
    fontWeight: '600',
    color: '#334155',
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem'
  },
  input: {
    padding: '0.875rem 1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    color: '#1e293b',
    transition: 'all 0.2s ease',
    background: 'white',
    outline: 'none'
  },
  inputReadonly: {
    padding: '0.875rem 1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    color: '#64748b',
    background: '#f8fafc',
    cursor: 'not-allowed'
  },
  select: {
    padding: '0.875rem 1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    color: '#1e293b',
    background: 'white',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  textarea: {
    padding: '0.875rem 1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    color: '#1e293b',
    background: 'white',
    resize: 'vertical',
    minHeight: '100px',
    fontFamily: 'inherit',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  helpText: {
    fontSize: '0.75rem',
    color: '#64748b',
    fontStyle: 'italic'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    cursor: 'pointer',
    padding: '0.75rem',
    borderRadius: '8px',
    transition: 'background 0.2s ease'
  },
  checkbox: {
    width: '20px',
    height: '20px',
    cursor: 'pointer',
    accentColor: '#0066FF'
  },
  checkboxText: {
    fontSize: '0.9375rem',
    fontWeight: '500',
    color: '#334155'
  },
  stockSummary: {
    marginTop: '1rem',
    padding: '1rem',
    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
    border: '2px solid #93c5fd',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem'
  },
  stockTotal: {
    fontSize: '1.5rem',
    fontWeight: '700',
    color: '#1e40af',
    marginTop: '0.25rem'
  },
  stockBreakdown: {
    fontSize: '0.875rem',
    color: '#64748b'
  },
  vendorGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '1rem'
  },
  vendorCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '1rem',
    padding: '1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    background: 'white'
  },
  vendorCardSelected: {
    borderColor: '#0066FF',
    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 50%)',
    boxShadow: '0 4px 12px rgba(0, 102, 255, 0.15)'
  },
  vendorCheckbox: {
    width: '20px',
    height: '20px',
    cursor: 'pointer',
    marginTop: '2px',
    accentColor: '#0066FF',
    flexShrink: 0
  },
  vendorInfo: {
    flex: 1
  },
  vendorName: {
    fontWeight: '600',
    color: '#1e293b',
    fontSize: '0.9375rem',
    marginBottom: '0.25rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexWrap: 'wrap'
  },
  preferredBadge: {
    fontSize: '0.625rem',
    fontWeight: '700',
    color: 'white',
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    padding: '0.25rem 0.5rem',
    borderRadius: '999px',
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  },
  vendorCompany: {
    fontSize: '0.8125rem',
    color: '#64748b',
    marginBottom: '0.25rem'
  },
  vendorContact: {
    fontSize: '0.75rem',
    color: '#94a3b8'
  },
  noVendors: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1.5rem',
    background: '#fef3c7',
    border: '2px solid #fcd34d',
    borderRadius: '12px',
    color: '#92400e'
  },
  errorAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem',
    background: 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
    border: '2px solid #f87171',
    borderRadius: '12px',
    color: '#991b1b',
    marginBottom: '1.5rem'
  },
  formActions: {
    display: 'flex',
    gap: '1rem',
    paddingTop: '1.5rem',
    borderTop: '2px solid #e2e8f0'
  },
  btnSecondary: {
    flex: 1,
    padding: '0.875rem 1.5rem',
    border: '2px solid #e2e8f0',
    background: 'white',
    color: '#475569',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem'
  },
  btnPrimary: {
    flex: 1,
    padding: '0.875rem 1.5rem',
    border: 'none',
    background: 'linear-gradient(135deg, #0066FF 0%, #0052CC 100%)',
    color: 'white',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    boxShadow: '0 4px 12px rgba(0, 102, 255, 0.25)'
  },
  btnDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed'
  },
  spinner: {
    width: '16px',
    height: '16px',
    border: '2px solid rgba(255, 255, 255, 0.3)',
    borderTopColor: 'white',
    borderRadius: '50%',
    animation: 'spin 0.6s linear infinite'
  },
  floatingBtn: {
    position: 'fixed',
    bottom: '2rem',
    right: '2rem',
    width: '64px',
    height: '64px',
    border: 'none',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: 'white',
    borderRadius: '50%',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 24px rgba(22, 163, 74, 0.4)',
    transition: 'all 0.3s ease',
    zIndex: 1001
  }
};


export default ManageTablets;