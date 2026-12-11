export const DEFAULT_FINE_PER_DAY = 20;

function diffDaysUTC(laterDateStr, earlierDateStr) {
  if (!laterDateStr || !earlierDateStr) return 0;
  const [y1, m1, d1] = String(laterDateStr).slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = String(earlierDateStr).slice(0, 10).split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.floor((t1 - t2) / (1000 * 60 * 60 * 24)));
}

/**
 * Compute overdue days and fine amount for a booking.
 * - Stops calculating once status === 'Returned' (uses actual_return_date / stored fine).
 * - Calculates live days against referenceDateISO (or today) while status is 'Borrowed' or 'Overdue'.
 */
export function calculateBookingOverdue(
  booking,
  defaultFineRate = DEFAULT_FINE_PER_DAY,
  referenceDateISO = null
) {
  const fallbackRate = Number.isFinite(Number(defaultFineRate)) && Number(defaultFineRate) >= 0
    ? Number(defaultFineRate)
    : DEFAULT_FINE_PER_DAY;

  if (!booking) {
    return { overdueDays: 0, finePerDay: fallbackRate, fineAmount: 0, isOverdue: false, isFrozen: false };
  }

  const hasExplicitRate =
    booking.fine_per_day !== null &&
    booking.fine_per_day !== undefined &&
    booking.fine_per_day !== '' &&
    Number.isFinite(Number(booking.fine_per_day)) &&
    Number(booking.fine_per_day) >= 0;

  const rate = hasExplicitRate ? Number(booking.fine_per_day) : fallbackRate;

  if (booking.status === 'Returned') {
    const storedDays = Number(booking.overdue_days);
    const computedDays = booking.actual_return_date
      ? diffDaysUTC(booking.actual_return_date, booking.expected_return_date)
      : 0;
    const overdueDays = Number.isFinite(storedDays) && storedDays > 0 ? storedDays : computedDays;
    const storedFine = Number(booking.fine_amount);
    const fineAmount =
      Number.isFinite(storedFine) && storedFine > 0 ? storedFine : overdueDays * rate;

    return {
      overdueDays,
      finePerDay: rate,
      fineAmount,
      isOverdue: overdueDays > 0,
      isFrozen: true,
    };
  }

  if (['Borrowed', 'Overdue'].includes(booking.status)) {
    const todayISO = referenceDateISO || new Date().toISOString().split('T')[0];
    const liveDays = diffDaysUTC(todayISO, booking.expected_return_date);
    const overdueDays = Math.max(liveDays, Number(booking.overdue_days || 0));
    const fineAmount = overdueDays * rate;

    return {
      overdueDays,
      finePerDay: rate,
      fineAmount,
      isOverdue: overdueDays > 0 || booking.status === 'Overdue',
      isFrozen: false,
    };
  }

  return {
    overdueDays: 0,
    finePerDay: rate,
    fineAmount: 0,
    isOverdue: false,
    isFrozen: false,
  };
}
