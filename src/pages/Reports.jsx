import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, BarChart3, Download } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getReportsData } from '../services/adminService';
import { formatDate } from '../lib/constants';

export default function Reports() {
  const { isSupabaseConfigured } = useAuth();
  const [report, setReport] = useState({
    departmentStats: [],
    equipmentUsage: [],
    overdueBookings: [],
    bookingHistory: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const data = await getReportsData();
        if (active) setReport(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to generate reports.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isSupabaseConfigured]);

  const exportCSV = () => {
    const rows = [
      ['Student Name', 'USN', 'Department', 'Equipment', 'Booking Date', 'Return Date', 'Status'],
      ...report.bookingHistory.map((b) => [
        b.student_name,
        b.usn,
        b.department,
        b.equipment?.name || '',
        b.booking_date,
        b.expected_return_date,
        b.status,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `labshare-booking-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Department-wise inventory, equipment utilization, booking history, and overdue tracking"
      variant="admin"
      actions={
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={exportCSV}
          disabled={report.bookingHistory.length === 0}
        >
          <Download size={16} /> Export CSV
        </button>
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
          <p>Compiling laboratory reports...</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Department-wise Equipment */}
          <div className="card">
            <div className="panel-header">
              <h3 className="panel-title">Department-Wise Equipment Distribution</h3>
              <BarChart3 size={18} color="var(--royal)" />
            </div>
            {report.departmentStats.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No equipment data available.</p>
            ) : (
              <div className="table-wrapper" style={{ border: 'none', boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Distinct Equipment</th>
                      <th>Total Units</th>
                      <th>Available Units</th>
                      <th>Utilization</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.departmentStats.map((d) => {
                      const inUse = d.totalUnits - d.availableUnits;
                      const pct = d.totalUnits > 0 ? Math.round((inUse / d.totalUnits) * 100) : 0;
                      return (
                        <tr key={d.department}>
                          <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{d.department}</td>
                          <td>{d.itemsCount}</td>
                          <td>{d.totalUnits}</td>
                          <td>{d.availableUnits}</td>
                          <td>{pct}% in use</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Equipment Usage & Overdue */}
          <div className="dashboard-grid-2">
            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Equipment Usage Summary</h3>
              </div>
              {report.equipmentUsage.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No booking usage data yet.</p>
              ) : (
                <div className="table-wrapper" style={{ border: 'none', boxShadow: 'none' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Equipment</th>
                        <th>Total Bookings</th>
                        <th>Returned</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.equipmentUsage.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong style={{ color: 'var(--navy)' }}>{u.name}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {u.code} • {u.department}
                            </div>
                          </td>
                          <td>{u.totalBookings}</td>
                          <td>{u.completedReturns}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="panel-header">
                <h3 className="panel-title">Overdue Equipment</h3>
                <AlertTriangle size={18} color="var(--danger)" />
              </div>
              {report.overdueBookings.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  <p>No overdue equipment! All active loans are within schedule.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {report.overdueBookings.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--navy)' }}>{b.equipment?.name}</strong>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {b.student_name} ({b.usn}) • Due {formatDate(b.expected_return_date)}
                        </div>
                      </div>
                      <StatusBadge status="Overdue" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Complete Booking History */}
          <div className="card">
            <div className="panel-header">
              <h3 className="panel-title">Complete Booking History</h3>
            </div>
            {report.bookingHistory.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No booking history recorded.</p>
            ) : (
              <div className="table-wrapper" style={{ border: 'none', boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>USN</th>
                      <th>Equipment</th>
                      <th>Booking Date</th>
                      <th>Return Date</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.bookingHistory.slice(0, 20).map((b) => (
                      <tr key={b.id}>
                        <td style={{ fontWeight: 600, color: 'var(--navy)' }}>{b.student_name}</td>
                        <td>{b.usn}</td>
                        <td>{b.equipment?.name}</td>
                        <td>{formatDate(b.booking_date)}</td>
                        <td>{formatDate(b.expected_return_date)}</td>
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
        </div>
      )}
    </DashboardLayout>
  );
}
