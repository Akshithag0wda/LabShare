import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from './Navbar';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading, profile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container" style={{ padding: '80px 24px' }}>
        <div className="loading-state">
          <div className="spinner" />
          <p>Verifying session and permissions...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <>
        <Navbar />
        <div className="container" style={{ padding: '72px 24px', maxWidth: '640px' }}>
          <div className="card" style={{ textAlign: 'center', padding: '40px 28px' }}>
            <div
              className="empty-state-icon"
              style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)' }}
            >
              <ShieldAlert size={28} />
            </div>
            <h2 style={{ marginBottom: '10px' }}>Administrator Access Required</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '22px' }}>
              Your account ({profile?.email || 'Student'}) does not have administrator privileges.
              Only authorized lab administrators can access this console.
            </p>
            <a href="/dashboard" className="btn btn-primary">
              Return to Student Dashboard
            </a>
          </div>
        </div>
      </>
    );
  }

  return children;
}
