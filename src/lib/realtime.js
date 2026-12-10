import { supabase } from './supabase';

/**
 * Subscribe to Postgres changes on a Supabase table and return a cleanup function.
 */
export function subscribeToTable({ channelName, table, filter, onChange }) {
  if (!supabase) return () => {};

  const config = {
    event: '*',
    schema: 'public',
    table,
  };
  if (filter) {
    config.filter = filter;
  }

  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', config, (payload) => {
      if (onChange) onChange(payload);
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
