import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { useAuth } from '../context/AuthContext';
import { getUnreadNotificationCount } from '../services/notificationService';
import { subscribeToTable } from '../lib/realtime';

export default function DashboardLayout({ title, subtitle, variant = 'student', children, actions }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, isSupabaseConfigured } = useAuth();

  useEffect(() => {
    let active = true;
    async function loadUnread() {
      if (!user || !isSupabaseConfigured) return;
      try {
        const count = await getUnreadNotificationCount(user.id);
        if (active) setUnreadCount(count);
      } catch {
        // ignore count error
      }
    }
    loadUnread();

    if (!user || !isSupabaseConfigured) return undefined;
    const unsubscribe = subscribeToTable({
      channelName: `layout-notif-${user.id}`,
      table: 'notifications',
      filter: `user_id=eq.${user.id}`,
      onChange: () => {
        loadUnread();
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, isSupabaseConfigured]);

  return (
    <div className="dashboard-layout">
      <Sidebar
        variant={variant}
        unreadCount={unreadCount}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="mobile-menu-btn sidebar-mobile-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Sidebar"
            >
              <Menu size={20} />
            </button>
            <div>
              <h2 style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--navy)' }}>{title}</h2>
              {subtitle && (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{subtitle}</p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {actions}
            <Link
              to={variant === 'admin' ? '/admin/notifications' : '/notifications'}
              className="btn btn-secondary btn-sm"
              style={{ position: 'relative' }}
              title="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span
                  style={{
                    background: 'var(--danger)',
                    color: '#fff',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    borderRadius: '999px',
                    padding: '1px 6px',
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
