import React from 'react';

const STATUS_MAP = {
  // Equipment statuses
  available: { label: 'Available', cls: 'status-green' },
  unavailable: { label: 'Unavailable', cls: 'status-red' },
  maintenance: { label: 'Maintenance', cls: 'status-orange' },

  // Booking statuses
  Pending: { label: 'Pending', cls: 'status-orange' },
  Approved: { label: 'Approved', cls: 'status-blue' },
  Borrowed: { label: 'Borrowed', cls: 'status-cyan' },
  Returned: { label: 'Returned', cls: 'status-green' },
  Rejected: { label: 'Rejected', cls: 'status-red' },
  Cancelled: { label: 'Cancelled', cls: 'status-gray' },
  Overdue: { label: 'Overdue', cls: 'status-red' },
};

export default function StatusBadge({ status, label }) {
  const config = STATUS_MAP[status] || { label: status || 'Unknown', cls: 'status-gray' };

  return (
    <span className={`status-badge ${config.cls}`}>
      <span className="status-dot" />
      {label || config.label}
    </span>
  );
}
