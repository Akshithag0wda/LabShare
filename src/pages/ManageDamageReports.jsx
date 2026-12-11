import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { getAllDamageReports, reviewDamageReport } from '../services/damageService';
import { subscribeToTable } from '../lib/realtime';
import { DAMAGE_REPORT_STATUSES, formatDateTime, formatINR } from '../lib/constants';

export default function ManageDamageReports() {
  const { user, isSupabaseConfigured } = useAuth();
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedReport, setSelectedReport] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    status: 'Under Inspection',
    repair_charge: 0,
    admin_notes: '',
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadReports = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const data = await getAllDamageReports({ search, status: statusFilter });
      setReports(data);
    } catch (err) {
      setError(err.message || 'Failed to load damage reports.');
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured, search, statusFilter]);

  useEffect(() => {
    setLoading(true);
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return subscribeToTable({
      channelName: 'admin-damage-reports',
      table: 'damage_reports',
      onChange: loadReports,
    });
  }, [isSupabaseConfigured, loadReports]);

  const openReviewModal = (rep) => {
    setSelectedReport(rep);
    setReviewForm({
      status: rep.status === 'Pending Review' ? 'Approved' : rep.status,
      repair_charge: Number(rep.repair_charge || 0),
      admin_notes: rep.admin_notes || '',
    });
    setError('');
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (reviewForm.status === 'Approved' && Number(reviewForm.repair_charge) < 0) {
      setError('Repair charge cannot be negative.');
      return;
    }
    setConfirmOpen(true);
  };

  const executeReview = async () => {
    if (!selectedReport) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await reviewDamageReport(selectedReport.id, {
        status: reviewForm.status,
        repair_charge: reviewForm.status === 'Rejected' ? 0 : Number(reviewForm.repair_charge || 0),
        admin_notes: reviewForm.admin_notes,
        reviewerId: user?.id,
      });
      setSuccess(
        `Damage report for ${selectedReport.equipment?.name || 'equipment'} updated to "${reviewForm.status}".`
      );
      setConfirmOpen(false);
      setSelectedReport(null);
      await loadReports();
    } catch (err) {
      setError(err.message || 'Failed to update damage report.');
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Manage Damage Reports"
      subtitle="Inspect reported equipment damage, review photos, and approve repair charges"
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '12px' }}>
          <div className="search-input-wrap">
            <Search size={18} className="search-input-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search by student, USN, equipment, or damage description..."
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
            {DAMAGE_REPORT_STATUSES.map((st) => (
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
          <p>Loading damage reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <AlertTriangle size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No Damage Reports Found</h3>
          <p>Submitted student equipment damage reports will appear here for inspection.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Equipment</th>
                <th>Damage Description</th>
                <th>Photo</th>
                <th>Repair Charge</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((rep) => (
                <tr key={rep.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{rep.student_name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {rep.usn} • {formatDateTime(rep.created_at)}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--navy)' }}>
                      {rep.equipment?.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {rep.equipment?.equipment_code}
                    </div>
                  </td>
                  <td style={{ maxWidth: '240px' }}>{rep.description}</td>
                  <td>
                    {rep.photo_url ? (
                      <a href={rep.photo_url} target="_blank" rel="noreferrer">
                        <img
                          src={rep.photo_url}
                          alt="Damage evidence"
                          style={{
                            width: '54px',
                            height: '42px',
                            borderRadius: '8px',
                            objectFit: 'cover',
                            border: '1px solid var(--border)',
                          }}
                        />
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>No photo</span>
                    )}
                  </td>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>
                    {Number(rep.repair_charge) > 0 ? formatINR(rep.repair_charge) : '—'}
                  </td>
                  <td>
                    <StatusBadge status={rep.status} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openReviewModal(rep)}
                    >
                      <Eye size={14} /> Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspection & Approval Modal */}
      {selectedReport && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h3>Inspect Damage Report</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {selectedReport.equipment?.name} • Reported by {selectedReport.student_name} ({selectedReport.usn})
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedReport(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                background: 'var(--surface-muted)',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
                marginBottom: '16px',
              }}
            >
              <div className="spec-key">Reported Issue</div>
              <p style={{ marginTop: '4px', color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                {selectedReport.description}
              </p>
              {selectedReport.photo_url && (
                <div style={{ marginTop: '12px' }}>
                  <a href={selectedReport.photo_url} target="_blank" rel="noreferrer">
                    <img
                      src={selectedReport.photo_url}
                      alt="Damage preview"
                      style={{
                        maxHeight: '220px',
                        width: '100%',
                        objectFit: 'contain',
                        borderRadius: '10px',
                        background: '#FFFFFF',
                        border: '1px solid var(--border)',
                      }}
                    />
                  </a>
                </div>
              )}
            </div>

            <form onSubmit={handleReviewSubmit}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Report Decision / Status</label>
                  <select
                    className="form-control"
                    value={reviewForm.status}
                    onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
                  >
                    {DAMAGE_REPORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Approved Repair Charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="form-control"
                    disabled={reviewForm.status === 'Rejected'}
                    value={reviewForm.status === 'Rejected' ? 0 : reviewForm.repair_charge}
                    onChange={(e) =>
                      setReviewForm({ ...reviewForm, repair_charge: e.target.value })
                    }
                  />
                  <span className="form-hint">
                    Charged to student payments only when status is Approved and amount &gt; ₹0.
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Inspection / Admin Notes</label>
                <textarea
                  className="form-control"
                  placeholder="Record inspection findings or justification for repair charge..."
                  value={reviewForm.admin_notes}
                  onChange={(e) => setReviewForm({ ...reviewForm, admin_notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedReport(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  Save Review Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        title={`Confirm Damage Report ${reviewForm.status}`}
        message={
          reviewForm.status === 'Approved' && Number(reviewForm.repair_charge) > 0
            ? `Approve this damage report and assign a repair charge of ${formatINR(reviewForm.repair_charge)} to ${selectedReport?.student_name}?`
            : `Update this damage report status to "${reviewForm.status}"?`
        }
        confirmLabel="Confirm Decision"
        variant={reviewForm.status === 'Rejected' ? 'danger' : 'primary'}
        loading={saving}
        onConfirm={executeReview}
        onCancel={() => setConfirmOpen(false)}
      />
    </DashboardLayout>
  );
}
