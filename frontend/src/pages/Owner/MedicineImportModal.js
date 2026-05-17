import React, { useState } from 'react';
import { Upload, Download, CheckCircle, AlertTriangle, X, FileSpreadsheet, AlertCircle } from 'lucide-react';

const MedicineImportModal = ({ onClose, onSuccess, vendors }) => {
  const [file, setFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState([]);
  const [errors, setErrors] = useState([]);
  const [successCount, setSuccessCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  // Download Excel Template with updated fields
  const downloadTemplate = () => {
    // Simulated template download
    const template = [
      {
        'Product Name*': 'Calpol',
        'Product Category*': 'Pain Relief',
        'Formula + Strength*': 'Paracetamol 500mg',
        'Company Name*': 'GSK Pharmaceuticals',
        'Package Type*': 'Strip',
        'Pieces per Pack*': 10,
        'Piece Type*': 'Tablet',
        'Product MRP*': 80,
        'Per Piece Price': 8,
        'Batch Number': 'BATCH-102A',
        'Stock (Packs)*': 50,
        'Is Stock Available': 'Yes',
        'Description': 'For fever and pain relief',
        'Vendor Name': 'MediSupply Co'
      },
      {
        'Product Name*': 'Amoxil',
        'Product Category*': 'Antibiotic',
        'Formula + Strength*': 'Amoxicillin 250mg',
        'Company Name*': 'Abbott',
        'Package Type*': 'Blister',
        'Pieces per Pack*': 10,
        'Piece Type*': 'Capsule',
        'Product MRP*': 120,
        'Per Piece Price': 12,
        'Batch Number': 'BATCH-205B',
        'Stock (Packs)*': 30,
        'Is Stock Available': 'Yes',
        'Description': 'Antibiotic for bacterial infections',
        'Vendor Name': 'PharmaCorp'
      },
      {
        'Product Name*': 'Zyrtec',
        'Product Category*': 'Antihistamine',
        'Formula + Strength*': 'Cetirizine 5mg/5ml',
        'Company Name*': 'UCB India',
        'Package Type*': 'Bottle',
        'Pieces per Pack*': 100,
        'Piece Type*': 'ml',
        'Product MRP*': 95,
        'Per Piece Price': 0.95,
        'Batch Number': 'BATCH-308C',
        'Stock (Packs)*': 25,
        'Is Stock Available': 'Yes',
        'Description': 'For allergy relief',
        'Vendor Name': ''
      }
    ];

    const csvContent = [
      Object.keys(template[0]).join(','),
      ...template.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Medicine_Import_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handle File Selection
  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];

    if (!validTypes.includes(selectedFile.type) && !selectedFile.name.endsWith('.csv')) {
      alert('Please upload an Excel (.xlsx, .xls) or CSV file');
      return;
    }

    setFile(selectedFile);
    setErrors([]);
    setPreview([]);
    setSuccessCount(0);
    setFailedCount(0);
    parseFile(selectedFile);
  };

  // Parse CSV/Excel File
  const parseFile = (file) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          alert('The file is empty or has no valid data');
          return;
        }

        const headers = lines[0].split(',').map(h => h.trim());
        const data = lines.slice(1).map(line => {
          const values = line.split(',').map(v => v.trim());
          const row = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || '';
          });
          return row;
        });

        console.log('📄 Parsed data:', data.length, 'rows');

        const validated = validateData(data);
        setPreview(validated.valid);
        setErrors(validated.errors);

        console.log('✅ Valid:', validated.valid.length);
        console.log('❌ Errors:', validated.errors.length);

      } catch (error) {
        console.error('Parse error:', error);
        alert('Failed to parse file. Please check the format.');
      }
    };

    reader.readAsText(file);
  };

  // Validate Data with NEW field mapping
  const validateData = (data) => {
    const valid = [];
    const errors = [];

    const validPackTypes = ['Strip', 'Blister', 'Bottle', 'Box', 'Vial', 'Tube', 'Sachet', 'Ampoule'];
    const validPieceTypes = ['Tablet', 'Capsule', 'ml', 'gm', 'Piece'];
    const validCategories = ['General', 'Pain Relief', 'Antibiotic', 'Vitamin', 'Diabetes', 'Cardio', 'Antihistamine'];

    data.forEach((row, index) => {
      const rowNumber = index + 2;
      const rowErrors = [];

      // Map CSV fields to DB fields
      const medicine = {
        // CSV: Product Name → DB: brand
        brand: (row['Product Name*'] || '').toString().trim(),
        
        // CSV: Product Category → DB: category
        category: (row['Product Category*'] || 'General').toString().trim(),
        
        // CSV: Formula + Strength → DB: name
        name: (row['Formula + Strength*'] || '').toString().trim(),
        
        // CSV: Company Name → DB: company
        company: (row['Company Name*'] || '').toString().trim(),
        
        // CSV: Batch Number → DB: strength
        strength: (row['Batch Number'] || '').toString().trim(),
        
        // CSV: Package Type → DB: dosageForm
        dosageForm: (row['Package Type*'] || 'Tablet').toString().trim(),
        
        description: (row['Description'] || '').toString().trim(),
        
        packaging: {
          // CSV: Package Type → DB: packType
          packType: (row['Package Type*'] || 'Strip').toString().trim(),
          
          // CSV: Pieces per Pack → DB: unitsPerPack
          unitsPerPack: Number(row['Pieces per Pack*']) || 1,
          
          // CSV: Piece Type → DB: unitType
          unitType: (row['Piece Type*'] || 'Tablet').toString().trim(),
          
          // CSV: Product MRP → DB: packPrice
          packPrice: Number(row['Product MRP*']) || 0,
          
          // CSV: Per Piece Price → DB: unitPrice
          unitPrice: Number(row['Per Piece Price']) || 0,
          
          canSellByPack: true,
          canSellByUnit: true
        },
        
        // CSV: Stock (Packs) → DB: stock
        stock: Number(row['Stock (Packs)*']) || 0,
        looseUnits: 0,
        minStockLevel: 10,
        maxStockLevel: 500,
        suppliers: []
      };

      // ===== VALIDATION =====

      // Required fields validation
      if (!medicine.brand) rowErrors.push('Missing Product Name');
      if (!medicine.category) rowErrors.push('Missing Product Category');
      if (!medicine.name) rowErrors.push('Missing Formula + Strength');
      if (!medicine.company) rowErrors.push('Missing Company Name');

      // Category validation
      if (medicine.category && !validCategories.includes(medicine.category)) {
        rowErrors.push(`Invalid Category. Must be one of: ${validCategories.join(', ')}`);
      }

      // Packaging validation
      if (!medicine.packaging.packType) {
        rowErrors.push('Missing Package Type');
      } else if (!validPackTypes.includes(medicine.packaging.packType)) {
        rowErrors.push(`Invalid Package Type. Must be one of: ${validPackTypes.join(', ')}`);
      }

      if (!medicine.packaging.unitType) {
        rowErrors.push('Missing Piece Type');
      } else if (!validPieceTypes.includes(medicine.packaging.unitType)) {
        rowErrors.push(`Invalid Piece Type. Must be one of: ${validPieceTypes.join(', ')}`);
      }

      // Numeric validations
      if (isNaN(medicine.packaging.unitsPerPack) || medicine.packaging.unitsPerPack < 1) {
        rowErrors.push('Pieces per Pack must be a positive number (minimum 1)');
      }

      if (isNaN(medicine.packaging.packPrice) || medicine.packaging.packPrice <= 0) {
        rowErrors.push('Product MRP must be a positive number');
      }

      if (isNaN(medicine.stock) || medicine.stock < 0) {
        rowErrors.push('Stock must be a non-negative number');
      }

      // Auto-calculate per piece price if not provided
      if (!medicine.packaging.unitPrice || medicine.packaging.unitPrice <= 0) {
        medicine.packaging.unitPrice = medicine.packaging.packPrice / medicine.packaging.unitsPerPack;
      }

      // Stock availability check
      const isStockAvailable = (row['Is Stock Available'] || '').toString().toLowerCase();
      if (isStockAvailable === 'no' || isStockAvailable === 'false') {
        medicine.stock = 0;
      }

      // Vendor matching (optional)
      const vendorName = (row['Vendor Name'] || '').toString().trim();
      if (vendorName && vendors && vendors.length > 0) {
        const vendor = vendors.find(v => 
          v.name.toLowerCase() === vendorName.toLowerCase()
        );

        if (vendor) {
          medicine.suppliers.push({
            vendor: vendor._id,
            vendorName: vendor.name,
            supplierPrice: medicine.packaging.packPrice * 0.85, // 15% discount
            isPreferred: true,
            addedAt: new Date()
          });
        } else {
          console.warn(`Row ${rowNumber}: Vendor "${vendorName}" not found`);
        }
      }

      // Add to results
      if (rowErrors.length > 0) {
        errors.push({
          row: rowNumber,
          name: medicine.brand || medicine.name || 'Unknown',
          errors: rowErrors
        });
      } else {
        valid.push(medicine);
      }
    });

    return { valid, errors };
  };

  // Import Medicines
  const handleImport = async () => {
    if (preview.length === 0) {
      alert('No valid data to import');
      return;
    }

    setImporting(true);
    let successCount = 0;
    let failedCount = 0;
    const importErrors = [];

    try {
      for (let i = 0; i < preview.length; i++) {
        try {
          // Simulated API call
          await new Promise(resolve => setTimeout(resolve, 300));
          
          console.log(`✅ Imported: ${preview[i].brand} - ${preview[i].name}`);
          successCount++;
          
        } catch (error) {
          failedCount++;
          importErrors.push({
            name: preview[i].brand,
            error: error.message
          });
          console.error(`❌ Failed: ${preview[i].brand}`);
        }
      }

      setSuccessCount(successCount);
      setFailedCount(failedCount);
      
      if (importErrors.length > 0) {
        setErrors([...errors, ...importErrors.map((err, idx) => ({
          row: idx + 1 + preview.length,
          name: err.name,
          errors: [err.error]
        }))]);
      }

      if (successCount > 0) {
        setTimeout(() => {
          onSuccess();
        }, 2000);
      }

    } catch (error) {
      console.error('Import error:', error);
      alert('Failed to import medicines');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.content}>
          {/* Header */}
          <div style={styles.header}>
            <div style={styles.titleWrapper}>
              <FileSpreadsheet size={28} style={{ color: '#0066FF' }} />
              <h2 style={styles.title}>Import Products from Excel</h2>
            </div>
            <button onClick={onClose} style={styles.closeBtn}>
              <X size={24} />
            </button>
          </div>

          {/* Instructions */}
          <div style={styles.instructionsBox}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'start' }}>
              <AlertCircle size={24} style={{ color: '#0066FF', flexShrink: 0 }} />
              <div>
                <strong style={styles.instructionsTitle}>Quick Import Guide:</strong>
                <ol style={styles.instructionsList}>
                  <li>Download the template with updated field names</li>
                  <li>Fill in your product data (fields with * are required)</li>
                  <li>Product Name = Brand name (e.g., "Calpol")</li>
                  <li>Formula + Strength = Chemical composition (e.g., "Paracetamol 500mg")</li>
                  <li>Upload the completed file and review</li>
                  <li>Click "Import Products" to complete</li>
                </ol>
              </div>
            </div>
          </div>

          {/* Download Template */}
          <div style={styles.section}>
            <button
              onClick={downloadTemplate}
              style={styles.downloadBtn}
            >
              <Download size={20} />
              <span>Download Excel Template (Updated Fields)</span>
            </button>
          </div>

          {/* File Upload */}
          <div style={styles.section}>
            <h3 style={styles.sectionTitle}>Upload Your File</h3>
            <div style={styles.uploadBox}>
              <Upload size={48} style={{ color: '#64748b', marginBottom: '1rem' }} />
              <p style={styles.uploadText}>
                {file ? `📄 ${file.name}` : 'Choose Excel or CSV file'}
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileSelect}
                style={styles.fileInput}
              />
              <p style={styles.uploadHint}>
                Accepts: .xlsx, .xls, .csv files
              </p>
            </div>
          </div>

          {/* Preview */}
          {preview.length > 0 && (
            <div style={styles.section}>
              <div style={styles.previewHeader}>
                <CheckCircle size={20} style={{ color: '#10b981' }} />
                <h3 style={styles.sectionTitle}>Valid Products ({preview.length})</h3>
              </div>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead style={styles.thead}>
                    <tr>
                      <th style={styles.th}>Product Name</th>
                      <th style={styles.th}>Formula</th>
                      <th style={styles.th}>Company</th>
                      <th style={styles.th}>Category</th>
                      <th style={styles.th}>MRP</th>
                      <th style={styles.th}>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 10).map((med, idx) => (
                      <tr key={idx} style={styles.tr}>
                        <td style={styles.td}>{med.brand}</td>
                        <td style={styles.td}>{med.name}</td>
                        <td style={styles.td}>{med.company}</td>
                        <td style={styles.td}>{med.category}</td>
                        <td style={styles.td}>₹{med.packaging.packPrice}</td>
                        <td style={styles.td}>{med.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.length > 10 && (
                  <div style={styles.moreInfo}>
                    ... and {preview.length - 10} more products
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Errors */}
          {errors.length > 0 && (
            <div style={styles.section}>
              <div style={styles.errorHeader}>
                <AlertTriangle size={20} />
                <h3 style={{ ...styles.sectionTitle, color: '#dc2626' }}>
                  Errors Found ({errors.length} rows)
                </h3>
              </div>
              <div style={styles.errorList}>
                {errors.map((error, idx) => (
                  <div key={idx} style={styles.errorItem}>
                    <strong>Row {error.row}: {error.name}</strong>
                    <ul style={styles.errorItemList}>
                      {error.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Success Message */}
          {successCount > 0 && (
            <div style={styles.successBox}>
              <CheckCircle size={20} />
              <div>
                <strong>Success!</strong> {successCount} product(s) imported successfully.
                {failedCount > 0 && <span> ({failedCount} failed)</span>}
              </div>
            </div>
          )}

          {/* Actions */}
          <div style={styles.actions}>
            <button
              onClick={onClose}
              disabled={importing}
              style={styles.cancelBtn}
            >
              {successCount > 0 ? 'Close' : 'Cancel'}
            </button>
            <button
              onClick={handleImport}
              disabled={importing || preview.length === 0}
              style={{
                ...styles.importBtn,
                ...(importing || preview.length === 0 ? styles.btnDisabled : {})
              }}
            >
              {importing ? (
                <>
                  <div style={styles.spinner}></div>
                  <span>Importing... ({successCount + failedCount}/{preview.length})</span>
                </>
              ) : (
                <>
                  <Upload size={18} />
                  <span>Import {preview.length} Product{preview.length !== 1 ? 's' : ''}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.75)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '1rem'
  },
  modal: {
    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
    borderRadius: '24px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    maxWidth: '1000px',
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    border: '1px solid rgba(226, 232, 240, 0.8)'
  },
  content: {
    padding: '2rem'
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '2rem',
    paddingBottom: '1rem',
    borderBottom: '2px solid #e2e8f0'
  },
  titleWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem'
  },
  title: {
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
  instructionsBox: {
    padding: '1.5rem',
    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
    border: '2px solid #93c5fd',
    borderRadius: '16px',
    marginBottom: '1.5rem'
  },
  instructionsTitle: {
    display: 'block',
    marginBottom: '0.75rem',
    fontSize: '1.125rem',
    color: '#1e40af'
  },
  instructionsList: {
    marginLeft: '1.25rem',
    fontSize: '0.9375rem',
    lineHeight: '1.8',
    color: '#1e40af'
  },
  section: {
    marginBottom: '1.5rem'
  },
  sectionTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    color: '#1e293b',
    margin: 0
  },
  downloadBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.75rem',
    padding: '1rem 1.5rem',
    border: '2px solid #e2e8f0',
    background: 'white',
    color: '#475569',
    borderRadius: '12px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  uploadBox: {
    border: '2px dashed #cbd5e1',
    borderRadius: '16px',
    padding: '3rem 2rem',
    textAlign: 'center',
    background: 'linear-gradient(135deg, #fafbfc 0%, #f1f5f9 100%)',
    transition: 'all 0.2s'
  },
  uploadText: {
    marginTop: '1rem',
    color: '#475569',
    fontWeight: '500',
    fontSize: '1.125rem'
  },
  fileInput: {
    marginTop: '1rem',
    padding: '0.5rem 1rem',
    cursor: 'pointer'
  },
  uploadHint: {
    marginTop: '0.5rem',
    fontSize: '0.875rem',
    color: '#64748b'
  },
  previewHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1rem'
  },
  tableWrapper: {
    maxHeight: '300px',
    overflowY: 'auto',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    background: 'white'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.875rem'
  },
  thead: {
    background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
    position: 'sticky',
    top: 0
  },
  th: {
    padding: '0.875rem 1rem',
    textAlign: 'left',
    fontWeight: '600',
    color: '#64748b',
    fontSize: '0.75rem',
    textTransform: 'uppercase',
    borderBottom: '2px solid #e2e8f0'
  },
  tr: {
    borderBottom: '1px solid #f1f5f9'
  },
  td: {
    padding: '0.875rem 1rem',
    color: '#334155'
  },
  moreInfo: {
    padding: '1rem',
    textAlign: 'center',
    color: '#64748b',
    borderTop: '1px solid #e2e8f0',
    background: '#f8fafc',
    fontWeight: '500'
  },
  errorHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1rem',
    color: '#dc2626'
  },
  errorList: {
    maxHeight: '250px',
    overflowY: 'auto',
    background: '#fef2f2',
    borderRadius: '12px',
    padding: '0.5rem'
  },
  errorItem: {
    padding: '0.875rem',
    background: 'white',
    border: '2px solid #fecaca',
    borderRadius: '8px',
    marginBottom: '0.5rem',
    fontSize: '0.875rem',
    color: '#991b1b'
  },
  errorItemList: {
    marginTop: '0.5rem',
    marginLeft: '1.25rem',
    listStyle: 'disc'
  },
  successBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem 1.25rem',
    background: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)',
    border: '2px solid #6ee7b7',
    borderRadius: '12px',
    color: '#065f46',
    marginBottom: '1.5rem'
  },
  actions: {
    display: 'flex',
    gap: '1rem',
    paddingTop: '1.5rem',
    borderTop: '2px solid #e2e8f0'
  },
  cancelBtn: {
    flex: 1,
    padding: '0.875rem 1.5rem',
    border: '2px solid #e2e8f0',
    background: 'white',
    color: '#475569',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  importBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.875rem 1.5rem',
    border: 'none',
    background: 'linear-gradient(135deg, #0066FF 0%, #0052CC 100%)',
    color: 'white',
    borderRadius: '12px',
    fontSize: '0.9375rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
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
  }
};


export default MedicineImportModal;