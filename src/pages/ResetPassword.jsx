import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LockKeyhole } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { updatePassword, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(
        err.message ||
          'Unable to reset password. Ensure you opened this page from a valid Supabase recovery email link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth-page">
        <div className="auth-card fade-in">
          <div className="auth-header">
            <div className="auth-icon">
              <LockKeyhole size={24} />
            </div>
            <h1 style={{ fontSize: '1.6rem', marginBottom: '6px' }}>Reset Password</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
              Enter a new secure password for your LabShare account.
            </p>
          </div>

          {!loading && !isAuthenticated && !success && (
            <div className="alert alert-warning">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                No active recovery session detected. Please open this page from the password reset
                link sent to your email, or{' '}
                <Link to="/forgot-password" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  request a new reset link
                </Link>
                .
              </span>
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="alert alert-success">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ fontWeight: 600 }}>Password updated successfully!</p>
                <p>Redirecting you to the login page...</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="new-password" className="form-label">
                  New Password
                </label>
                <input
                  id="new-password"
                  type="password"
                  className="form-control"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirm-new-password" className="form-label">
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  className="form-control"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={submitting || !isAuthenticated}
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
