import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  IndianRupee,
  Receipt,
  Save,
  Search,
  Settings,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { getEquipmentList } from '../services/equipmentService';
import { DEFAULT_FINE_PER_DAY, getFinePerDay, updateFinePerDay } from '../services/fineService';
import { getAllPayments, markPaymentPaid, waivePayment } from '../services/paymentService';
import { subscribeToTable } from '../lib/realtime';
import { formatDate, formatINR, PAYMENT_STATUSES } from '../lib/constants';

export default function ManagePayments() {
  const { user, isSupabaseConfigured } = useAuth();
  const [payments, setPayments] = useState([]);
  const [equipmentList, setEquipmentList] = useState([]);
  const [fineRate, setFineRate] = useState(DEFAULT_FINE_PER_DAY);
  const [fineRateInput, setFineRateInput] = useState(DEFAULT_FINE_PER_DAY);
  const [confirmRateOpen, setConfirmRateOpen] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [chargeTypeFilter, setChargeTypeFilter] = useState('all');
  const [equipmentFilter, setEquipmentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [actionModal, setActionModal] = useState(null); // { type: 'paid' | 'waive', payment }
  const [actionForm, setActionForm] = useState({
    payment_method: 'Lab Desk Cash',
    transaction_ref: '',
    waiver_reason: '',
    admin_notes: '',
  });
  const [confirmActionOpen, setConfirmActionOpen] = useState(false);
  const [processingAction, setProcessingAction] = useState(false);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const [paymentsData, eqRes, rate] = await Promise.all([
        getAllPayments({
          search,
          status: statusFilter,
          chargeType: chargeTypeFilter,
          equipmentId: equipmentFilter,
          dateFrom,
          dateTo,
        }),
        getEquipmentList({ sortBy: 'name_asc' }),
        getFinePerDay(),
      ]);
      setPayments(paymentsData);
      setEquipmentList(eqRes.data);
      setFineRate(rate);
      setFineRateInput(rate);
    } catch (err) {
      setError(err.message || 'Failed to load fines & payments.');
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured, search, statusFilter, chargeTypeFilter, equipmentFilter, dateFrom, dateTo]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    const unsubPay = subscribeToTable({
      channelName: 'admin-manage-payments',
      table: 'payments',
      onChange: loadData,
    });
    const unsubSettings = subscribeToTable({
      channelName: 'admin-lab-settings',
      table: 'lab_settings',
      onChange: loadData,
    });
    return () => {
      unsubPay();
      unsubSettings();
    };
  }, [isSupabaseConfigured, loadData]);

  const handleSaveFineRate = async () => {
    setSavingRate(true);
    setError('');
    setSuccess('');
    try {
      const updated = await updateFinePerDay(fineRateInput, user?.id);
      setFineRate(updated);
      setConfirmRateOpen(false);
      setSuccess(`Updated default late return fine rate to ${formatINR(updated)} per overdue day.`);
    } catch (err) {
      setError(err.message);
      setConfirmRateOpen(false);
    } finally {
      setSavingRate(false);
    }
  };

  const openActionModal = (type, payment) => {
    setActionModal({ type, payment });
    setActionForm({
      payment_method: 'Lab Desk Cash',
      transaction_ref: '',
      waiver_reason: '',
      admin_notes: '',
    });
    setError('');
  };

  const submitActionForm = (e) => {
    e.preventDefault();
    if (actionModal?.type === 'waive' && actionForm.waiver_reason.trim().length < 3) {
      setError('Please enter a valid waiver reason.');
      return;
    }
    setConfirmActionOpen(true);
  };

  const executePaymentAction = async () => {
    if (!actionModal) return;
    setProcessingAction(true);
    setError('');
    setSuccess('');
    try {
      if (actionModal.type === 'paid') {
        await markPaymentPaid(actionModal.payment.id, {
          payment_method: actionForm.payment_method,
          transaction_ref: actionForm.transaction_ref,
          admin_notes: actionForm.admin_notes,
          verifierId: user?.id,
        });
        setSuccess(
          `Payment ${actionModal.payment.receipt_number} (${formatINR(actionModal.payment.amount)}) marked as Paid.`
        );
      } else {
        await waivePayment(actionModal.payment.id, {
          waiver_reason: actionForm.waiver_reason,
          admin_notes: actionForm.admin_notes,
          verifierId: user?.id,
        });
        setSuccess(
          `Charge ${actionModal.payment.receipt_number} waived.`
        );
      }
      setConfirmActionOpen(false);
      setActionModal(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Payment update failed.');
      setConfirmActionOpen(false);
    } finally {
      setProcessingAction(false);
    }
  };

  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const pendingFinesTotal = pendingPayments
    .filter((p) => p.charge_type === 'late_fine')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingPaymentsTotal = pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const collectedTotal = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <DashboardLayout
      title="Fines & Payment Management"
      subtitle="Configure daily late fine rates, verify received payments, waive charges, and issue receipts"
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

      {/* Fine Rate Configuration Card */}
      <div className="card" style={{ marginBottom: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="kpi-icon" style={{ background: 'var(--royal-soft)', color: 'var(--royal)' }}>
              <Settings size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Late Return Fine Configuration</h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Current rate: <strong>{formatINR(fineRate)} / overdue day</strong> (default ₹20/day). Applies to new and active overdue bookings.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="number"
              min="0"
              step="1"
              className="form-control"
              style={{ width: '130px' }}
              value={fineRateInput}
              onChange={(e) => setFineRateInput(e.target.value)}
              aria-label="Fine per day in rupees"
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setConfirmRateOpen(true)}
            >
              <Save size={15} /> Update Rate
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Late Fines</div>
            <div className="kpi-value">{formatINR(pendingFinesTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#FFEDD5', color: '#C2410C' }}>
            <AlertTriangle size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Payments ({pendingPayments.length})</div>
            <div className="kpi-value">{formatINR(pendingPaymentsTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
            <IndianRupee size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Collected Payments</div>
            <div className="kpi-value">{formatINR(collectedTotal)}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={18} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by student name, USN, receipt no., or equipment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-controls" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Payment Statuses</option>
            {PAYMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            className="form-control"
            value={chargeTypeFilter}
            onChange={(e) => setChargeTypeFilter(e.target.value)}
          >
            <option value="all">All Charge Types</option>
            <option value="late_fine">Late Return Fines</option>
            <option value="damage_charge">Damage Charges</option>
          </select>

          <select
            className="form-control"
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value)}
          >
            <option value="all">All Equipment</option>
            {equipmentList.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name} ({eq.equipment_code})
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="date"
              className="form-control"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <input
              type="date"
              className="form-control"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading fines & payment records...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Receipt size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No Payment Records Found</h3>
          <p>Late fines and approved damage charges will appear here automatically.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Student</th>
                <th>Type & Equipment</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{p.receipt_number}</td>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--navy)' }}>
                      {p.student?.full_name || 'Student'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {p.student?.usn || '—'}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--navy)' }}>
                      {p.charge_type === 'damage_charge' ? 'Damage Charge' : 'Late Fine'} •{' '}
                      {p.equipment?.name || 'Equipment'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {p.description}
                    </div>
                  </td>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{formatINR(p.amount)}</td>
                  <td>{formatDate(p.created_at)}</td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {p.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => openActionModal('paid', p)}
                          >
                            <CheckCircle2 size={14} /> Mark Paid
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openActionModal('waive', p)}
                          >
                            <Ban size={14} /> Waive
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelectedReceipt(p)}
                      >
                        <Receipt size={14} /> Receipt
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mark Paid / Waive Modal */}
      {actionModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>
                {actionModal.type === 'paid' ? 'Verify & Mark Payment Received' : 'Waive Charge'}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setActionModal(null)}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              <strong>{actionModal.payment.receipt_number}</strong> •{' '}
              {actionModal.payment.student?.full_name} ({formatINR(actionModal.payment.amount)})
            </p>

            <form onSubmit={submitActionForm}>
              {actionModal.type === 'paid' ? (
                <>
                  <div className="form-group">
                    <label className="form-label">Payment Method</label>
                    <select
                      className="form-control"
                      value={actionForm.payment_method}
                      onChange={(e) =>
                        setActionForm({ ...actionForm, payment_method: e.target.value })
                      }
                    >
                      <option value="Lab Desk Cash">Lab Desk Cash</option>
                      <option value="College UPI / Counter">College UPI / Counter</option>
                      <option value="Bank Challan">Bank Challan</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Reference / Counter Slip No. (Optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. CHL-2026-041"
                      value={actionForm.transaction_ref}
                      onChange={(e) =>
                        setActionForm({ ...actionForm, transaction_ref: e.target.value })
                      }
                    />
                  </div>
                </>
              ) : (
                <div className="form-group">
                  <label className="form-label">Waiver Reason (Required)</label>
                  <textarea
                    className="form-control"
                    placeholder="Explain why this fine or repair charge is being waived..."
                    value={actionForm.waiver_reason}
                    onChange={(e) =>
                      setActionForm({ ...actionForm, waiver_reason: e.target.value })
                    }
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Admin Notes (Optional)</label>
                <input
                  type="text"
                  className="form-control"
                  value={actionForm.admin_notes}
                  onChange={(e) =>
                    setActionForm({ ...actionForm, admin_notes: e.target.value })
                  }
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setActionModal(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Continue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmRateOpen}
        title="Confirm Fine Rate Update"
        message={`Change the late return fine rate from ${formatINR(fineRate)}/day to ${formatINR(fineRateInput)}/day?`}
        confirmLabel="Update Fine Rate"
        variant="primary"
        loading={savingRate}
        onConfirm={handleSaveFineRate}
        onCancel={() => setConfirmRateOpen(false)}
      />

      <ConfirmModal
        isOpen={confirmActionOpen}
        title={actionModal?.type === 'paid' ? 'Confirm Payment Received' : 'Confirm Charge Waiver'}
        message={
          actionModal?.type === 'paid'
            ? `Verify payment of ${formatINR(actionModal?.payment?.amount)} for ${actionModal?.payment?.student?.full_name} and mark it as Paid?`
            : `Waive ${formatINR(actionModal?.payment?.amount)} for ${actionModal?.payment?.student?.full_name}?`
        }
        confirmLabel={actionModal?.type === 'paid' ? 'Mark as Paid' : 'Confirm Waiver'}
        variant={actionModal?.type === 'paid' ? 'primary' : 'danger'}
        loading={processingAction}
        onConfirm={executePaymentAction}
        onCancel={() => setConfirmActionOpen(false)}
      />

      <ReceiptModal
        payment={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </DashboardLayout>
  );
}
