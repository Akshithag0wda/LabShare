import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  PackageCheck,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { subscribeToTable } from '../lib/realtime';
import { formatDateTime } from '../lib/constants';

function getNotificationIcon(type) {
  switch (type) {
    case 'booking_approved':
    case 'ready_for_collection':
    case 'equipment_returned':
      return { Icon: CheckCircle2, color: '#16A34A', bg: '#DCFCE7' };
    case 'booking_rejected':
    case 'overdue_reminder':
    case 'late_fine_assessed':
    case 'damage_charge_approved':
      return { Icon: AlertTriangle, color: '#DC2626', bg: '#FEE2E2' };
    case 'booking_cancelled':
      return { Icon: XCircle, color: '#64748B', bg: '#E2E8F0' };
    case 'upcoming_return':
    case 'return_due_today':
    case 'damage_report_submitted':
    case 'damage_report_updated':
      return { Icon: Clock, color: '#EA580C', bg: '#FFEDD5' };
    case 'booking_borrowed':
    case 'payment_updated':
      return { Icon: PackageCheck, color: '#0891B2', bg: '#ECFEFF' };
    default:
      return { Icon: Bell, color: '#2563EB', bg: '#EFF6FF' };
  }
}

export default function Notifications({ variant = 'student' }) {
  const { user, isSupabaseConfigured } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getMyNotifications(user.id);
      setItems(data);
    } catch (err) {
      setError(err.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [user, isSupabaseConfigured]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;
    return subscribeToTable({
      channelName: `notifications-page-${user.id}`,
      table: 'notifications',
      filter: `user_id=eq.${user.id}`,
      onChange: () => {
        loadNotifications();
      },
    });
  }, [user, isSupabaseConfigured, loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkAll = async () => {
    if (!user) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(user.id);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err.message);
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <DashboardLayout
      title="Notifications"
      subtitle="Booking approvals, collection alerts, and return date reminders"
      variant={variant}
      actions={
        unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleMarkAll}
            disabled={markingAll}
          >
            <CheckCheck size={16} />
            {markingAll ? 'Updating...' : 'Mark All as Read'}
          </button>
        )
      }
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading notifications...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Bell size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>All Caught Up</h3>
          <p>You have no notifications at the moment.</p>
        </div>
      ) : (
        <div>
          {items.map((n) => {
            const { Icon, color, bg } = getNotificationIcon(n.type);
            return (
              <div
                key={n.id}
                className={`notification-item fade-in ${!n.is_read ? 'unread' : ''}`}
              >
                <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '12px',
                      background: bg,
                      color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h4 style={{ fontSize: '0.98rem', color: 'var(--navy)' }}>{n.title}</h4>
                      {!n.is_read && (
                        <span className="status-badge status-blue" style={{ fontSize: '0.7rem' }}>
                          New
                        </span>
                      )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
                      {n.message}
                    </p>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginTop: '6px' }}>
                      {formatDateTime(n.created_at)}
                    </span>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleMarkRead(n.id)}
                  >
                    Mark Read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
