// src/services/billService.js - COMPLETE VERSION
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL;
class BillService {
  constructor() {
    this.api = axios.create({
      baseURL: `${API_BASE_URL}`,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.api.interceptors.response.use(
      (response) => response.data,
      (error) => {
        console.error('Bill API Error:', error.response?.data || error.message);
        const errorMessage = error.response?.data?.message || 'An error occurred';
        throw new Error(errorMessage);
      }
    );
  }

  async generateBill(billData) {
    try {
      return await this.api.post('/bills/generate', billData);
    } catch (error) {
      console.error('Generate bill error:', error);
      throw error;
    }
  }

  async getBill(billId) {
    try {
      return await this.api.get(`/bills/${billId}`);
    } catch (error) {
      console.error('Get bill error:', error);
      throw error;
    }
  }
    async getBills(params = {}) {
    try {
      return await this.api.get('/bills', { params });
    } catch (error) {
      console.error('Get bills error:', error);
      throw error;
    }
  }

    async getBillHistory(params = {}) {
    try {
      return await this.getBills(params);
    } catch (error) {
      console.error('Get bill history error:', error);
      throw error;
    }
  }

  // async getBill(billId) {
  //   try {
  //     return await this.api.get(`/bills/${billId}`);
  //   } catch (error) {
  //     console.error('Get bill error:', error);
  //     throw error;
  //   }
  // }

  async getBill(billId) {
    try {
      return await this.api.get(`/bills/${billId}`);
    } catch (error) {
      console.error('Get bill error:', error);
      throw error;
    }
  }

  formatQuantityDisplay(quantity, unitsPerPack = 10, packType = 'Strip', unitType = 'Tablet') {
    const fullPacks = Math.floor(quantity / unitsPerPack);
    const looseUnits = quantity % unitsPerPack;
    
    let display = '';
    if (fullPacks > 0) {
      display += `${fullPacks} ${packType}${fullPacks > 1 ? 's' : ''}`;
    }
    if (looseUnits > 0) {
      if (display) display += ' + ';
      display += `${looseUnits} ${unitType}${looseUnits > 1 ? 's' : ''}`;
    }
    
    return display || `${quantity} ${unitType}${quantity > 1 ? 's' : ''}`;
  }

  // ✅ SIMPLE & CLEAN Bill - Optimized for custom paper size (2:3 ratio)
  generateBillHTML(billData) {
    const bill = billData.bill || billData;
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${bill.invoiceNumber}</title>
        <style>
          * { 
            margin: 0; 
            padding: 0; 
            box-sizing: border-box; 
          }
          
          body { 
            font-family: Arial, sans-serif;
            width: 110mm;
            padding: 10mm;
            font-size: 12px;
            line-height: 1.3;
            margin: 0 auto;
          }
          
          .header {
            text-align: center;
            margin-bottom: 8mm;
            padding-bottom: 5mm;
            border-bottom: 2px solid #000;
          }
          
          .header h1 {
            font-size: 20px;
            font-weight: bold;
            margin: 0;
          }
          
          .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8mm;
            font-size: 11px;
          }
          
          .label {
            font-weight: 600;
          }
          
          .customer-section {
            margin-bottom: 8mm;
            padding: 4mm;
            background: #f5f5f5;
            border: 1px solid #ddd;
          }
          
          .customer-section p {
            margin: 2mm 0;
            font-size: 11px;
          }
          
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8mm;
            font-size: 10px;
          }
          
          th {
            background: #f0f0f0;
            border: 1px solid #000;
            padding: 6px 4px;
            text-align: left;
            font-weight: bold;
          }
          
          td {
            border: 1px solid #ddd;
            padding: 6px 4px;
          }
          
          .text-right {
            text-align: right;
          }
          
          .text-center {
            text-align: center;
          }
          
          .totals {
            margin-left: auto;
            width: 300px;
            margin-bottom: 8mm;
          }
          
          .total-row {
            display: flex;
            justify-content: space-between;
            padding: 4px 0;
            font-size: 11px;
          }
          
          .total-row.discount {
            color: #059669;
          }
          
          .grand-total {
            border-top: 2px solid #000;
            margin-top: 8px;
            padding-top: 8px;
            font-size: 14px;
            font-weight: bold;
          }
          
          .footer {
            margin-top: 8mm;
            padding-top: 5mm;
            border-top: 1px solid #ddd;
            font-size: 10px;
            text-align: center;
          }
          
          .terms {
            font-size: 9px;
            margin: 5mm 0;
            padding: 4mm;
            background: #f9f9f9;
            border: 1px solid #ddd;
          }
          
          @media print {
            body { 
              margin: 0;
              padding: 8mm;
            }
            @page { 
              margin: 10mm;
              size: 110mm auto;
            }
          }
        </style>
      </head>
      <body>
        <!-- Simple Header -->
        <div class="header">
          <h1>Medicine Estimate Bill</h1>
        </div>

        <!-- Invoice Info -->
        <div class="info-row">
          <div>
            <strong>Invoice No:</strong> ${bill.invoiceNumber}<br>
            <strong>Date:</strong> ${new Date(bill.date).toLocaleDateString('en-IN')}
          </div>
          <div style="text-align: right;">
            <strong>Time:</strong> ${new Date(bill.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        <!-- Customer Details -->
        <div class="customer-section">
          <p><strong>Customer:</strong> ${bill.customerName}</p>
          ${bill.customerPhone ? `<p><strong>Phone:</strong> ${bill.customerPhone}</p>` : ''}
        </div>

        <!-- Items Table - CLIENT APPROVED STRUCTURE -->
        <table>
          <thead>
            <tr>
              <th style="width: 40px;">S.No.</th>
              <th>Brand Name</th>
              <th style="width: 100px;">Pack</th>
              <th style="width: 70px;" class="text-right">MRP</th>
              <th style="width: 80px;" class="text-center">Quantity</th>
              <th style="width: 60px;" class="text-center">Disc%</th>
              <th style="width: 80px;" class="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${bill.items.map((item, index) => {
              const packInfo = item.tablet?.packaging || {};
              const unitsPerPack = packInfo.unitsPerPack || 10;
              const packType = packInfo.packType || 'Strip';
              const unitType = packInfo.unitType || 'Tablet';
              
              const quantityDisplay = this.formatQuantityDisplay(
                item.quantity, 
                unitsPerPack, 
                packType, 
                unitType
              );
              
              const finalPrice = item.finalPrice || item.calculatedPrice;
              
              return `
              <tr>
                <td class="text-center">${index + 1}</td>
                <td>
                  <strong>${item.name || item.tablet?.name}</strong><br>
                  <span style="font-size: 9px; color: #666;">
                    ${item.brand || item.tablet?.brand} • ${item.strength || item.tablet?.strength}
                  </span>
                </td>
                <td>${item.strength || item.tablet?.strength || '-'}</td>
                <td class="text-right">₹${(item.priceAtTime || 0).toFixed(2)}</td>
                <td class="text-center">${quantityDisplay}</td>
                <td class="text-center">${(item.discountPercentage || 0).toFixed(1)}%</td>
                <td class="text-right"><strong>₹${finalPrice.toFixed(2)}</strong></td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>

        <!-- Totals Section - CLIENT APPROVED -->
        <div class="totals">
          <div class="total-row">
            <span>SUB TOTAL</span>
            <span>₹${bill.subtotal.toFixed(2)}</span>
          </div>
          ${bill.totalDiscount > 0 ? `
            <div class="total-row" style="color: #059669;">
              <span>Discount</span>
              <span>- ₹${bill.totalDiscount.toFixed(2)}</span>
            </div>
          ` : ''}
          <div class="total-row grand-total">
            <span>GRAND TOTAL</span>
            <span>₹${bill.total.toFixed(2)}</span>
          </div>
        </div>

        <!-- Terms - CLIENT APPROVED -->
        <div class="terms">
          <strong>Terms & Conditions:</strong><br>
          • Goods once sold will not be taken back or exchanged<br>
          • All disputes subject to local jurisdiction only
        </div>

        <!-- Footer - CLIENT APPROVED -->
        <div class="footer">
          <p><strong>Payment Method:</strong> ${bill.paymentMethod.toUpperCase()}</p>
          <p style="margin-top: 20px;">______________________</p>
          <p><strong>Authorised Signatory</strong></p>
        </div>
      </body>
      </html>
    `;
  }

  // Print bill directly
  // Print bill directly using iframe (avoids popup blockers)
  async printBillDirect(billId) {
    try {
      const response = await this.api.get(`/bills/${billId}`);
      const html = this.generateBillHTML(response);

      // Create a hidden iframe
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden'; // Use visibility hidden instead of display none for some browsers
      document.body.appendChild(iframe);

      // Write content to iframe
      const iframeDoc = iframe.contentWindow.document;
      iframeDoc.open();
      iframeDoc.write(html);
      iframeDoc.close();

      // Wait for content to load and then print
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (e) {
          console.error('Print execution failed:', e);
        } finally {
          // Remove iframe after sufficient time for print dialog to initialize
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 2000);
        }
      }, 500);

      return { success: true };
    } catch (error) {
      console.error('Print bill direct error:', error);
      throw error;
    }
  }

  // Download bill as HTML
  async downloadBillAsHTML(billId, filename) {
    try {
      const response = await this.api.get(`/bills/${billId}`);
      const html = this.generateBillHTML(response);

      const blob = new Blob([html], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `invoice-${response.bill.invoiceNumber}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      return { success: true };
    } catch (error) {
      console.error('Download bill as HTML error:', error);
      throw error;
    }
  }
}

export const billService = new BillService();