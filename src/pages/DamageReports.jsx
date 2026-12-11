import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ExternalLink,
  Upload,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getEquipmentList } from '../services/equipmentService';
import { getMyBookings } from '../services/bookingService';
import {
  getMyDamageReports,
  submitDamageReport,
  uploadDamagePhoto,
} from '../services/damageService';
import { subscribeToTable } from '../lib/realtime';
import { formatDateTime, formatINR } from '../lib/constants';

export default function DamageReports() {
  const [searchParams] = useSearchParams();
  const initialBookingId = searchParams.get('bookingId') || '';
  const initialEquipmentId = searchParams.get('equipmentId') || '';

  const { user, profile, isSupabaseConfigured } = useAuth();
  const [equipmentList, setEquipmentList] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    booking_id: initialBookingId,
    equipment_id: initialEquipmentId,
    description: '',
    photo_url: '',
  });
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const [eqRes, bookingsData, reportsData] = await Promise.all([
        getEquipmentList({ sortBy: 'name_asc' }),
        getMyBookings(user.id),
        getMyDamageReports(user.id),
      ]);
      setEquipmentList(eqRes.data);
      setMyBookings(bookingsData);
      setReports(reportsData);
    } catch (err) {
      setError(err.message || 'Failed to load damage reports.');
    } finally {
      setLoading(false);
    }
  }, [user, isSupabaseConfigured]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;
    return subscribeToTable({
      channelName: `student-damage-${user.id}`,
      table: 'damage_reports',
      filter: `student_id=eq.${user.id}`,
      onChange: loadData,
    });
  }, [user, isSupabaseConfigured, loadData]);

  const handleBookingSelect = (bookingId) => {
    const matched = myBookings.find((b) => b.id === bookingId);
    setForm((prev) => ({
      ...prev,
      booking_id: bookingId,
      equipment_id: matched ? matched.equipment_id : prev.equipment_id,
    }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setError('');
    try {
      const url = await uploadDamagePhoto(file, user.id);
      setForm((prev) => ({ ...prev, photo_url: url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.equipment_id) {
      setError('Please select the damaged equipment.');
      return;
    }
    if (!form.description || form.description.trim().length < 5) {
      setError('Please provide a clear description of the damage (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await submitDamageReport({
        equipment_id: form.equipment_id,
        booking_id: form.booking_id || null,
        student_id: user.id,
        student_name: profile?.full_name || user.email,
        usn: profile?.usn || 'STUDENT',
        description: form.description,
        photo_url: form.photo_url,
      });
      setSuccess(
        'Damage report submitted for lab admin inspection. No charges apply unless approved after inspection.'
      );
      setForm({ booking_id: '', equipment_id: '', description: '', photo_url: '' });
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to submit damage report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Damage Reports"
      subtitle="Report damaged equipment and track admin inspection status"
      variant="student"
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{success}</span>
        </div>
      )}

      <div className="dashboard-grid-2" style={{ alignItems: 'start' }}>
        {/* Submit Report Form */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Wrench size={20} color="var(--royal)" />
            <h3 className="panel-title">Report Equipment Damage</h3>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '18px' }}>
            Report accidental damage immediately. A lab administrator will inspect the equipment
            before approving any repair charge.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Related Booking (Optional)</label>
              <select
                className="form-control"
                value={form.booking_id}
                onChange={(e) => handleBookingSelect(e.target.value)}
              >
                <option value="">-- Select from your bookings --</option>
                {myBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.equipment?.name} ({b.booking_date} • {b.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Equipment</label>
              <select
                className="form-control"
                value={form.equipment_id}
                onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
                required
              >
                <option value="">-- Select equipment --</option>
                {equipmentList.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.name} ({eq.equipment_code}) – {eq.department}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Damage Description</label>
              <textarea
                className="form-control"
                placeholder="Describe what happened and which component or accessory is damaged..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Damage Photo (Optional)</label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '8px' }}>
                <label className="btn btn-secondary btn-sm">
                  <Upload size={15} />
                  {uploading ? 'Uploading Photo...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    style={{ display: 'none' }}
                    disabled={uploading}
                  />
                </label>
                {form.photo_url && (
                  <span style={{ fontSize: '0.82rem', color: 'var(--success-text)', fontWeight: 600 }}>
                    Photo attached
                  </span>
                )}
              </div>
              <input
                type="url"
                className="form-control"
                placeholder="Or paste an image URL (https://...)"
                value={form.photo_url}
                onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || uploading}
            >
              {submitting ? 'Submitting Report...' : 'Submit Damage Report'}
            </button>
          </form>
        </div>

        {/* My Submitted Damage Reports */}
        <div className="card">
          <div className="panel-header">
            <h3 className="panel-title">My Damage Reports</h3>
            <Camera size={18} color="var(--text-muted)" />
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Loading your damage reports...</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <p>You have not submitted any damage reports.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-muted)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      marginBottom: '6px',
                    }}
                  >
                    <div>
                      <strong style={{ color: 'var(--navy)' }}>
                        {rep.equipment?.name || 'Equipment'}
                      </strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {rep.equipment?.equipment_code} • {formatDateTime(rep.created_at)}
                      </div>
                    </div>
                    <StatusBadge status={rep.status} />
                  </div>

                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    {rep.description}
                  </p>

                  {rep.photo_url && (
                    <a
                      href={rep.photo_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.82rem',
                        color: 'var(--royal)',
                        fontWeight: 600,
                        marginBottom: '8px',
                      }}
                    >
                      View Uploaded Photo <ExternalLink size={13} />
                    </a>
                  )}

                  {Number(rep.repair_charge) > 0 && (
                    <div
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        color: 'var(--danger-text)',
                        marginTop: '4px',
                      }}
                    >
                      Approved Repair Charge: {formatINR(rep.repair_charge)}
                    </div>
                  )}

                  {rep.admin_notes && (
                    <p style={{ fontSize: '0.82rem', color: 'var(--royal)', marginTop: '4px' }}>
                      <strong>Lab Note:</strong> {rep.admin_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
