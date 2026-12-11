import { requireSupabase } from '../lib/supabase';

export async function getAdminStats() {
  const client = requireSupabase();

  const [eqRes, bookingsRes, studentsRes, damageRes, paymentsRes] = await Promise.all([
    client.from('equipment').select('id, status, total_quantity, available_quantity'),
    client.from('bookings').select('id, status, expected_return_date, fine_per_day, overdue_days, fine_amount'),
    client.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    client.from('damage_reports').select('id, status'),
    client.from('payments').select('id, charge_type, amount, status'),
  ]);

  if (eqRes.error) throw new Error(eqRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);
  if (studentsRes.error) throw new Error(studentsRes.error.message);

  const equipment = eqRes.data || [];
  const bookings = bookingsRes.data || [];
  const damageReports = damageRes.error ? [] : damageRes.data || [];
  const payments = paymentsRes.error ? [] : paymentsRes.data || [];
  const migrationRequired = Boolean(damageRes.error || paymentsRes.error);

  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const paidPayments = payments.filter((p) => p.status === 'Paid');
  const pendingLateFines = pendingPayments
    .filter((p) => p.charge_type === 'late_fine')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return {
    totalEquipment: equipment.length,
    availableEquipment: equipment.filter((e) => e.status === 'available' && e.available_quantity > 0).length,
    borrowedBookings: bookings.filter((b) => b.status === 'Borrowed').length,
    pendingRequests: bookings.filter((b) => b.status === 'Pending').length,
    totalStudents: studentsRes.count || 0,
    overdueEquipment: bookings.filter((b) => b.status === 'Overdue').length,
    totalPendingFines: pendingLateFines,
    pendingDamageReports: damageReports.filter((r) =>
      ['Pending Review', 'Under Inspection'].includes(r.status)
    ).length,
    pendingPaymentsCount: pendingPayments.length,
    pendingPaymentsTotal: pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    totalCollectedPayments: paidPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    migrationRequired,
  };
}

export async function getAllStudents(search = '') {
  const client = requireSupabase();
  const { data: students, error } = await client
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);

  const { data: bookings, error: bookingsErr } = await client
    .from('bookings')
    .select('id, student_id, status');
  if (bookingsErr) throw new Error(bookingsErr.message);

  const countMap = {};
  (bookings || []).forEach((b) => {
    if (!countMap[b.student_id]) {
      countMap[b.student_id] = { total: 0, active: 0, overdue: 0 };
    }
    countMap[b.student_id].total += 1;
    if (['Pending', 'Approved', 'Borrowed'].includes(b.status)) {
      countMap[b.student_id].active += 1;
    }
    if (b.status === 'Overdue') {
      countMap[b.student_id].overdue += 1;
    }
  });

  let enriched = (students || []).map((s) => ({
    ...s,
    bookingStats: countMap[s.id] || { total: 0, active: 0, overdue: 0 },
  }));

  if (search) {
    const q = search.toLowerCase();
    enriched = enriched.filter(
      (s) =>
        s.full_name?.toLowerCase().includes(q) ||
        s.usn?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.department?.toLowerCase().includes(q)
    );
  }

  return enriched;
}

export async function getStudentBookingHistory(studentId) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .select(
      `
      *,
      equipment:equipment_id (id, name, equipment_code, department, location)
    `
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

export async function getReportsData() {
  const client = requireSupabase();

  const [eqRes, bookingsRes, historyRes] = await Promise.all([
    client.from('equipment').select('*').order('department'),
    client
      .from('bookings')
      .select('*, equipment:equipment_id (id, name, equipment_code, department)')
      .order('created_at', { ascending: false }),
    client
      .from('equipment_history')
      .select('*, equipment:equipment_id (name, equipment_code)')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  if (eqRes.error) throw new Error(eqRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);
  if (historyRes.error) throw new Error(historyRes.error.message);

  const equipment = eqRes.data || [];
  const bookings = bookingsRes.data || [];

  const deptMap = {};
  equipment.forEach((eq) => {
    if (!deptMap[eq.department]) {
      deptMap[eq.department] = {
        department: eq.department,
        itemsCount: 0,
        totalUnits: 0,
        availableUnits: 0,
      };
    }
    deptMap[eq.department].itemsCount += 1;
    deptMap[eq.department].totalUnits += eq.total_quantity;
    deptMap[eq.department].availableUnits += eq.available_quantity;
  });

  const usageMap = {};
  bookings.forEach((b) => {
    const eqId = b.equipment_id;
    if (!usageMap[eqId]) {
      usageMap[eqId] = {
        id: eqId,
        name: b.equipment?.name || 'Unknown',
        code: b.equipment?.equipment_code || '—',
        department: b.equipment?.department || b.department,
        totalBookings: 0,
        completedReturns: 0,
        activeOrOverdue: 0,
      };
    }
    usageMap[eqId].totalBookings += 1;
    if (b.status === 'Returned') usageMap[eqId].completedReturns += 1;
    if (['Borrowed', 'Overdue', 'Approved'].includes(b.status)) {
      usageMap[eqId].activeOrOverdue += 1;
    }
  });

  return {
    departmentStats: Object.values(deptMap).sort((a, b) => b.totalUnits - a.totalUnits),
    equipmentUsage: Object.values(usageMap).sort((a, b) => b.totalBookings - a.totalBookings),
    overdueBookings: bookings.filter((b) => b.status === 'Overdue'),
    bookingHistory: bookings,
    recentAuditLogs: historyRes.data || [],
  };
}
