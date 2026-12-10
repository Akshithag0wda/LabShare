import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { getDepartments } from '../services/equipmentService';
import { DEPARTMENTS } from '../lib/constants';

export default function Register() {
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [form, setForm] = useState({
    fullName: '',
    usn: '',
    email: '',
    department: DEPARTMENTS[0],
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { registerStudent } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      return 'Please enter your full name.';
    }
    if (!/^[A-Za-z0-9]{5,20}$/.test(form.usn.trim())) {
      return 'Please enter a valid USN (5–20 letters or numbers).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!form.department) {
      return 'Please select your department.';
    }
    if (form.password.length < 6) {
      return 'Password must be at least 6 characters.';
    }
    if (form.password !== form.confirmPassword) {
      return 'Passwords do not match.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const data = await registerStudent(form);
      if (data.session) {
        navigate('/dashboard', { replace: true });
      } else {
        setSuccessMsg('Account created successfully. You can now sign in on the Login page.');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth-page">
        <div className="auth-card auth-card-wide">
          <div className="auth-header">
            <div className="auth-icon">
              <UserPlus size={22} />
            </div>
            <h1 style={{ fontSize: '1.6rem', marginBottom: '6px' }}>Student Registration</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
              Register with your college email and password to start borrowing lab equipment.
            </p>
          </div>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="alert alert-success">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p>{successMsg}</p>
                <Link to="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  Go to Login
                </Link>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="fullName" className="form-label">
                  Full Name
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  className="form-control"
                  placeholder="Enter your full name"
                  value={form.fullName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="usn" className="form-label">
                  Student ID / USN
                </label>
                <input
                  id="usn"
                  name="usn"
                  type="text"
                  className="form-control"
                  placeholder="Enter your USN"
                  value={form.usn}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="email" className="form-label">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="form-control"
                  placeholder="student@college.edu"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="department" className="form-label">
                  Department
                </label>
                <select
                  id="department"
                  name="department"
                  className="form-control"
                  value={form.department}
                  onChange={handleChange}
                  required
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="password" className="form-label">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className="form-control"
                  placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword" className="form-label">
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  className="form-control"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '6px' }}
              disabled={submitting}
            >
              {submitting ? 'Creating Account...' : 'Register'}
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              marginTop: '20px',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
            }}
          >
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--royal)', fontWeight: 600 }}>
              Login here
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
