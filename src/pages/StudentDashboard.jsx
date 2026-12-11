import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  IndianRupee,
  User,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getEquipmentList } from '../services/equipmentService';
import { getMyBookings, syncOverdueAndReminders } from '../services/bookingService';
import { getMyNotifications } from '../services/notificationService';
import { calculateBookingOverdue, DEFAULT_FINE_PER_DAY, getFinePerDay } from '../services/fineService';
import { getMyPayments } from '../services/paymentService';
import { subscribeToTable } from '../lib/realtime';
import { formatDate, formatINR } from '../lib/constants';

export default function StudentDashboard() {
  const { user, profile, isSupabaseConfigured } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [payments, setPayments] = useState([]);
  const [finePerDay, setFinePerDay] = useState(DEFAULT_FINE_PER_DAY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const eqRes = await getEquipmentList({ sortBy: 'newest' });
      setEquipment(eqRes.data);

      if (isSupabaseConfigured && user) {
        await syncOverdueAndReminders();
        const [myBookings, myNotifs, rate, myPayments] = await Promise.all([
          getMyBookings(user.id),
          getMyNotifications(user.id),
          getFinePerDay().catch(() => DEFAULT_FINE_PER_DAY),
          getMyPayments(user.id).catch(() => []),
        ]);
        setBookings(myBookings);
        setNotifications(myNotifs);
        setFinePerDay(rate);
        setPayments(myPayments);
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user, isSupabaseConfigured]);

  useEffect(() => {
    setLoading(true);
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;
    const unsubEq = subscribeToTable({
      channelName: `stu-dash-eq-${user.id}`,
      table: 'equipment',
      onChange: loadDashboard,
    });
    const unsubBookings = subscribeToTable({
      channelName: `stu-dash-bk-${user.id}`,
      table: 'bookings',
      filter: `student_id=eq.${user.id}`,
      onChange: loadDashboard,
    });
    const unsubNotif = subscribeToTable({
      channelName: `stu-dash-nt-${user.id}`,
      table: 'notifications',
      filter: `user_id=eq.${user.id}`,
      onChange: loadDashboard,
    });
    const unsubPay = subscribeToTable({
      channelName: `stu-dash-pay-${user.id}`,
      table: 'payments',
      filter: `student_id=eq.${user.id}`,
      onChange: loadDashboard,
    });
    return () => {
      unsubEq();
      unsubBookings();
      unsubNotif();
      unsubPay();
    };
  }, [user, isSupabaseConfigured, loadDashboard]);

  const availableEquipmentCount = equipment.filter(
    (e) => e.status === 'available' && e.available_quantity > 0
  ).length;
  const activeBookingsCount = bookings.filter((b) =>
    ['Pending', 'Approved', 'Borrowed', 'Overdue'].includes(b.status)
  ).length;
  const pendingRequestsCount = bookings.filter((b) => b.status === 'Pending').length;
  const approvedBookingsCount = bookings.filter((b) =>
    ['Approved', 'Borrowed'].includes(b.status)
  ).length;
  const returnedEquipmentCount = bookings.filter((b) => b.status === 'Returned').length;

  const upcomingReturns = bookings.filter((b) =>
    ['Borrowed', 'Approved', 'Overdue'].includes(b.status)
  );

  // Live overdue total + pending payments due
  const pendingDuesFromPayments = payments
    .filter((p) => p.status === 'Pending')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const liveAccruedFine = upcomingReturns.reduce(
    (sum, b) => sum + calculateBookingOverdue(b, finePerDay).fineAmount,
    0
  );
  const totalDueDisplay = Math.max(pendingDuesFromPayments, liveAccruedFine);

  return (
    <DashboardLayout
      title="Student Dashboard"
      subtitle="Overview of your lab bookings, returns, fines, and campus equipment"
      variant="student"
      actions={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/damage-reports" className="btn btn-secondary btn-sm">
            <Wrench size={15} /> Report Damage
          </Link>
          <Link to="/payments" className="btn btn-secondary btn-sm">
            <IndianRupee size={15} /> Payments
          </Link>
          <Link to="/profile" className="btn btn-secondary btn-sm">
            <User size={15} /> Profile
          </Link>
          <Link to="/equipment" className="btn btn-primary btn-sm">
            Browse Equipment
          </Link>
        </div>
      }
    >
      <div className="welcome-banner">
        <div>
          <p style={{ fontSize: '0.84rem', color: '#BAE6FD', fontWeight: 600, marginBottom: '4px' }}>
            {profile?.department || 'Student'} • USN: {profile?.usn || '—'}
          </p>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
            Welcome back, {profile?.full_name || 'Student'}!
          </h1>
          <p style={{ color: '#E2E8F0', fontSize: '0.94rem' }}>
            Track your equipment reservations, return deadlines, and any pending fines ({formatINR(finePerDay)}/day overdue rate).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/equipment" className="btn btn-cyan">
            Browse Equipment <ArrowRight size={16} />
          </Link>
          <Link to="/payments" className="btn btn-secondary">
            Fines & Payments
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Available Equipment</div>
            <div className="kpi-value">{availableEquipmentCount}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#EFF6FF', color: '#2563EB' }}>
            <Cpu size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">My Active Bookings</div>
            <div className="kpi-value">{activeBookingsCount}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#ECFEFF', color: '#0891B2' }}>
            <CalendarCheck size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Requests</div>
            <div className="kpi-value">{pendingRequestsCount}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#FFEDD5', color: '#C2410C' }}>
            <Clock size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Approved / Borrowed</div>
            <div className="kpi-value">{approvedBookingsCount}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#EEF2FF', color: '#4338CA' }}>
            <ClipboardCheck size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Returned Equipment</div>
            <div className="kpi-value">{returnedEquipmentCount}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>

        <Link to="/payments" className="kpi-card" style={{ borderColor: totalDueDisplay > 0 ? '#FECACA' : undefined }}>
          <div>
            <div className="kpi-label">Pending Fines / Dues</div>
            <div className="kpi-value" style={{ color: totalDueDisplay > 0 ? 'var(--danger)' : 'var(--navy)' }}>
              {formatINR(totalDueDisplay)}
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
            <IndianRupee size={22} />
          </div>
        </Link>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading your dashboard...</p>
        </div>
      ) : (
        <>
          <div className="dashboard-grid-2">
            {/* My Recent Bookings */}
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">My Recent Bookings</h3>
                <Link to="/my-bookings" className="btn btn-ghost btn-sm">
                  View All
                </Link>
              </div>

              {bookings.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p style={{ marginBottom: '12px' }}>You haven’t made any equipment bookings yet.</p>
                  <Link to="/equipment" className="btn btn-primary btn-sm">
                    Explore Catalogue
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {bookings.slice(0, 4).map((b) => {
                    const { overdueDays, fineAmount } = calculateBookingOverdue(b, finePerDay);
                    return (
                      <div
                        key={b.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '12px 14px',
                          borderRadius: 'var(--radius-md)',
                          background: 'var(--surface-muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--navy)', fontSize: '0.94rem' }}>
                            {b.quantity || 1}x {b.equipment?.name}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {formatDate(b.booking_date)} → Due: {formatDate(b.expected_return_date)}
                          </div>
                          {(overdueDays > 0 || fineAmount > 0) && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--danger-text)', fontWeight: 700, marginTop: '2px' }}>
                              {overdueDays} overdue day(s) • Fine: {formatINR(fineAmount)}
                            </div>
                          )}
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Upcoming Return Dates & Overdue Fines */}
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Upcoming Return Dates & Late Fines</h3>
                <Clock size={18} color="var(--warning)" />
              </div>

              {upcomingReturns.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p>No active items due for return.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {upcomingReturns.slice(0, 4).map((b) => {
                    const { overdueDays, fineAmount, isOverdue } = calculateBookingOverdue(b, finePerDay);
                    return (
                      <div
                        key={b.id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 'var(--radius-md)',
                          border: `1px solid ${isOverdue ? '#FECACA' : 'var(--border)'}`,
                          background: isOverdue ? '#FEF2F2' : '#FFFBEB',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--navy)', fontSize: '0.92rem' }}>
                            {b.quantity || 1}x {b.equipment?.name}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Due Date: <strong>{formatDate(b.expected_return_date)}</strong>
                          </div>
                          {overdueDays > 0 && (
                            <div style={{ fontSize: '0.8rem', color: 'var(--danger-text)', fontWeight: 700, marginTop: '2px' }}>
                              Overdue: {overdueDays} day(s) • Fine: {formatINR(fineAmount)}
                            </div>
                          )}
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="dashboard-grid-2">
            {/* Recently Added Equipment */}
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Recently Added Equipment</h3>
                <Link to="/equipment" className="btn btn-ghost btn-sm">
                  Browse All
                </Link>
              </div>
              {equipment.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p>No equipment items available yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {equipment.slice(0, 4).map((eq) => (
                    <Link
                      key={eq.id}
                      to={`/equipment/${eq.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img
                          src={eq.image_url}
                          alt={eq.name}
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '10px',
                            objectFit: 'cover',
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--navy)', fontSize: '0.93rem' }}>
                            {eq.name}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {eq.department} • {eq.equipment_code}
                          </div>
                        </div>
                      </div>
                      <StatusBadge
                        status={
                          eq.status === 'available' && eq.available_quantity > 0
                            ? 'available'
                            : 'unavailable'
                        }
                      />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Notifications */}
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Notifications</h3>
                <Link to="/notifications" className="btn btn-ghost btn-sm">
                  <Bell size={15} /> All Alerts
                </Link>
              </div>
              {notifications.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p>No notifications yet. You’ll see booking updates, fines, and return reminders here.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {notifications.slice(0, 4).map((n) => (
                    <div
                      key={n.id}
                      className={`notification-item ${!n.is_read ? 'unread' : ''}`}
                      style={{ marginBottom: 0, padding: '12px 14px' }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.89rem', color: 'var(--navy)' }}>
                          {n.title}
                        </div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {n.message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
