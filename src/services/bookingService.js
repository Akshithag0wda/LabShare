import { requireSupabase } from '../lib/supabase';

export async function createBooking(payload) {
  const client = requireSupabase();

  const {
    equipment_id,
    student_id,
    student_name,
    usn,
    department,
    quantity = 1,
    booking_date,
    expected_return_date,
    purpose,
  } = payload;

  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new Error('Requested quantity must be a whole number of at least 1.');
  }
  if (!booking_date || !expected_return_date) {
    throw new Error('Both booking date and expected return date are required.');
  }
  if (expected_return_date < booking_date) {
    throw new Error('Expected return date cannot be earlier than booking date.');
  }
  if (!purpose || purpose.trim().length < 5) {
    throw new Error('Please provide a clear purpose of borrowing (at least 5 characters).');
  }

  const { data, error } = await client
    .from('bookings')
    .insert({
      equipment_id,
      student_id,
      student_name: student_name.trim(),
      usn: usn.trim().toUpperCase(),
      department,
      quantity: qty,
      booking_date,
      expected_return_date,
      purpose: purpose.trim(),
      status: 'Pending',
    })
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, category, location, image_url)
    `
    )
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function getMyBookings(studentId, filters = {}) {
  const client = requireSupabase();
  let query = client
    .from('bookings')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, category, location, image_url, status)
    `
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let results = data || [];
  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter(
      (b) =>
        b.equipment?.name?.toLowerCase().includes(q) ||
        b.equipment?.equipment_code?.toLowerCase().includes(q) ||
        b.purpose?.toLowerCase().includes(q) ||
        b.department?.toLowerCase().includes(q)
    );
  }
  return results;
}

export async function cancelBooking(bookingId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .update({ status: 'Cancelled' })
    .eq('id', bookingId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function getAllBookings(filters = {}) {
  const client = requireSupabase();
  let query = client
    .from('bookings')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, category, location, image_url, total_quantity, available_quantity)
    `
    )
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }
  if (filters.department && filters.department !== 'all') {
    query = query.eq('department', filters.department);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let results = data || [];
  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter(
      (b) =>
        b.student_name?.toLowerCase().includes(q) ||
        b.usn?.toLowerCase().includes(q) ||
        b.equipment?.name?.toLowerCase().includes(q) ||
        b.equipment?.equipment_code?.toLowerCase().includes(q)
    );
  }
  return results;
}

export async function updateBookingStatus(bookingId, status, adminNotes = '', reviewerId = null) {
  const client = requireSupabase();
  const updatePayload = {
    status,
    admin_notes: adminNotes?.trim() || null,
    reviewed_by: reviewerId,
    reviewed_at: new Date().toISOString(),
  };

  if (status === 'Returned') {
    updatePayload.actual_return_date = new Date().toISOString().split('T')[0];
  }

  const { data, error } = await client
    .from('bookings')
    .update(updatePayload)
    .eq('id', bookingId)
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location, image_url)
    `
    )
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function syncOverdueAndReminders() {
  const client = requireSupabase();
  const { error } = await client.rpc('sync_return_reminders_and_overdue');
  if (error) {
    // Non-fatal if user lacks RPC permission or function isn't deployed yet
    console.warn('Reminder sync warning:', error.message);
  }
}
