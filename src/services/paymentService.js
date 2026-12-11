import { requireSupabase } from '../lib/supabase';

function formatPaymentError(error) {
  const msg = error?.message || 'Payment operation failed.';
  if (error?.code === 'PGRST205' || msg.includes('schema cache')) {
    return new Error(
      'Payments table is not initialized yet. Run supabase/migrations/002_fine_damage_payment.sql in your Supabase SQL Editor.'
    );
  }
  return new Error(msg);
}

export async function getMyPayments(studentId, filters = {}) {
  const client = requireSupabase();
  let query = client
    .from('payments')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department),
      booking:booking_id (id, booking_date, expected_return_date, actual_return_date, overdue_days),
      damage_report:damage_report_id (id, description, status)
    `
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }
  if (filters.chargeType && filters.chargeType !== 'all') {
    query = query.eq('charge_type', filters.chargeType);
  }

  const { data, error } = await query;
  if (error) throw formatPaymentError(error);
  return data || [];
}

export async function getAllPayments(filters = {}) {
  const client = requireSupabase();
  let query = client
    .from('payments')
    .select(
      `
      *,
      student:student_id (id, full_name, usn, email, department),
      equipment:equipment_id (id, name, equipment_code, department),
      booking:booking_id (id, booking_date, expected_return_date, actual_return_date, overdue_days),
      damage_report:damage_report_id (id, description, status)
    `
    )
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }
  if (filters.chargeType && filters.chargeType !== 'all') {
    query = query.eq('charge_type', filters.chargeType);
  }
  if (filters.equipmentId && filters.equipmentId !== 'all') {
    query = query.eq('equipment_id', filters.equipmentId);
  }
  if (filters.dateFrom) {
    query = query.gte('created_at', `${filters.dateFrom}T00:00:00`);
  }
  if (filters.dateTo) {
    query = query.lte('created_at', `${filters.dateTo}T23:59:59`);
  }

  const { data, error } = await query;
  if (error) throw formatPaymentError(error);

  let results = data || [];
  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter(
      (p) =>
        p.receipt_number?.toLowerCase().includes(q) ||
        p.student?.full_name?.toLowerCase().includes(q) ||
        p.student?.usn?.toLowerCase().includes(q) ||
        p.equipment?.name?.toLowerCase().includes(q) ||
        p.equipment?.equipment_code?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
    );
  }
  return results;
}

export async function markPaymentPaid(
  paymentId,
  { payment_method = 'Lab Desk Cash', transaction_ref = '', admin_notes = '', verifierId }
) {
  const client = requireSupabase();
  const now = new Date().toISOString();

  const { data, error } = await client
    .from('payments')
    .update({
      status: 'Paid',
      payment_method: payment_method.trim() || 'Admin Verified',
      transaction_ref: transaction_ref?.trim() || null,
      admin_notes: admin_notes?.trim() || null,
      verified_by: verifierId || null,
      verified_at: now,
      paid_at: now,
    })
    .eq('id', paymentId)
    .select(
      `
      *,
      student:student_id (id, full_name, usn, email, department),
      equipment:equipment_id (id, name, equipment_code, department)
    `
    )
    .single();

  if (error) throw formatPaymentError(error);
  return data;
}

export async function waivePayment(paymentId, { waiver_reason, admin_notes = '', verifierId }) {
  const client = requireSupabase();
  if (!waiver_reason || waiver_reason.trim().length < 3) {
    throw new Error('Please provide a clear reason for waiving this charge.');
  }

  const { data, error } = await client
    .from('payments')
    .update({
      status: 'Waived',
      payment_method: 'Waived',
      waiver_reason: waiver_reason.trim(),
      admin_notes: admin_notes?.trim() || null,
      verified_by: verifierId || null,
      verified_at: new Date().toISOString(),
    })
    .eq('id', paymentId)
    .select(
      `
      *,
      student:student_id (id, full_name, usn, email, department),
      equipment:equipment_id (id, name, equipment_code, department)
    `
    )
    .single();

  if (error) throw formatPaymentError(error);
  return data;
}
