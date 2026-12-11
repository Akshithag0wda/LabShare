import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import { useAuth } from '../context/AuthContext';
import { getMyPayments } from '../services/paymentService';
import { subscribeToTable } from '../lib/realtime';
import { formatDate, formatINR, PAYMENT_STATUSES } from '../lib/constants';

export default function MyPayments() {
  const { user, profile, isSupabaseConfigured } = useAuth();
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const loadPayments = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const data = await getMyPayments(user.id, {
        status: statusFilter,
        chargeType: typeFilter,
      });
      setPayments(data);
    } catch (err) {
      setError(err.message || 'Failed to load payment records.');
    } finally {
      setLoading(false);
    }
  }, [user, isSupabaseConfigured, statusFilter, typeFilter]);

  useEffect(() => {
    setLoading(true);
    loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;
    return subscribeToTable({
      channelName: `student-payments-${user.id}`,
      table: 'payments',
      filter: `student_id=eq.${user.id}`,
      onChange: loadPayments,
    });
  }, [user, isSupabaseConfigured, loadPayments]);

  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const lateFinesTotal = pendingPayments
    .filter((p) => p.charge_type === 'late_fine')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const damageChargesTotal = pendingPayments
    .filter((p) => p.charge_type === 'damage_charge')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalDue = lateFinesTotal + damageChargesTotal;
  const settledTotal = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <DashboardLayout
      title="Fines & Payments"
      subtitle="View late return fines, approved damage charges, payment status, and receipts"
      variant="student"
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="alert alert-info">
        <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>
          Pay pending fines or approved repair charges at the college lab counter. An administrator
          will verify your payment and issue your official receipt here.
        </span>
      </div>

      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Amount Due</div>
            <div className="kpi-value" style={{ color: totalDue > 0 ? 'var(--danger)' : 'var(--navy)' }}>
              {formatINR(totalDue)}
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
            <IndianRupee size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Late Fines</div>
            <div className="kpi-value">{formatINR(lateFinesTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#FFEDD5', color: '#C2410C' }}>
            <AlertTriangle size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Damage Charges</div>
            <div className="kpi-value">{formatINR(damageChargesTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#EFF6FF', color: '#2563EB' }}>
            <Receipt size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Paid</div>
            <div className="kpi-value">{formatINR(settledTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
              Payment Status
            </label>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              {PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
              Charge Type
            </label>
            <select
              className="form-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Charge Types</option>
              <option value="late_fine">Late Return Fines</option>
              <option value="damage_charge">Approved Damage Charges</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading payment history...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Receipt size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No Fines or Charges</h3>
          <p>You have no pending fines, damage charges, or payment records.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Receipt No.</th>
                <th>Type</th>
                <th>Equipment & Description</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{p.receipt_number}</td>
                  <td>
                    {p.charge_type === 'damage_charge' ? 'Damage Charge' : 'Late Fine'}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--navy)' }}>
                      {p.equipment?.name || 'Equipment'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {p.description}
                    </div>
                  </td>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{formatINR(p.amount)}</td>
                  <td>{formatDate(p.created_at)}</td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedReceipt(p)}
                    >
                      <Receipt size={14} /> View Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ReceiptModal
        payment={selectedReceipt}
        studentFallback={profile}
        onClose={() => setSelectedReceipt(null)}
      />
    </DashboardLayout>
  );
}
