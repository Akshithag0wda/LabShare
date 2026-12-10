import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, History, Search, Users, X } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getAllStudents, getStudentBookingHistory } from '../services/adminService';
import { formatDate } from '../lib/constants';

export default function ManageStudents() {
  const { isSupabaseConfigured } = useAuth();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadStudents = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getAllStudents(search);
      setStudents(data);
    } catch (err) {
      setError(err.message || 'Failed to load registered students.');
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured, search]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openHistory = async (student) => {
    setSelectedStudent(student);
    setHistory([]);
    setHistoryLoading(true);
    try {
      const data = await getStudentBookingHistory(student.id);
      setHistory(data);
    } catch (err) {
      setError(err.message || 'Failed to load student booking history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <DashboardLayout
      title="Manage Students"
      subtitle="View registered students, search by USN or department, and inspect borrowing history"
      variant="admin"
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={18} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search registered students by name, USN, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading student directory...</p>
        </div>
      ) : students.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Users size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No Students Found</h3>
          <p>Registered student accounts will appear here once students sign up.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student Name</th>
                <th>USN</th>
                <th>Department</th>
                <th>College Email</th>
                <th>Total Bookings</th>
                <th>Active / Overdue</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody>
              {students.map((st) => (
                <tr key={st.id}>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{st.full_name}</td>
                  <td style={{ fontWeight: 600 }}>{st.usn}</td>
                  <td>{st.department}</td>
                  <td>{st.email}</td>
                  <td>{st.bookingStats.total}</td>
                  <td>
                    <span style={{ color: 'var(--royal)', fontWeight: 600 }}>
                      {st.bookingStats.active} active
                    </span>
                    {st.bookingStats.overdue > 0 && (
                      <span style={{ color: 'var(--danger)', fontWeight: 700, marginLeft: '8px' }}>
                        ({st.bookingStats.overdue} overdue)
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openHistory(st)}
                    >
                      <History size={14} /> View History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedStudent && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '720px' }}>
            <div className="modal-header">
              <div>
                <h3>Booking History: {selectedStudent.full_name}</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {selectedStudent.usn} • {selectedStudent.department}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedStudent(null)}
              >
                <X size={18} />
              </button>
            </div>

            {historyLoading ? (
              <div className="loading-state">
                <div className="spinner" />
                <p>Loading student bookings...</p>
              </div>
            ) : history.length === 0 ? (
              <div className="empty-state">
                <p>This student has no booking history yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Equipment</th>
                      <th>Dates</th>
                      <th>Purpose</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <strong>{h.equipment?.name}</strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {h.equipment?.equipment_code}
                          </div>
                        </td>
                        <td>
                          {formatDate(h.booking_date)} → {formatDate(h.expected_return_date)}
                        </td>
                        <td>{h.purpose}</td>
                        <td>
                          <StatusBadge status={h.status} />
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
