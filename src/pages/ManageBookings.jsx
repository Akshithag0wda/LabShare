import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  PackageCheck,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { getDepartments } from '../services/equipmentService';
import {
  getAllBookings,
  syncOverdueAndReminders,
  updateBookingStatus,
} from '../services/bookingService';
import { calculateBookingOverdue, DEFAULT_FINE_PER_DAY, getFinePerDay } from '../services/fineService';
import { subscribeToTable } from '../lib/realtime';
import { BOOKING_STATUSES, DEPARTMENTS, formatDate, formatINR } from '../lib/constants';

export default function ManageBookings() {
  const { user, isSupabaseConfigured } = useAuth();
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [bookings, setBookings] = useState([]);
  const [finePerDay, setFinePerDay] = useState(DEFAULT_FINE_PER_DAY);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await syncOverdueAndReminders();
      const [data, rate] = await Promise.all([
        getAllBookings({
          search,
          status: statusFilter,
          department: deptFilter,
        }),
        getFinePerDay().catch(() => DEFAULT_FINE_PER_DAY),
      ]);
      setBookings(data);
      setFinePerDay(rate);
    } catch (err) {
      setError(err.message || 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured, search, statusFilter, deptFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return subscribeToTable({
      channelName: 'admin-manage-bookings',
      table: 'bookings',
      onChange: loadBookings,
    });
  }, [isSupabaseConfigured, loadBookings]);

  const requestStatusChange = (booking, nextStatus) => {
    if (nextStatus === 'Rejected') {
      const reason = window.prompt('Enter rejection reason (optional):', '');
      if (reason === null) return;
      executeStatusChange(booking, nextStatus, reason);
      return;
    }
    setPendingAction({ booking, nextStatus });
  };

  const executeStatusChange = async (booking, nextStatus, notes = '') => {
    setUpdatingId(booking.id);
    setError('');
    setSuccess('');
    try {
      await updateBookingStatus(booking.id, nextStatus, notes, user?.id);
      setSuccess(
        `Booking for ${booking.quantity || 1}x ${booking.equipment?.name || 'equipment'} updated to ${nextStatus}.`
      );
      setPendingAction(null);
      await loadBookings();
    } catch (err) {
      setError(err.message || `Failed to mark booking as ${nextStatus}.`);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <DashboardLayout
      title="Manage Bookings"
      subtitle="Approve requests, issue equipment, track overdue items, and log returns"
      variant="admin"
    >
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

      <div className="filter-bar">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px 200px', gap: '12px' }}>
          <div className="search-input-wrap">
            <Search size={18} className="search-input-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search by student name, USN, equipment name, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            className="form-control"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading booking requests...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <p>No booking records match the selected filters.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Equipment & Qty</th>
                <th>Borrow Window</th>
                <th>Purpose</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const busy = updatingId === b.id;
                return (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{b.student_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {b.usn} • {b.department}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--navy)' }}>
                        {b.quantity || 1}x {b.equipment?.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {b.equipment?.equipment_code}
                      </div>
                    </td>
                    <td>
                      <div>{formatDate(b.booking_date)}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Due: {formatDate(b.expected_return_date)}
                      </div>
                      {b.actual_return_date && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--success-text)' }}>
                          Returned: {formatDate(b.actual_return_date)}
                        </div>
                      )}
                      {(() => {
                        const { overdueDays, fineAmount } = calculateBookingOverdue(b, finePerDay);
                        if (overdueDays <= 0 && fineAmount <= 0) return null;
                        return (
                          <div style={{ fontSize: '0.78rem', color: 'var(--danger-text)', fontWeight: 700, marginTop: '2px' }}>
                            {overdueDays}d overdue • Fine: {formatINR(fineAmount)}
                          </div>
                        );
                      })()}
                    </td>
                    <td style={{ maxWidth: '220px' }}>{b.purpose}</td>
                    <td>
                      <StatusBadge status={b.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {b.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={busy}
                              onClick={() => requestStatusChange(b, 'Approved')}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => requestStatusChange(b, 'Rejected')}
                            >
                              <X size={14} /> Reject
                            </button>
                          </>
                        )}

                        {b.status === 'Approved' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => requestStatusChange(b, 'Borrowed')}
                          >
                            <PackageCheck size={14} /> Mark Borrowed
                          </button>
                        )}

                        {['Borrowed', 'Overdue'].includes(b.status) && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={busy}
                              onClick={() => requestStatusChange(b, 'Returned')}
                            >
                              <RotateCcw size={14} /> Mark Returned
                            </button>
                            {b.status === 'Borrowed' && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busy}
                                onClick={() => requestStatusChange(b, 'Overdue')}
                              >
                                <AlertTriangle size={14} /> Flag Overdue
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pendingAction)}
        title={`Confirm ${pendingAction?.nextStatus || 'Status Update'}`}
        message={`Update booking for ${pendingAction?.booking?.student_name} (${pendingAction?.booking?.quantity || 1}x ${pendingAction?.booking?.equipment?.name}) to "${pendingAction?.nextStatus}"?`}
        confirmLabel={`Confirm ${pendingAction?.nextStatus || ''}`}
        variant={pendingAction?.nextStatus === 'Overdue' ? 'danger' : 'primary'}
        loading={Boolean(updatingId)}
        onConfirm={() =>
          executeStatusChange(pendingAction.booking, pendingAction.nextStatus)
        }
        onCancel={() => setPendingAction(null)}
      />
    </DashboardLayout>
  );
}
