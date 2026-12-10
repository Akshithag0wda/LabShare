import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { requestPasswordReset } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to send password reset email.');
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
              <KeyRound size={24} />
            </div>
            <h1 style={{ fontSize: '1.6rem', marginBottom: '6px' }}>Forgot Password</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
              Enter your college email address and we will send you a password reset link.
            </p>
          </div>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          {sent ? (
            <div className="alert alert-success">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ fontWeight: 600, marginBottom: '4px' }}>Reset link sent!</p>
                <p>
                  If an account exists for <strong>{email}</strong>, check your inbox and follow the
                  link to set a new password.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="reset-email" className="form-label">
                  College Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  className="form-control"
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={submitting}
              >
                {submitting ? 'Sending Reset Link...' : 'Send Password Reset Link'}
              </button>
            </form>
          )}

          <div style={{ textAlign: 'center', marginTop: '22px' }}>
            <Link
              to="/login"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--royal)' }}
            >
              <ArrowLeft size={15} /> Back to Login
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
