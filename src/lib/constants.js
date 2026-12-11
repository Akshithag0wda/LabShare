export const PROJECT_INFO = {
  projectName: 'LabShare',
  projectTitle: 'Smart Lab Equipment Sharing System',
  description: 'Discover and borrow laboratory equipment across college departments.',
};

export const DEPARTMENTS = [
  'Computer Science',
  'Electronics',
  'Electrical',
  'Mechanical',
  'Civil',
  'Physics',
  'Chemistry',
  'Biology',
];

export const EQUIPMENT_CATEGORIES = [
  'Measurement & Testing',
  'Signal Analysis',
  'Signal Generation',
  'Optical & Imaging',
  'Sample Preparation',
  'Microcontrollers & IoT',
  'Computing & Simulation',
  'Fabrication & Prototyping',
  'Precision Metrology',
  'Circuit Prototyping',
];

export const BOOKING_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Borrowed',
  'Returned',
  'Cancelled',
  'Overdue',
];

export const DAMAGE_REPORT_STATUSES = [
  'Pending Review',
  'Under Inspection',
  'Approved',
  'Rejected',
  'Resolved',
];

export const PAYMENT_STATUSES = ['Pending', 'Paid', 'Waived'];

export function formatINR(amount) {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}
