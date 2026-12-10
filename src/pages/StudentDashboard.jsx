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
  User,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getEquipmentList } from '../services/equipmentService';
import { getMyBookings } from '../services/bookingService';
import { getMyNotifications } from '../services/notificationService';
import { subscribeToTable } from '../lib/realtime';
import { formatDate } from '../lib/constants';

export default function StudentDashboard() {
  const { user, profile, isSupabaseConfigured } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const eqRes = await getEquipmentList({ sortBy: 'newest' });
      setEquipment(eqRes.data);

      if (isSupabaseConfigured && user) {
        const [myBookings, myNotifs] = await Promise.all([
          getMyBookings(user.id),
          getMyNotifications(user.id),
        ]);
        setBookings(myBookings);
        setNotifications(myNotifs);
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
    return () => {
      unsubEq();
      unsubBookings();
      unsubNotif();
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

  return (
    <DashboardLayout
      title="Student Dashboard"
      subtitle="Overview of your lab bookings, returns, and campus equipment"
      variant="student"
      actions={
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link to="/my-bookings" className="btn btn-secondary btn-sm">
            My Bookings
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
      <div className="welcome-banner fade-in">
        <div>
          <p style={{ fontSize: '0.84rem', color: '#BAE6FD', fontWeight: 600, marginBottom: '4px' }}>
            {profile?.department || 'Student'} • USN: {profile?.usn || '—'}
          </p>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
            Welcome back, {profile?.full_name || 'Student'}!
          </h1>
          <p style={{ color: '#E2E8F0', fontSize: '0.94rem' }}>
            Track your equipment reservations, return deadlines, and explore labs across campus.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/equipment" className="btn btn-cyan">
            Browse Equipment <ArrowRight size={16} />
          </Link>
          <Link to="/profile" className="btn btn-secondary">
            My Profile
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
                  {bookings.slice(0, 4).map((b) => (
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
                          {formatDate(b.booking_date)} → {formatDate(b.expected_return_date)}
                        </div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Return Dates */}
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Upcoming Return Dates</h3>
                <Clock size={18} color="var(--warning)" />
              </div>

              {upcomingReturns.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p>No active items due for return.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {upcomingReturns.slice(0, 4).map((b) => (
                    <div
                      key={b.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                        background: b.status === 'Overdue' ? '#FEF2F2' : '#FFFBEB',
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
                          Return by: <strong>{formatDate(b.expected_return_date)}</strong>
                        </div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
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
                  <p>No notifications yet. You’ll see booking updates and return reminders here.</p>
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
