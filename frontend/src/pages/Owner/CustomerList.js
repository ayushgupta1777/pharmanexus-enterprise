// src/pages/Admin/CustomerList.js (Premium Styled Version)
import React, { useState, useEffect } from 'react';
import { Download, Search, Phone, User, ShoppingBag, DollarSign, Calendar } from 'lucide-react';
import * as XLSX from 'xlsx';
import '../../Styling/pages/Owner/CustomerList.css';

const CustomerList = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [page, setPage] = useState(1);
  const limit = 20;

  useEffect(() => {
    fetchCustomers();
  }, []);

  useEffect(() => {
    filterCustomers();
  }, [searchQuery, customers]);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/customers?limit=1000`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );

      const data = await response.json();
      setCustomers(data.customers || []);
    } catch (error) {
      console.error('Failed to fetch customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterCustomers = () => {
    let filtered = customers;

    if (searchQuery) {
      filtered = customers.filter(customer =>
        customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        customer.phone.includes(searchQuery)
      );
    }

    setFilteredCustomers(filtered);
    setPage(1);
  };

  const downloadExcel = () => {
    const data = filteredCustomers.map((customer, index) => ({
      'S.No': index + 1,
      'Name': customer.name,
      'Phone': customer.phone,
      'Total Purchases': customer.totalPurchases,
      'Total Spent': `₹${customer.totalSpent.toFixed(2)}`,
      'First Purchase': new Date(customer.firstPurchaseDate).toLocaleDateString(),
      'Last Purchase': new Date(customer.lastPurchaseDate).toLocaleDateString()
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Customers');
    XLSX.writeFile(workbook, `customers-${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const paginatedCustomers = filteredCustomers.slice(
    (page - 1) * limit,
    page * limit
  );

  const totalPages = Math.ceil(filteredCustomers.length / limit);

  if (loading) {
    return (
      <div className="customer-premium-loading">
        <div className="customer-premium-spinner"></div>
        <p className="customer-premium-loading-text">Loading customers...</p>
      </div>
    );
  }

  return (
    <div className="customer-premium-container">
      {/* Header */}
      <div className="customer-premium-header">
        <div className="customer-premium-header-content">
          <div className="customer-premium-header-text">
            <h1 className="customer-premium-title">Customer List</h1>
            <p className="customer-premium-subtitle">
              View and manage all customers who have made purchases
            </p>
          </div>
          
          <button
            onClick={downloadExcel}
            className="customer-premium-download-btn"
            disabled={filteredCustomers.length === 0}
          >
            <Download className="customer-premium-icon-sm" />
            <span>Download Excel</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="customer-premium-search-wrapper">
        <div className="customer-premium-search-container">
          <div className="customer-premium-search-icon">
            <Search className="customer-premium-icon" />
          </div>
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="customer-premium-search-input"
          />
          {searchQuery && (
            <span className="customer-premium-search-count">
              {filteredCustomers.length} result{filteredCustomers.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="customer-premium-stats">
        <div className="customer-premium-stat-card customer-premium-stat-card-blue">
          <div className="customer-premium-stat-icon">
            <User className="customer-premium-icon" />
          </div>
          <div className="customer-premium-stat-content">
            <p className="customer-premium-stat-label">Total Customers</p>
            <p className="customer-premium-stat-value">{customers.length}</p>
          </div>
        </div>
        
        <div className="customer-premium-stat-card customer-premium-stat-card-purple">
          <div className="customer-premium-stat-icon">
            <ShoppingBag className="customer-premium-icon" />
          </div>
          <div className="customer-premium-stat-content">
            <p className="customer-premium-stat-label">Total Purchases</p>
            <p className="customer-premium-stat-value">
              {customers.reduce((sum, c) => sum + c.totalPurchases, 0)}
            </p>
          </div>
        </div>

        <div className="customer-premium-stat-card customer-premium-stat-card-green">
          <div className="customer-premium-stat-icon">
            <DollarSign className="customer-premium-icon" />
          </div>
          <div className="customer-premium-stat-content">
            <p className="customer-premium-stat-label">Total Revenue</p>
            <p className="customer-premium-stat-value">
              ₹{customers.reduce((sum, c) => sum + c.totalSpent, 0).toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="customer-premium-table-section">
        {filteredCustomers.length === 0 ? (
          <div className="customer-premium-empty">
            <div className="customer-premium-empty-icon">
              <User className="customer-premium-icon-lg" />
            </div>
            <p className="customer-premium-empty-text">No customers found</p>
            <p className="customer-premium-empty-subtext">
              {searchQuery ? 'Try adjusting your search criteria' : 'Customers will appear here once purchases are made'}
            </p>
          </div>
        ) : (
          <>
            <div className="customer-premium-table-wrapper">
              <table className="customer-premium-table">
                <thead className="customer-premium-table-head">
                  <tr>
                    <th>S.No</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Purchases</th>
                    <th>Total Spent</th>
                    <th>First Purchase</th>
                    <th>Last Purchase</th>
                  </tr>
                </thead>
                <tbody className="customer-premium-table-body">
                  {paginatedCustomers.map((customer, index) => (
                    <tr key={customer._id} className="customer-premium-table-row">
                      <td className="customer-premium-table-cell">
                        <span className="customer-premium-serial">
                          {(page - 1) * limit + index + 1}
                        </span>
                      </td>
                      <td className="customer-premium-table-cell">
                        <div className="customer-premium-name">
                          <div className="customer-premium-name-icon">
                            <User className="customer-premium-icon-sm" />
                          </div>
                          <span className="customer-premium-name-text">{customer.name}</span>
                        </div>
                      </td>
                      <td className="customer-premium-table-cell">
                        <div className="customer-premium-phone">
                          <Phone className="customer-premium-icon-sm" />
                          <span>{customer.phone}</span>
                        </div>
                      </td>
                      <td className="customer-premium-table-cell">
                        <span className="customer-premium-purchases-badge">
                          {customer.totalPurchases}
                        </span>
                      </td>
                      <td className="customer-premium-table-cell">
                        <span className="customer-premium-amount">
                          ₹{customer.totalSpent.toFixed(2)}
                        </span>
                      </td>
                      <td className="customer-premium-table-cell">
                        <div className="customer-premium-date">
                          <Calendar className="customer-premium-icon-sm" />
                          <span>{new Date(customer.firstPurchaseDate).toLocaleDateString()}</span>
                        </div>
                      </td>
                      <td className="customer-premium-table-cell">
                        <div className="customer-premium-date">
                          <Calendar className="customer-premium-icon-sm" />
                          <span>{new Date(customer.lastPurchaseDate).toLocaleDateString()}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="customer-premium-pagination">
                <button
                  onClick={() => setPage(prev => Math.max(1, prev - 1))}
                  disabled={page === 1}
                  className="customer-premium-pagination-btn"
                >
                  Previous
                </button>
                <div className="customer-premium-pagination-info">
                  <span className="customer-premium-pagination-current">Page {page}</span>
                  <span className="customer-premium-pagination-divider">of</span>
                  <span className="customer-premium-pagination-total">{totalPages}</span>
                </div>
                <button
                  onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={page >= totalPages}
                  className="customer-premium-pagination-btn"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CustomerList;