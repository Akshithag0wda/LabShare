import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Save, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getDepartments } from '../services/equipmentService';
import { DEPARTMENTS, formatDate } from '../lib/constants';

export default function Profile() {
  const { profile, updateProfile } = useAuth();
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [form, setForm] = useState({
    full_name: '',
    department: DEPARTMENTS[0],
    phone: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        department: profile.department || DEPARTMENTS[0],
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.full_name.trim()) {
      setError('Full Name cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile(form);
      setSuccess('Your profile has been updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Manage your student identity and department details"
      variant={profile?.role === 'admin' ? 'admin' : 'student'}
    >
      <div className="details-grid" style={{ alignItems: 'start' }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div
            className="team-avatar"
            style={{ width: '84px', height: '84px', fontSize: '1.6rem', marginBottom: '14px' }}
          >
            {(profile?.full_name || 'LS')
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '4px' }}>
            {profile?.full_name || 'Student'}
          </h2>
          <p style={{ color: 'var(--royal)', fontWeight: 700, fontSize: '0.92rem' }}>
            {profile?.usn || '—'}
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
            {profile?.email}
          </p>
          <div
            style={{
              marginTop: '18px',
              paddingTop: '16px',
              borderTop: '1px solid var(--border)',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '10px',
              textAlign: 'left',
            }}
          >
            <div className="spec-item">
              <div className="spec-key">Account Role</div>
              <div className="spec-val" style={{ textTransform: 'capitalize' }}>
                {profile?.role || 'student'}
              </div>
            </div>
            <div className="spec-item">
              <div className="spec-key">Member Since</div>
              <div className="spec-val">{formatDate(profile?.created_at)}</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
            <User size={20} color="var(--royal)" />
            <h3 style={{ fontSize: '1.2rem' }}>Edit Profile Details</h3>
          </div>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="alert alert-success">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-control"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Student ID (USN)</label>
                <input
                  type="text"
                  className="form-control"
                  value={profile?.usn || ''}
                  disabled
                />
                <span className="form-hint">USN is locked to your academic record.</span>
              </div>

              <div className="form-group">
                <label className="form-label">College Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={profile?.email || ''}
                  disabled
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="form-control"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number (Optional)</label>
                <input
                  type="tel"
                  className="form-control"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={16} />
                {saving ? 'Saving Changes...' : 'Save Profile'}
              </button>
              <Link to="/reset-password" className="btn btn-secondary">
                <KeyRound size={16} /> Change Password
              </Link>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
