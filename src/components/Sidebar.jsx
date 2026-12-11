import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck,
  ClipboardList,
  Cpu,
  IndianRupee,
  Info,
  LayoutDashboard,
  LogOut,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ variant = 'student', unreadCount = 0, isOpen, onClose }) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();

  const studentLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/equipment', label: 'Browse Equipment', icon: Cpu },
    { to: '/my-bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/payments', label: 'Fines & Payments', icon: IndianRupee },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'My Profile', icon: User },
    { to: '/about', label: 'About', icon: Info },
  ];

  const adminLinks = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/equipment', label: 'Manage Equipment', icon: Wrench },
    { to: '/admin/bookings', label: 'Manage Bookings', icon: ClipboardList },
    { to: '/admin/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/admin/payments', label: 'Fines & Payments', icon: IndianRupee },
    { to: '/admin/students', label: 'Manage Students', icon: Users },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
  ];

  const links = variant === 'admin' ? adminLinks : studentLinks;

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const initials = (profile?.full_name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <Link to="/" className="sidebar-brand" onClick={onClose}>
          <img src="/images/logo.svg" alt="LabShare" />
          <span>LabShare</span>
        </Link>

        <div className="sidebar-role-tag">
          {variant === 'admin' ? 'Admin Control Center' : 'Student Portal'}
        </div>

        <nav className="sidebar-nav" aria-label="Sidebar Navigation">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <span className="sidebar-link-main">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && <span className="sidebar-badge">{item.badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-box">
            <div className="sidebar-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  color: '#FFFFFF',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {profile?.full_name || 'LabShare User'}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#94A3B8' }}>
                {profile?.usn || profile?.role || 'Member'}
              </div>
            </div>
          </div>

          <button type="button" className="sidebar-link" onClick={handleLogout}>
            <span className="sidebar-link-main">
              <LogOut size={18} />
              <span>Logout</span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
