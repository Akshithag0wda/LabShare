import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, LogIn } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, isAuthenticated, profile, loading, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated && profile) {
      if (profile.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [loading, isAuthenticated, profile, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your college email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { profile } = await login({ email, password });
      const redirectTo = location.state?.from;
      if (profile?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (redirectTo && !redirectTo.startsWith('/admin')) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-icon">
              <LogIn size={22} />
            </div>
            <h1 style={{ fontSize: '1.6rem', marginBottom: '6px' }}>Login to LabShare</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
              Sign in with your email and password.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="alert alert-warning">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Supabase Not Configured:</strong> Add <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code> and run{' '}
                <code>supabase/schema.sql</code> to enable live authentication.
              </div>
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                placeholder="you@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="login-password" className="form-label">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  style={{ fontSize: '0.82rem', color: 'var(--royal)', fontWeight: 600 }}
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                className="form-control"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '6px' }}
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In to LabShare'}
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              marginTop: '22px',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
            }}
          >
            New student on LabShare?{' '}
            <Link to="/register" style={{ color: 'var(--royal)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
