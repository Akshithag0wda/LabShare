import { requireSupabase } from '../lib/supabase';

function formatDamageError(error) {
  const msg = error?.message || 'Damage report operation failed.';
  if (error?.code === 'PGRST205' || msg.includes('schema cache')) {
    return new Error(
      'Damage reports table is not initialized yet. Run supabase/migrations/002_fine_damage_payment.sql in your Supabase SQL Editor.'
    );
  }
  return new Error(msg);
}

export async function uploadDamagePhoto(file, studentId) {
  const client = requireSupabase();
  if (!file) throw new Error('Please choose an image file.');
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Damage photo must be smaller than 5 MB.');
  }

  const ext = file.name.split('.').pop();
  const filePath = `damage/${studentId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await client.storage
    .from('damage-photos')
    .upload(filePath, file, { upsert: false });

  if (uploadError) {
    throw new Error(
      `Photo upload failed (${uploadError.message}). Ensure migration 002_fine_damage_payment.sql created the 'damage-photos' bucket, or paste an image URL.`
    );
  }

  const { data } = client.storage.from('damage-photos').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function submitDamageReport(payload) {
  const client = requireSupabase();

  if (!payload.equipment_id) {
    throw new Error('Please select the damaged equipment.');
  }
  if (!payload.description || payload.description.trim().length < 5) {
    throw new Error('Please describe the damage (at least 5 characters).');
  }

  const { data, error } = await client
    .from('damage_reports')
    .insert({
      equipment_id: payload.equipment_id,
      booking_id: payload.booking_id || null,
      student_id: payload.student_id,
      student_name: payload.student_name.trim(),
      usn: payload.usn.trim().toUpperCase(),
      description: payload.description.trim(),
      photo_url: payload.photo_url?.trim() || null,
      status: 'Pending Review',
      repair_charge: 0,
    })
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location, image_url),
      booking:booking_id (id, booking_date, expected_return_date, status)
    `
    )
    .single();

  if (error) throw formatDamageError(error);
  return data;
}

export async function getMyDamageReports(studentId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('damage_reports')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location, image_url),
      booking:booking_id (id, booking_date, expected_return_date, status)
    `
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw formatDamageError(error);
  return data || [];
}

export async function getAllDamageReports(filters = {}) {
  const client = requireSupabase();
  let query = client
    .from('damage_reports')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location, image_url),
      booking:booking_id (id, booking_date, expected_return_date, status)
    `
    )
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) throw formatDamageError(error);

  let results = data || [];
  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter(
      (r) =>
        r.student_name?.toLowerCase().includes(q) ||
        r.usn?.toLowerCase().includes(q) ||
        r.equipment?.name?.toLowerCase().includes(q) ||
        r.equipment?.equipment_code?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q)
    );
  }
  return results;
}

export async function reviewDamageReport(reportId, { status, repair_charge = 0, admin_notes = '', reviewerId }) {
  const client = requireSupabase();
  const charge = Number(repair_charge || 0);

  if (!Number.isFinite(charge) || charge < 0) {
    throw new Error('Repair charge must be 0 or a positive amount.');
  }
  if (status === 'Rejected' && charge > 0) {
    throw new Error('Rejected damage reports cannot carry a repair charge.');
  }

  const { data, error } = await client
    .from('damage_reports')
    .update({
      status,
      repair_charge: status === 'Rejected' ? 0 : charge,
      admin_notes: admin_notes?.trim() || null,
      reviewed_by: reviewerId || null,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', reportId)
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location, image_url)
    `
    )
    .single();

  if (error) throw formatDamageError(error);
  return data;
}
