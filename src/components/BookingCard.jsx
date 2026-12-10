import React from 'react';
import { Calendar, MapPin, XCircle } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatDate } from '../lib/constants';

export default function BookingCard({ booking, onCancel, cancellingId }) {
  const canCancel = booking.status === 'Pending';

  return (
    <div className="booking-card fade-in">
      <div className="booking-card-left">
        <img
          src={booking.equipment?.image_url || '/images/components-kit.svg'}
          alt={booking.equipment?.name || 'Equipment'}
          className="booking-thumb"
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <h4 style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--navy)' }}>
              {booking.equipment?.name || 'Lab Equipment'}
            </h4>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              {booking.equipment?.equipment_code || 'LAB-EQ'}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Calendar size={14} style={{ color: 'var(--royal)' }} />
              Borrow: {formatDate(booking.booking_date)} → Due: {formatDate(booking.expected_return_date)}
            </span>
            {booking.actual_return_date && (
              <span style={{ color: 'var(--success-text)', fontWeight: 600 }}>
                Returned: {formatDate(booking.actual_return_date)}
              </span>
            )}
            <span style={{ fontWeight: 600, color: 'var(--navy)' }}>
              Qty: {booking.quantity || 1}
            </span>
            {booking.equipment?.location && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <MapPin size={14} style={{ color: 'var(--cyan)' }} />
                {booking.equipment.location}
              </span>
            )}
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            <strong>Purpose:</strong> {booking.purpose}
          </p>

          {booking.admin_notes && (
            <p style={{ fontSize: '0.82rem', color: 'var(--royal)', marginTop: '4px' }}>
              <strong>Lab Note:</strong> {booking.admin_notes}
            </p>
          )}
        </div>
      </div>

      <div className="booking-card-right">
        <StatusBadge status={booking.status} />

        {canCancel && onCancel && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(booking.id)}
            disabled={cancellingId === booking.id}
          >
            <XCircle size={14} />
            {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Request'}
          </button>
        )}
      </div>
    </div>
  );
}
