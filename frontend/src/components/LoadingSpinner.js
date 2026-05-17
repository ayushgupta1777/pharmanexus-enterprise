// src/components/LoadingSpinner.js
import React from 'react';
import premiumLogo from '../utils/logo.png';

const LoadingSpinner = ({ 
  size = 'large', 
  text = 'Loading...', 
  showLogo = true,
  className = ''
}) => {
  const sizeClasses = {
    small: 'h-4 w-4',
    medium: 'h-8 w-8', 
    large: 'h-12 w-12'
  };

  const textSizes = {
    small: 'text-sm',
    medium: 'text-base',
    large: 'text-lg'
  };

  return (
    <>
      <div className={`min-h-screen bg-gray-50 flex flex-col items-center justify-center ${className}`}>
        <div className="text-center">

          {/* Logo */}
          {showLogo && (
            <div className="ls-logo-wrapper">
              <div className="ls-logo-row">
                <div className="app-logo">
                  <img src={premiumLogo} alt="PharmaCare Logo" />
                </div>
                <h1 className="ls-title">MD TAMRAKAR</h1>
              </div>
              <p className="ls-subtitle">MEDICAL STORES</p>
            </div>
          )}

          {/* Spinner */}
          <div className="mb-4">
            <div
              className={`animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto ${sizeClasses[size]}`}
            />
          </div>

          {/* Loading Text */}
          {text && (
            <p className={`text-gray-600 ${textSizes[size]}`}>{text}</p>
          )}

          {/* Dots */}
          <div className="ls-dots">
            <span />
            <span />
            <span />
          </div>

        </div>
      </div>

      {/* 🔥 CSS INSIDE SAME FILE */}
      <style>
        {`
          .ls-logo-wrapper {
            margin-bottom: 32px;
          }

          .ls-logo-row {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            margin-bottom: 4px;
          }

          .app-logo {
            width: 56px;
            height: 56px;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .app-logo img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            transform: scale(1.15);
          }

          .ls-title {
            font-size: 28px;
            font-weight: 700;
            color: #111827;
          }

          .ls-subtitle {
            font-size: 14px;
            color: #6b7280;
            letter-spacing: 1px;
          }

          .ls-dots {
            display: flex;
            justify-content: center;
            gap: 6px;
            margin-top: 16px;
          }

          .ls-dots span {
            width: 8px;
            height: 8px;
            background: #2563eb;
            border-radius: 50%;
            animation: ls-bounce 1.4s infinite ease-in-out both;
          }

          .ls-dots span:nth-child(1) {
            animation-delay: -0.32s;
          }

          .ls-dots span:nth-child(2) {
            animation-delay: -0.16s;
          }

          @keyframes ls-bounce {
            0%, 80%, 100% {
              transform: scale(0);
            }
            40% {
              transform: scale(1);
            }
          }

          /* Responsive */
          @media (max-width: 640px) {
            .ls-title {
              font-size: 22px;
            }

            .app-logo {
              width: 48px;
              height: 48px;
            }
          }
        `}
      </style>
    </>
  );
};

export default LoadingSpinner;
