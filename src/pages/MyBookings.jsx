import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarCheck, CheckCircle2, Search } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import BookingCard from '../components/BookingCard';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { cancelBooking, getMyBookings, syncOverdueAndReminders } from '../services/bookingService';
import { DEFAULT_FINE_PER_DAY, getFinePerDay } from '../services/fineService';
import { subscribeToTable } from '../lib/realtime';
import { BOOKING_STATUSES } from '../lib/constants';

export default function MyBookings() {
  const { user, isSupabaseConfigured } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [finePerDay, setFinePerDay] = useState(DEFAULT_FINE_PER_DAY);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmBooking, setConfirmBooking] = useState(null);

  const loadBookings = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await syncOverdueAndReminders();
      const [data, rate] = await Promise.all([
        getMyBookings(user.id, { search, status: statusFilter }),
        getFinePerDay().catch(() => DEFAULT_FINE_PER_DAY),
      ]);
      setBookings(data);
      setFinePerDay(rate);
    } catch (err) {
      setError(err.message || 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [user, isSupabaseConfigured, search, statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;
    return subscribeToTable({
      channelName: `my-bookings-${user.id}`,
      table: 'bookings',
      filter: `student_id=eq.${user.id}`,
      onChange: () => {
        loadBookings();
      },
    });
  }, [user, isSupabaseConfigured, loadBookings]);

  const handleRequestCancel = (bookingId) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (target) setConfirmBooking(target);
  };

  const handleConfirmCancel = async () => {
    if (!confirmBooking) return;
    setError('');
    setSuccessMsg('');
    setCancellingId(confirmBooking.id);
    try {
      await cancelBooking(confirmBooking.id);
      setSuccessMsg('Pending booking request cancelled successfully.');
      setConfirmBooking(null);
      await loadBookings();
    } catch (err) {
      setError(err.message || 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <DashboardLayout
      title="My Bookings"
      subtitle="Track active equipment reservations, return dates, and booking history"
      variant="student"
      actions={
        <Link to="/equipment" className="btn btn-primary btn-sm">
          New Booking
        </Link>
      }
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="filter-bar">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '12px' }}>
          <div className="search-input-wrap">
            <Search size={18} className="search-input-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search by equipment name, ID, department, or purpose..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter bookings by status"
          >
            <option value="all">All Statuses</option>
            {BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading your booking history...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <CalendarCheck size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No Bookings Found</h3>
          <p style={{ marginBottom: '16px' }}>
            {search || statusFilter !== 'all'
              ? 'No bookings match your current search or status filter.'
              : 'You have not submitted any equipment booking requests yet.'}
          </p>
          <Link to="/equipment" className="btn btn-primary btn-sm">
            Browse Equipment Catalogue
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              finePerDay={finePerDay}
              onCancel={handleRequestCancel}
              cancellingId={cancellingId}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmBooking)}
        title="Cancel Booking Request"
        message={`Are you sure you want to cancel your pending request for ${confirmBooking?.quantity || 1}x ${confirmBooking?.equipment?.name || 'this equipment'}?`}
        confirmLabel="Yes, Cancel Request"
        loading={Boolean(cancellingId)}
        onConfirm={handleConfirmCancel}
        onCancel={() => setConfirmBooking(null)}
      />
    </DashboardLayout>
  );
}
