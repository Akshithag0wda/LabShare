import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CalendarCheck, CheckCircle2, MapPin } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getDepartments, getEquipmentById } from '../services/equipmentService';
import { createBooking } from '../services/bookingService';
import { subscribeToTable } from '../lib/realtime';
import { DEPARTMENTS, getTodayISO } from '../lib/constants';

export default function BookingPage() {
  const { equipmentId } = useParams();
  const navigate = useNavigate();
  const { user, profile, isSupabaseConfigured } = useAuth();

  const [equipment, setEquipment] = useState(null);
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const today = getTodayISO();
  const [form, setForm] = useState({
    studentName: '',
    usn: '',
    department: DEPARTMENTS[0],
    quantity: 1,
    bookingDate: today,
    expectedReturnDate: today,
    purpose: '',
  });

  useEffect(() => {
    if (profile) {
      setForm((prev) => ({
        ...prev,
        studentName: profile.full_name || '',
        usn: profile.usn || '',
        department: profile.department || DEPARTMENTS[0],
      }));
    }
  }, [profile]);

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function loadEq() {
      setLoading(true);
      setError('');
      try {
        const res = await getEquipmentById(equipmentId);
        if (active) setEquipment(res.data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load selected equipment.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadEq();

    const unsubscribe = subscribeToTable({
      channelName: `booking-eq-${equipmentId}`,
      table: 'equipment',
      filter: `id=eq.${equipmentId}`,
      onChange: () => {
        loadEq();
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [equipmentId]);

  const isAvailable =
    equipment && equipment.status === 'available' && equipment.available_quantity > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isSupabaseConfigured) {
      setError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and execute supabase/schema.sql before submitting bookings.'
      );
      return;
    }

    if (!isAvailable) {
      setError('This equipment is currently unavailable and cannot be booked.');
      return;
    }

    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      setError('Requested quantity must be at least 1.');
      return;
    }
    if (qty > equipment.available_quantity) {
      setError(
        `Requested quantity (${qty}) exceeds currently available units (${equipment.available_quantity}).`
      );
      return;
    }

    if (form.bookingDate < today) {
      setError('Booking date cannot be in the past.');
      return;
    }
    if (form.expectedReturnDate < form.bookingDate) {
      setError('Expected return date must be on or after the booking date.');
      return;
    }
    if (!form.purpose.trim() || form.purpose.trim().length < 5) {
      setError('Please enter the purpose of borrowing (minimum 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBooking({
        equipment_id: equipment.id,
        student_id: user.id,
        student_name: form.studentName,
        usn: form.usn,
        department: form.department,
        quantity: qty,
        booking_date: form.bookingDate,
        expected_return_date: form.expectedReturnDate,
        purpose: form.purpose,
      });
      setConfirmedBooking(booking);
    } catch (err) {
      setError(err.message || 'Booking submission failed. Please review your dates and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Book Equipment"
      subtitle="Submit a laboratory equipment borrowing request"
      variant="student"
    >
      <div style={{ marginBottom: '18px' }}>
        <Link to={`/equipment/${equipmentId}`} className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} /> Back to Equipment Details
        </Link>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading booking form...</p>
        </div>
      ) : confirmedBooking ? (
        <div className="card fade-in" style={{ maxWidth: '680px', margin: '0 auto', textAlign: 'center', padding: '40px 28px' }}>
          <div
            className="empty-state-icon"
            style={{ background: 'var(--success-bg)', color: 'var(--success-text)' }}
          >
            <CheckCircle2 size={30} />
          </div>
          <h2 style={{ marginBottom: '10px' }}>Booking Request Submitted!</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '22px' }}>
            Your reservation for <strong>{confirmedBooking.quantity}x {equipment?.name}</strong> from{' '}
            <strong>{confirmedBooking.booking_date}</strong> to{' '}
            <strong>{confirmedBooking.expected_return_date}</strong> is now{' '}
            <StatusBadge status={confirmedBooking.status} />. You will receive an in-app
            notification once the lab administrator reviews your request.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/my-bookings')}
            >
              View My Bookings
            </button>
            <Link to="/equipment" className="btn btn-secondary">
              Browse More Equipment
            </Link>
          </div>
        </div>
      ) : (
        <div className="details-grid">
          {equipment && (
            <div className="card">
              <img
                src={equipment.image_url || '/images/components-kit.svg'}
                alt={equipment.name}
                style={{
                  width: '100%',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '16px',
                  background: '#F1F5F9',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span className="equipment-dept-pill">{equipment.department}</span>
                <StatusBadge status={isAvailable ? 'available' : 'unavailable'} />
              </div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '6px' }}>{equipment.name}</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                ID: {equipment.equipment_code} • {equipment.available_quantity}/{equipment.total_quantity} available
              </p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="var(--royal)" /> {equipment.location}
              </p>
            </div>
          )}

          <div className="card">
            <h2 style={{ fontSize: '1.35rem', marginBottom: '6px' }}>Equipment Booking Form</h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              All fields are validated against live availability, unit quantity, and overlapping bookings.
            </p>

            {!isAvailable && equipment && (
              <div className="alert alert-error">
                <AlertCircle size={18} />
                <span>
                  This equipment is currently unavailable ({equipment.status}). Booking is disabled.
                </span>
              </div>
            )}

            {error && (
              <div className="alert alert-error">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Student Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.studentName}
                    onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Student ID (USN)</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.usn}
                    onChange={(e) => setForm({ ...form, usn: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Equipment Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={equipment?.name || ''}
                    disabled
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select
                    className="form-control"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    required
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Requested Quantity</label>
                  <input
                    type="number"
                    className="form-control"
                    min={1}
                    max={equipment?.available_quantity || 1}
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    required
                  />
                  <span className="form-hint">
                    Max available: {equipment?.available_quantity ?? 0} unit(s)
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">Booking Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={today}
                    value={form.bookingDate}
                    onChange={(e) => setForm({ ...form, bookingDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Expected Return Date</label>
                <input
                  type="date"
                  className="form-control"
                  min={form.bookingDate || today}
                  value={form.expectedReturnDate}
                  onChange={(e) => setForm({ ...form, expectedReturnDate: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Purpose of Borrowing</label>
                <textarea
                  className="form-control"
                  placeholder="Describe your experiment, mini-project, or academic coursework purpose..."
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
                disabled={submitting || !isAvailable}
              >
                <CalendarCheck size={18} />
                {submitting ? 'Submitting Booking...' : 'Submit Booking Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
