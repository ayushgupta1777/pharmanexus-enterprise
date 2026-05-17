import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Home, ArrowLeft, Package } from 'lucide-react';
import '../Styling/pages/NotFound.css';

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="nf-wrapper">
      <div className="nf-card">

        {/* Logo */}
        <div className="nf-logo">
          <Package className="nf-logo-icon" />
          <h1 className="nf-logo-text">MD TAMRAKAR MEDICAL STORES</h1>
        </div>

        {/* 404 Error */}
        <div className="nf-error">
          <h1 className="nf-error-code">404</h1>
          <h2 className="nf-error-title">Page Not Found</h2>
          <p className="nf-error-desc">
            The page you're looking for doesn't exist or has been moved.
          </p>
        </div>

        {/* Actions */}
        <div className="nf-actions">
          <button className="nf-btn nf-btn-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} />
            <span>Go Back</span>
          </button>

          <div className="nf-role-links">
            <Link to="/worker/login" className="nf-btn nf-btn-worker">
              <Home size={16} />
              <span>Worker</span>
            </Link>
            <Link to="/owner/login" className="nf-btn nf-btn-owner">
              <Home size={16} />
              <span>Owner</span>
            </Link>
          </div>
        </div>

        {/* Help */}
        <div className="nf-help">
          <p>Need help? Check these common pages:</p>
          <div className="nf-help-links">
            <Link to="/worker/dashboard">Dashboard</Link>
            <Link to="/worker/cart">Cart</Link>
            <Link to="/worker/profile">Profile</Link>
          </div>
        </div>

      </div>
    </div>
  );
};

export default NotFound;
