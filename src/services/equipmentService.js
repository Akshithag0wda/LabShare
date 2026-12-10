import { requireSupabase } from '../lib/supabase';

function formatDbError(error) {
  const msg = error?.message || 'Database request failed.';
  if (
    error?.code === 'PGRST205' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  ) {
    return new Error(
      'Supabase tables are not initialized yet. Please execute supabase/schema.sql and supabase/seed.sql in your Supabase SQL Editor.'
    );
  }
  return new Error(msg);
}

export async function getDepartments() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('departments')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw formatDbError(error);
  return data || [];
}

export async function getEquipmentList(filters = {}) {
  const client = requireSupabase();
  const {
    search = '',
    category = 'all',
    department = 'all',
    availability = 'all',
    sortBy = 'newest',
  } = filters;

  let query = client.from('equipment').select('*');

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }
  if (department && department !== 'all') {
    query = query.eq('department', department);
  }
  if (availability === 'available') {
    query = query.eq('status', 'available').gt('available_quantity', 0);
  } else if (availability === 'unavailable') {
    query = query.or('status.neq.available,available_quantity.eq.0');
  }

  if (search) {
    const safe = search.replace(/[%_,]/g, '');
    query = query.or(
      `name.ilike.%${safe}%,equipment_code.ilike.%${safe}%,description.ilike.%${safe}%,location.ilike.%${safe}%,category.ilike.%${safe}%`
    );
  }

  switch (sortBy) {
    case 'name_asc':
      query = query.order('name', { ascending: true });
      break;
    case 'name_desc':
      query = query.order('name', { ascending: false });
      break;
    case 'availability':
      query = query.order('available_quantity', { ascending: false });
      break;
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false });
      break;
  }

  const { data, error } = await query;
  if (error) throw formatDbError(error);
  return { data: data || [], isPreview: false };
}

export async function getEquipmentById(id) {
  const client = requireSupabase();
  const { data, error } = await client.from('equipment').select('*').eq('id', id).single();
  if (error) throw formatDbError(error);
  return { data, isPreview: false };
}

export async function createEquipment(payload, userId) {
  const client = requireSupabase();
  const totalQty = Number(payload.total_quantity) || 1;
  const availQty =
    payload.available_quantity !== undefined ? Number(payload.available_quantity) : totalQty;

  if (availQty < 0 || availQty > totalQty) {
    throw new Error('Available quantity must be between 0 and Total quantity.');
  }

  const insertData = {
    equipment_code: payload.equipment_code.trim().toUpperCase(),
    name: payload.name.trim(),
    category: payload.category,
    department: payload.department,
    description: payload.description.trim(),
    borrowing_instructions:
      payload.borrowing_instructions?.trim() ||
      'Inspect instrument before checkout and return clean with all accessories.',
    location: payload.location.trim(),
    image_url: payload.image_url?.trim() || '/images/components-kit.svg',
    total_quantity: totalQty,
    available_quantity: availQty,
    status: payload.status || 'available',
    specifications: payload.specifications || {},
    added_by: userId || null,
  };

  const { data, error } = await client.from('equipment').insert(insertData).select().single();
  if (error) throw formatDbError(error);

  await client.from('equipment_history').insert({
    equipment_id: data.id,
    actor_id: userId || null,
    action: 'equipment_added',
    new_status: data.status,
    notes: `Added ${data.name} (${data.equipment_code})`,
  });

  return data;
}

export async function updateEquipment(id, payload, userId) {
  const client = requireSupabase();
  const totalQty = Number(payload.total_quantity);
  const availQty = Number(payload.available_quantity);

  if (totalQty < 1 || availQty < 0 || availQty > totalQty) {
    throw new Error('Available quantity must be between 0 and Total quantity.');
  }

  const updateData = {
    equipment_code: payload.equipment_code.trim().toUpperCase(),
    name: payload.name.trim(),
    category: payload.category,
    department: payload.department,
    description: payload.description.trim(),
    borrowing_instructions:
      payload.borrowing_instructions?.trim() ||
      'Inspect instrument before checkout and return clean with all accessories.',
    location: payload.location.trim(),
    image_url: payload.image_url?.trim() || '/images/components-kit.svg',
    total_quantity: totalQty,
    available_quantity: availQty,
    status: payload.status,
    specifications: payload.specifications || {},
  };

  const { data, error } = await client
    .from('equipment')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();
  if (error) throw formatDbError(error);

  await client.from('equipment_history').insert({
    equipment_id: id,
    actor_id: userId || null,
    action: 'equipment_updated',
    new_status: data.status,
    notes: 'Updated equipment details or availability',
  });

  return data;
}

export async function deleteEquipment(id) {
  const client = requireSupabase();
  const { error } = await client.from('equipment').delete().eq('id', id);
  if (error) throw formatDbError(error);
}

export async function uploadEquipmentImage(file) {
  const client = requireSupabase();
  const ext = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `equipment/${fileName}`;

  const { error: uploadError } = await client.storage
    .from('equipment-images')
    .upload(filePath, file, { upsert: false });

  if (uploadError) {
    throw new Error(
      `Image upload failed (${uploadError.message}). Ensure the 'equipment-images' storage bucket exists and is public, or paste an image URL directly.`
    );
  }

  const { data } = client.storage.from('equipment-images').getPublicUrl(filePath);
  return data.publicUrl;
}
