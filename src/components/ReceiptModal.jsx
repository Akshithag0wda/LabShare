import React from 'react';
import { Printer, Receipt, X } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatDateTime, formatINR } from '../lib/constants';

export default function ReceiptModal({ payment, studentFallback, onClose }) {
  if (!payment) return null;

  const studentName = payment.student?.full_name || studentFallback?.full_name || 'Student';
  const studentUsn = payment.student?.usn || studentFallback?.usn || '—';
  const studentDept = payment.student?.department || studentFallback?.department || '—';
  const chargeLabel =
    payment.charge_type === 'damage_charge' ? 'Approved Damage Charge' : 'Late Return Fine';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: '560px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'var(--royal-soft)',
                color: 'var(--royal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Receipt size={19} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.12rem' }}>LabShare Payment Receipt</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {payment.receipt_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close receipt"
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: '18px',
            marginBottom: '18px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: '12px',
              marginBottom: '12px',
              borderBottom: '1px dashed var(--border-strong)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                TOTAL AMOUNT
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--navy)' }}>
                {formatINR(payment.amount)}
              </div>
            </div>
            <StatusBadge status={payment.status} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.88rem' }}>
            <div>
              <div className="spec-key">Student Name</div>
              <div className="spec-val">{studentName}</div>
            </div>
            <div>
              <div className="spec-key">Student ID / USN</div>
              <div className="spec-val">{studentUsn}</div>
            </div>
            <div>
              <div className="spec-key">Department</div>
              <div className="spec-val">{studentDept}</div>
            </div>
            <div>
              <div className="spec-key">Charge Type</div>
              <div className="spec-val">{chargeLabel}</div>
            </div>
            <div>
              <div className="spec-key">Equipment</div>
              <div className="spec-val">
                {payment.equipment?.name || 'Lab Equipment'}
                {payment.equipment?.equipment_code ? ` (${payment.equipment.equipment_code})` : ''}
              </div>
            </div>
            <div>
              <div className="spec-key">Issued Date</div>
              <div className="spec-val">{formatDateTime(payment.created_at)}</div>
            </div>
          </div>

          <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
            <div className="spec-key">Details</div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
              {payment.description}
            </div>
          </div>

          {payment.status === 'Paid' && (
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <div className="spec-key">Payment Method</div>
                <div className="spec-val">{payment.payment_method || 'Admin Verified'}</div>
              </div>
              <div>
                <div className="spec-key">Verified / Paid On</div>
                <div className="spec-val">{formatDateTime(payment.paid_at || payment.verified_at)}</div>
              </div>
              {payment.transaction_ref && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div className="spec-key">Reference Number</div>
                  <div className="spec-val">{payment.transaction_ref}</div>
                </div>
              )}
            </div>
          )}

          {payment.status === 'Waived' && (
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
              <div className="spec-key">Waiver Reason</div>
              <div style={{ fontSize: '0.88rem', color: 'var(--navy)', fontWeight: 600, marginTop: '2px' }}>
                {payment.waiver_reason || 'Waived by administrator'}
              </div>
            </div>
          )}

          {payment.admin_notes && (
            <div style={{ marginTop: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              <strong>Admin Note:</strong> {payment.admin_notes}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
