import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  PackageOpen,
  Users,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getAdminStats } from '../services/adminService';
import { getAllBookings } from '../services/bookingService';
import { subscribeToTable } from '../lib/realtime';
import { formatDate } from '../lib/constants';

export default function AdminDashboard() {
  const { profile, isSupabaseConfigured } = useAuth();
  const [stats, setStats] = useState({
    totalEquipment: 0,
    availableEquipment: 0,
    borrowedBookings: 0,
    pendingRequests: 0,
    totalStudents: 0,
    overdueEquipment: 0,
  });
  const [recentBookings, setRecentBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmin = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const [overview, bookings] = await Promise.all([
        getAdminStats(),
        getAllBookings({}),
      ]);
      setStats(overview);
      setRecentBookings(bookings.slice(0, 6));
    } catch (err) {
      setError(err.message || 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    setLoading(true);
    loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    const unsubEq = subscribeToTable({
      channelName: 'admin-dash-eq',
      table: 'equipment',
      onChange: loadAdmin,
    });
    const unsubBk = subscribeToTable({
      channelName: 'admin-dash-bk',
      table: 'bookings',
      onChange: loadAdmin,
    });
    return () => {
      unsubEq();
      unsubBk();
    };
  }, [isSupabaseConfigured, loadAdmin]);

  const statCards = [
    {
      label: 'Total Equipment',
      value: stats.totalEquipment,
      icon: Cpu,
      bg: '#EFF6FF',
      color: '#2563EB',
    },
    {
      label: 'Available Equipment',
      value: stats.availableEquipment,
      icon: CheckCircle2,
      bg: '#DCFCE7',
      color: '#15803D',
    },
    {
      label: 'Borrowed Equipment',
      value: stats.borrowedBookings,
      icon: PackageOpen,
      bg: '#ECFEFF',
      color: '#0891B2',
    },
    {
      label: 'Pending Requests',
      value: stats.pendingRequests,
      icon: Clock,
      bg: '#FFEDD5',
      color: '#C2410C',
    },
    {
      label: 'Total Students',
      value: stats.totalStudents,
      icon: Users,
      bg: '#EEF2FF',
      color: '#4338CA',
    },
    {
      label: 'Overdue Equipment',
      value: stats.overdueEquipment,
      icon: AlertTriangle,
      bg: '#FEE2E2',
      color: '#B91C1C',
    },
  ];

  return (
    <DashboardLayout
      title="Admin Dashboard"
      subtitle="Laboratory inventory, booking approvals, and utilization overview"
      variant="admin"
      actions={
        <Link to="/admin/equipment" className="btn btn-primary btn-sm">
          + Add Equipment
        </Link>
      }
    >
      <div className="welcome-banner fade-in">
        <div>
          <p style={{ fontSize: '0.84rem', color: '#BAE6FD', fontWeight: 600, marginBottom: '4px' }}>
            Administrator Console • {profile?.department || 'Central Labs'}
          </p>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
            Welcome, {profile?.full_name || 'Lab Administrator'}
          </h1>
          <p style={{ color: '#E2E8F0', fontSize: '0.94rem' }}>
            Approve student requests, monitor borrowed instruments, and generate department reports.
          </p>
        </div>
        <Link to="/admin/bookings" className="btn btn-cyan">
          Review Requests <ArrowRight size={16} />
        </Link>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="kpi-grid">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="kpi-card">
              <div>
                <div className="kpi-label">{c.label}</div>
                <div className="kpi-value">{c.value}</div>
              </div>
              <div className="kpi-icon" style={{ background: c.bg, color: c.color }}>
                <Icon size={22} />
              </div>
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading administrator analytics...</p>
        </div>
      ) : (
        <div className="card">
          <div className="panel-header">
            <h3 className="panel-title">Recent Booking Requests</h3>
            <Link to="/admin/bookings" className="btn btn-ghost btn-sm">
              <ClipboardList size={16} /> Manage All Bookings
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <p>No booking requests recorded yet.</p>
            </div>
          ) : (
            <div className="table-wrapper" style={{ border: 'none', boxShadow: 'none' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>USN</th>
                    <th>Equipment</th>
                    <th>Dates</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBookings.map((b) => (
                    <tr key={b.id}>
                      <td style={{ fontWeight: 600, color: 'var(--navy)' }}>{b.student_name}</td>
                      <td>{b.usn}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--navy)' }}>
                          {b.quantity || 1}x {b.equipment?.name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {b.equipment?.equipment_code}
                        </div>
                      </td>
                      <td>
                        {formatDate(b.booking_date)} → {formatDate(b.expected_return_date)}
                      </td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
