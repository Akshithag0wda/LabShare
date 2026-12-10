import { requireSupabase } from '../lib/supabase';

export async function getMyNotifications(userId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

export async function getUnreadNotificationCount(userId) {
  const client = requireSupabase();
  const { count, error } = await client
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) throw new Error(error.message);
  return count || 0;
}

export async function markNotificationRead(notificationId) {
  const client = requireSupabase();
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId) {
  const client = requireSupabase();
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) throw new Error(error.message);
}

export async function sendCustomNotification({ user_id, booking_id = null, type = 'system', title, message }) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .insert({ user_id, booking_id, type, title, message })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}
