import { requireSupabase } from '../lib/supabase.js';
import { calculateBookingOverdue, DEFAULT_FINE_PER_DAY } from '../lib/fineCalculator.js';

export { calculateBookingOverdue, DEFAULT_FINE_PER_DAY };

export async function getFinePerDay() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('lab_settings')
    .select('value')
    .eq('key', 'fine_per_day')
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
      return DEFAULT_FINE_PER_DAY;
    }
    throw new Error(error.message);
  }

  const parsed = Number(data?.value?.amount);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_FINE_PER_DAY;
}

export async function updateFinePerDay(amount, adminId) {
  const client = requireSupabase();
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 0) {
    throw new Error('Fine per day must be a valid non-negative number.');
  }

  const { data, error } = await client
    .from('lab_settings')
    .upsert(
      {
        key: 'fine_per_day',
        value: { amount: numericAmount, currency: 'INR' },
        updated_by: adminId || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    )
    .select()
    .single();

  if (error) throw new Error(error.message);
  return Number(data?.value?.amount ?? numericAmount);
}
