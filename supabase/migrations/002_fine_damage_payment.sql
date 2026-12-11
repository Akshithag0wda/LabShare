-- =============================================================================
-- LABSHARE - MIGRATION 002: LATE RETURN FINES, DAMAGE REPORTS & PAYMENTS
-- Safe, additive migration. Does NOT drop tables or delete existing records.
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- =============================================================================

-- =============================================================================
-- 1. LAB SETTINGS (CONFIGURABLE LATE FINE RATE, DEFAULT ₹20/DAY)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.lab_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.lab_settings (key, value)
VALUES ('fine_per_day', '{"amount": 20, "currency": "INR"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_fine_per_day()
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value ->> 'amount')::numeric FROM public.lab_settings WHERE key = 'fine_per_day'),
    20.00
  );
$$;

ALTER TABLE public.lab_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users read lab settings" ON public.lab_settings;
CREATE POLICY "Authenticated users read lab settings"
  ON public.lab_settings FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage lab settings" ON public.lab_settings;
CREATE POLICY "Admins manage lab settings"
  ON public.lab_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =============================================================================
-- 2. ADD FINE TRACKING COLUMNS TO EXISTING BOOKINGS TABLE
-- =============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS fine_per_day NUMERIC(10, 2) NOT NULL DEFAULT 20.00 CHECK (fine_per_day >= 0),
  ADD COLUMN IF NOT EXISTS overdue_days INTEGER NOT NULL DEFAULT 0 CHECK (overdue_days >= 0),
  ADD COLUMN IF NOT EXISTS fine_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (fine_amount >= 0);

-- =============================================================================
-- 3. EXPAND NOTIFICATIONS TYPE CONSTRAINT SAFELY
-- =============================================================================

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check CHECK (
    type IN (
      'booking_submitted',
      'booking_approved',
      'booking_rejected',
      'ready_for_collection',
      'booking_borrowed',
      'upcoming_return',
      'return_due_today',
      'overdue_reminder',
      'equipment_returned',
      'booking_cancelled',
      'late_fine_assessed',
      'damage_report_submitted',
      'damage_report_updated',
      'damage_charge_approved',
      'payment_updated',
      'system'
    )
  );

-- =============================================================================
-- 4. DAMAGE REPORTS TABLE & RLS
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.damage_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  usn TEXT NOT NULL,
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 5),
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (
    status IN ('Pending Review', 'Under Inspection', 'Approved', 'Rejected', 'Resolved')
  ),
  repair_charge NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (repair_charge >= 0),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_damage_reports_student ON public.damage_reports(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_damage_reports_equipment ON public.damage_reports(equipment_id);
CREATE INDEX IF NOT EXISTS idx_damage_reports_status ON public.damage_reports(status);

DROP TRIGGER IF EXISTS trg_damage_reports_updated_at ON public.damage_reports;
CREATE TRIGGER trg_damage_reports_updated_at
  BEFORE UPDATE ON public.damage_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.damage_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students read own damage reports and admins read all" ON public.damage_reports;
CREATE POLICY "Students read own damage reports and admins read all"
  ON public.damage_reports FOR SELECT
  USING (student_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Students submit own damage reports" ON public.damage_reports;
CREATE POLICY "Students submit own damage reports"
  ON public.damage_reports FOR INSERT
  WITH CHECK (
    student_id = auth.uid()
    AND status = 'Pending Review'
    AND repair_charge = 0
  );

DROP POLICY IF EXISTS "Admins manage damage reports" ON public.damage_reports;
CREATE POLICY "Admins manage damage reports"
  ON public.damage_reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete damage reports" ON public.damage_reports;
CREATE POLICY "Admins delete damage reports"
  ON public.damage_reports FOR DELETE
  USING (public.is_admin());

-- =============================================================================
-- 5. PAYMENTS TABLE & RLS (TRACKING FINES & APPROVED DAMAGE CHARGES)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  damage_report_id UUID REFERENCES public.damage_reports(id) ON DELETE SET NULL,
  equipment_id UUID REFERENCES public.equipment(id) ON DELETE SET NULL,
  charge_type TEXT NOT NULL CHECK (charge_type IN ('late_fine', 'damage_charge')),
  description TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid', 'Waived')),
  payment_method TEXT,
  transaction_ref TEXT,
  waiver_reason TEXT,
  admin_notes TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_student ON public.payments(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_type ON public.payments(charge_type);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_booking_fine
  ON public.payments(booking_id)
  WHERE booking_id IS NOT NULL AND charge_type = 'late_fine';
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_damage_charge
  ON public.payments(damage_report_id)
  WHERE damage_report_id IS NOT NULL AND charge_type = 'damage_charge';

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students read own payments and admins read all" ON public.payments;
CREATE POLICY "Students read own payments and admins read all"
  ON public.payments FOR SELECT
  USING (student_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins create payments" ON public.payments;
CREATE POLICY "Admins create payments"
  ON public.payments FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update payments" ON public.payments;
CREATE POLICY "Admins update payments"
  ON public.payments FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete payments" ON public.payments;
CREATE POLICY "Admins delete payments"
  ON public.payments FOR DELETE
  USING (public.is_admin());

-- =============================================================================
-- 6. RECEIPT GENERATOR & FINE / DAMAGE / PAYMENT TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.generate_receipt_number()
RETURNS TEXT
LANGUAGE sql
VOLATILE
AS $$
  SELECT 'REC-' || to_char(NOW(), 'YYYYMMDD') || '-' || UPPER(substr(gen_random_uuid()::text, 1, 6));
$$;

-- Guard damage report inserts/updates & enforce admin-only approval/charges
CREATE OR REPLACE FUNCTION public.validate_damage_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT public.is_admin() THEN
      NEW.status := 'Pending Review';
      NEW.repair_charge := 0.00;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only administrators may review or update damage reports.';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('Approved', 'Rejected', 'Resolved') THEN
      NEW.reviewed_at := COALESCE(NEW.reviewed_at, NOW());
      NEW.reviewed_by := COALESCE(NEW.reviewed_by, auth.uid());
    END IF;
    IF NEW.status = 'Rejected' THEN
      NEW.repair_charge := 0.00;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_damage_report ON public.damage_reports;
CREATE TRIGGER trg_validate_damage_report
  BEFORE INSERT OR UPDATE ON public.damage_reports
  FOR EACH ROW EXECUTE FUNCTION public.validate_damage_report();

-- Side effects for damage reports (notifications + payment creation ONLY after admin approval)
CREATE OR REPLACE FUNCTION public.handle_damage_report_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eq_name TEXT;
  v_admin RECORD;
BEGIN
  SELECT name INTO v_eq_name FROM public.equipment WHERE id = NEW.equipment_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, booking_id, type, title, message)
    VALUES (
      NEW.student_id,
      NEW.booking_id,
      'damage_report_submitted',
      'Damage Report Submitted',
      format('Your damage report for %s has been submitted and is pending lab admin inspection.', COALESCE(v_eq_name, 'equipment'))
    );

    FOR v_admin IN SELECT id FROM public.profiles WHERE role = 'admin' LOOP
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        v_admin.id,
        NEW.booking_id,
        'damage_report_submitted',
        'New Equipment Damage Report',
        format('%s (%s) reported damage on %s.', NEW.student_name, NEW.usn, COALESCE(v_eq_name, 'equipment'))
      );
    END LOOP;

  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'Approved' AND COALESCE(NEW.repair_charge, 0) > 0 AND (OLD.status <> 'Approved' OR OLD.repair_charge IS DISTINCT FROM NEW.repair_charge) THEN
      INSERT INTO public.payments (
        receipt_number, student_id, booking_id, damage_report_id, equipment_id,
        charge_type, description, amount, status
      )
      VALUES (
        public.generate_receipt_number(),
        NEW.student_id,
        NEW.booking_id,
        NEW.id,
        NEW.equipment_id,
        'damage_charge',
        format('Approved repair charge for %s: %s', COALESCE(v_eq_name, 'equipment'), left(NEW.description, 100)),
        NEW.repair_charge,
        'Pending'
      )
      ON CONFLICT (damage_report_id) WHERE damage_report_id IS NOT NULL AND charge_type = 'damage_charge'
      DO UPDATE SET
        amount = EXCLUDED.amount,
        description = EXCLUDED.description
      WHERE public.payments.status = 'Pending';

      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.booking_id,
        'damage_charge_approved',
        'Damage Charge Approved',
        format('Your damage report for %s was approved with a repair charge of ₹%s. Check Fines & Payments for details.', COALESCE(v_eq_name, 'equipment'), NEW.repair_charge)
      );
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.booking_id,
        'damage_report_updated',
        format('Damage Report %s', NEW.status),
        format('Your damage report for %s is now "%s".%s', COALESCE(v_eq_name, 'equipment'), NEW.status, COALESCE(' Note: ' || NEW.admin_notes, ''))
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_damage_report_side_effects ON public.damage_reports;
CREATE TRIGGER trg_damage_report_side_effects
  AFTER INSERT OR UPDATE ON public.damage_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_damage_report_side_effects();

-- Side effects for payments (audit timestamps & student notification)
CREATE OR REPLACE FUNCTION public.validate_and_notify_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'Paid' THEN
        NEW.paid_at := COALESCE(NEW.paid_at, NOW());
        NEW.verified_at := COALESCE(NEW.verified_at, NOW());
        NEW.verified_by := COALESCE(NEW.verified_by, auth.uid());
      ELSIF NEW.status = 'Waived' THEN
        IF NEW.waiver_reason IS NULL OR trim(NEW.waiver_reason) = '' THEN
          RAISE EXCEPTION 'A waiver reason is required when waiving a charge.';
        END IF;
        NEW.verified_at := COALESCE(NEW.verified_at, NOW());
        NEW.verified_by := COALESCE(NEW.verified_by, auth.uid());
      END IF;

      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.booking_id,
        'payment_updated',
        format('Payment %s (%s)', NEW.status, NEW.receipt_number),
        CASE
          WHEN NEW.status = 'Paid' THEN format('Your payment of ₹%s for %s has been verified as Paid. Receipt: %s', NEW.amount, NEW.description, NEW.receipt_number)
          WHEN NEW.status = 'Waived' THEN format('Your charge of ₹%s for %s has been waived. Reason: %s', NEW.amount, NEW.description, NEW.waiver_reason)
          ELSE format('Payment status updated to %s.', NEW.status)
        END
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_notify_payment ON public.payments;
CREATE TRIGGER trg_validate_notify_payment
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.validate_and_notify_payment();

-- =============================================================================
-- 7. UPDATE BOOKING TRIGGERS TO CALCULATE & FREEZE LATE FINES AUTOMATICALLY
-- =============================================================================

CREATE OR REPLACE FUNCTION public.validate_and_guard_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eq public.equipment%ROWTYPE;
  v_overlapping_qty INTEGER;
  v_is_admin BOOLEAN;
  v_rate NUMERIC(10, 2);
BEGIN
  v_is_admin := public.is_admin();
  v_rate := public.get_fine_per_day();

  SELECT * INTO v_eq
  FROM public.equipment
  WHERE id = NEW.equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected equipment does not exist.';
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity < 1 THEN
    RAISE EXCEPTION 'Requested quantity must be at least 1.';
  END IF;

  IF NEW.quantity > v_eq.total_quantity THEN
    RAISE EXCEPTION 'Requested quantity (%) exceeds total inventory (%).', NEW.quantity, v_eq.total_quantity;
  END IF;

  IF NEW.expected_return_date < NEW.booking_date THEN
    RAISE EXCEPTION 'Expected return date cannot be earlier than booking date.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_admin THEN
      NEW.status := 'Pending';
    END IF;

    IF NEW.booking_date < CURRENT_DATE THEN
      RAISE EXCEPTION 'Booking date cannot be in the past.';
    END IF;

    IF v_eq.status <> 'available' OR v_eq.available_quantity <= 0 THEN
      RAISE EXCEPTION 'This equipment is currently unavailable for booking.';
    END IF;

    IF NEW.quantity > v_eq.available_quantity THEN
      RAISE EXCEPTION 'Requested quantity (%) exceeds currently available units (%).', NEW.quantity, v_eq.available_quantity;
    END IF;

    SELECT COALESCE(SUM(b.quantity), 0) INTO v_overlapping_qty
    FROM public.bookings b
    WHERE b.equipment_id = NEW.equipment_id
      AND b.status IN ('Approved', 'Borrowed', 'Overdue')
      AND daterange(b.booking_date, b.expected_return_date, '[]')
       && daterange(NEW.booking_date, NEW.expected_return_date, '[]');

    IF (v_overlapping_qty + NEW.quantity) > v_eq.total_quantity THEN
      RAISE EXCEPTION 'Insufficient units available for the selected date range (% unit(s) remaining).', GREATEST(0, v_eq.total_quantity - v_overlapping_qty);
    END IF;

    NEW.fine_per_day := v_rate;
    NEW.overdue_days := 0;
    NEW.fine_amount := 0.00;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NOT v_is_admin THEN
      IF OLD.student_id <> auth.uid() THEN
        RAISE EXCEPTION 'Permission denied.';
      END IF;
      IF NOT (OLD.status = 'Pending' AND NEW.status = 'Cancelled') THEN
        RAISE EXCEPTION 'Students may only cancel pending bookings.';
      END IF;
    END IF;

    IF NEW.status IN ('Approved', 'Borrowed') AND OLD.status NOT IN ('Approved', 'Borrowed', 'Overdue') THEN
      IF v_eq.status = 'maintenance' THEN
        RAISE EXCEPTION 'Cannot approve booking while equipment is under maintenance.';
      END IF;

      SELECT COALESCE(SUM(b.quantity), 0) INTO v_overlapping_qty
      FROM public.bookings b
      WHERE b.equipment_id = NEW.equipment_id
        AND b.id <> NEW.id
        AND b.status IN ('Approved', 'Borrowed', 'Overdue')
        AND daterange(b.booking_date, b.expected_return_date, '[]')
         && daterange(NEW.booking_date, NEW.expected_return_date, '[]');

      IF (v_overlapping_qty + NEW.quantity) > v_eq.total_quantity THEN
        RAISE EXCEPTION 'Conflict prevented: only % unit(s) free during % to %.',
          GREATEST(0, v_eq.total_quantity - v_overlapping_qty),
          NEW.booking_date,
          NEW.expected_return_date;
      END IF;

      IF NEW.status = 'Approved' THEN
        NEW.fine_per_day := v_rate;
      END IF;
    END IF;

    IF NEW.status = 'Overdue' THEN
      NEW.fine_per_day := COALESCE(NULLIF(NEW.fine_per_day, 0), v_rate);
      NEW.overdue_days := GREATEST(0, CURRENT_DATE - NEW.expected_return_date);
      NEW.fine_amount := NEW.overdue_days * NEW.fine_per_day;
    END IF;

    -- Freeze overdue days & fine permanently when marked Returned
    IF NEW.status = 'Returned' AND OLD.status <> 'Returned' THEN
      IF NEW.actual_return_date IS NULL THEN
        NEW.actual_return_date := CURRENT_DATE;
      END IF;
      NEW.fine_per_day := COALESCE(NULLIF(NEW.fine_per_day, 0), v_rate);
      NEW.overdue_days := GREATEST(0, NEW.actual_return_date - NEW.expected_return_date);
      NEW.fine_amount := NEW.overdue_days * NEW.fine_per_day;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_booking_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eq_name TEXT;
  v_total_qty INTEGER;
  v_reserved_qty INTEGER;
  v_new_avail INTEGER;
  v_cur_status TEXT;
  v_admin RECORD;
  v_existing_fine_amount NUMERIC(10, 2);
BEGIN
  SELECT name, total_quantity, status
  INTO v_eq_name, v_total_qty, v_cur_status
  FROM public.equipment
  WHERE id = NEW.equipment_id;

  SELECT COALESCE(SUM(quantity), 0) INTO v_reserved_qty
  FROM public.bookings
  WHERE equipment_id = NEW.equipment_id
    AND status IN ('Approved', 'Borrowed', 'Overdue');

  v_new_avail := GREATEST(0, v_total_qty - v_reserved_qty);

  UPDATE public.equipment
  SET
    available_quantity = v_new_avail,
    status = CASE
      WHEN v_cur_status = 'maintenance' THEN 'maintenance'
      WHEN v_new_avail = 0 THEN 'unavailable'
      ELSE 'available'
    END
  WHERE id = NEW.equipment_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.equipment_history (equipment_id, booking_id, actor_id, action, previous_status, new_status, notes)
    VALUES (NEW.equipment_id, NEW.id, NEW.student_id, 'booking_requested', NULL, NEW.status, format('Qty %s: %s', NEW.quantity, NEW.purpose));

    INSERT INTO public.notifications (user_id, booking_id, type, title, message)
    VALUES (
      NEW.student_id,
      NEW.id,
      'booking_submitted',
      'Booking Request Submitted',
      format('Your request for %sx %s (%s to %s) has been submitted for admin review.', NEW.quantity, v_eq_name, NEW.booking_date, NEW.expected_return_date)
    );

    FOR v_admin IN SELECT id FROM public.profiles WHERE role = 'admin' LOOP
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        v_admin.id,
        NEW.id,
        'booking_submitted',
        'New Equipment Booking Request',
        format('%s (%s) requested %sx %s from %s to %s.', NEW.student_name, NEW.usn, NEW.quantity, v_eq_name, NEW.booking_date, NEW.expected_return_date)
      );
    END LOOP;

  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.equipment_history (equipment_id, booking_id, actor_id, action, previous_status, new_status, notes)
      VALUES (NEW.equipment_id, NEW.id, auth.uid(), 'status_changed', OLD.status, NEW.status, NEW.admin_notes);

      IF NEW.status = 'Approved' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'ready_for_collection',
          'Booking Approved – Ready for Collection',
          format('Your booking for %sx %s has been approved! Due return date: %s.', NEW.quantity, v_eq_name, NEW.expected_return_date)
        );
      ELSIF NEW.status = 'Rejected' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'booking_rejected',
          'Booking Request Rejected',
          format('Your booking for %sx %s was rejected.%s', NEW.quantity, v_eq_name, COALESCE(' Reason: ' || NEW.admin_notes, ''))
        );
      ELSIF NEW.status = 'Borrowed' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'booking_borrowed',
          'Equipment Checked Out',
          format('%sx %s checked out. Please return it by %s (late fine: ₹%s/day).', NEW.quantity, v_eq_name, NEW.expected_return_date, NEW.fine_per_day)
        );
      ELSIF NEW.status = 'Returned' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'equipment_returned',
          'Equipment Returned Successfully',
          CASE
            WHEN NEW.fine_amount > 0 THEN format('%sx %s returned (%s overdue day(s)). Final late fine: ₹%s.', NEW.quantity, v_eq_name, NEW.overdue_days, NEW.fine_amount)
            ELSE format('Thank you! %sx %s has been returned on time with no fine.', NEW.quantity, v_eq_name)
          END
        );
      ELSIF NEW.status = 'Overdue' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'overdue_reminder',
          'Overdue Equipment Reminder',
          format('%sx %s was due on %s. Current late fine: ₹%s (%s day(s) × ₹%s/day). Please return immediately.', NEW.quantity, v_eq_name, NEW.expected_return_date, NEW.fine_amount, NEW.overdue_days, NEW.fine_per_day)
        );
      ELSIF NEW.status = 'Cancelled' THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'booking_cancelled',
          'Booking Cancelled',
          format('Your booking for %sx %s has been cancelled.', NEW.quantity, v_eq_name)
        );
      END IF;
    END IF;

    -- Automatically create/update late fine payment record when fine_amount > 0
    IF NEW.status IN ('Overdue', 'Returned') AND COALESCE(NEW.fine_amount, 0) > 0 THEN
      SELECT amount INTO v_existing_fine_amount
      FROM public.payments
      WHERE booking_id = NEW.id AND charge_type = 'late_fine';

      INSERT INTO public.payments (
        receipt_number, student_id, booking_id, equipment_id,
        charge_type, description, amount, status
      )
      VALUES (
        public.generate_receipt_number(),
        NEW.student_id,
        NEW.id,
        NEW.equipment_id,
        'late_fine',
        format('Late return fine for %s (%s overdue day(s) × ₹%s/day)', v_eq_name, NEW.overdue_days, NEW.fine_per_day),
        NEW.fine_amount,
        'Pending'
      )
      ON CONFLICT (booking_id) WHERE booking_id IS NOT NULL AND charge_type = 'late_fine'
      DO UPDATE SET
        amount = EXCLUDED.amount,
        description = EXCLUDED.description
      WHERE public.payments.status = 'Pending';

      IF v_existing_fine_amount IS NULL OR v_existing_fine_amount IS DISTINCT FROM NEW.fine_amount THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          NEW.student_id,
          NEW.id,
          'late_fine_assessed',
          'Late Return Fine Assessed',
          format('A late return fine of ₹%s (%s day(s) × ₹%s/day) has been recorded for %s.', NEW.fine_amount, NEW.overdue_days, NEW.fine_per_day, v_eq_name)
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_return_reminders_and_overdue()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
  v_rate NUMERIC(10, 2);
  v_rec RECORD;
BEGIN
  v_rate := public.get_fine_per_day();

  -- 1. Flag newly overdue Borrowed bookings and compute their fines
  UPDATE public.bookings
  SET
    status = 'Overdue',
    fine_per_day = COALESCE(NULLIF(fine_per_day, 0), v_rate),
    overdue_days = GREATEST(0, CURRENT_DATE - expected_return_date),
    fine_amount = GREATEST(0, CURRENT_DATE - expected_return_date) * COALESCE(NULLIF(fine_per_day, 0), v_rate)
  WHERE status = 'Borrowed'
    AND expected_return_date < CURRENT_DATE;
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  -- 2. Refresh daily overdue days & fine amount for still-unreturned Overdue bookings
  UPDATE public.bookings
  SET
    overdue_days = GREATEST(0, CURRENT_DATE - expected_return_date),
    fine_amount = GREATEST(0, CURRENT_DATE - expected_return_date) * COALESCE(NULLIF(fine_per_day, 0), v_rate)
  WHERE status = 'Overdue'
    AND actual_return_date IS NULL
    AND overdue_days IS DISTINCT FROM GREATEST(0, CURRENT_DATE - expected_return_date);

  -- 3. Send due-today or tomorrow reminders
  FOR v_rec IN
    SELECT b.id, b.student_id, b.expected_return_date, e.name AS equipment_name
    FROM public.bookings b
    JOIN public.equipment e ON e.id = b.equipment_id
    WHERE b.status = 'Borrowed'
      AND b.expected_return_date IN (CURRENT_DATE, CURRENT_DATE + 1)
  LOOP
    IF v_rec.expected_return_date = CURRENT_DATE THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.notifications n
        WHERE n.booking_id = v_rec.id
          AND n.type = 'return_due_today'
          AND n.created_at::date = CURRENT_DATE
      ) THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          v_rec.student_id,
          v_rec.id,
          'return_due_today',
          'Return Date Reached Today',
          format('%s is due back today (%s). Please return it to avoid a late fine of ₹%s/day.', v_rec.equipment_name, v_rec.expected_return_date, v_rate)
        );
      END IF;
    ELSE
      IF NOT EXISTS (
        SELECT 1 FROM public.notifications n
        WHERE n.booking_id = v_rec.id
          AND n.type = 'upcoming_return'
          AND n.created_at::date = CURRENT_DATE
      ) THEN
        INSERT INTO public.notifications (user_id, booking_id, type, title, message)
        VALUES (
          v_rec.student_id,
          v_rec.id,
          'upcoming_return',
          'Upcoming Return Reminder',
          format('Reminder: %s is due for return tomorrow (%s).', v_rec.equipment_name, v_rec.expected_return_date)
        );
      END IF;
    END IF;
  END LOOP;

  RETURN v_updated;
END;
$$;

-- =============================================================================
-- 8. REALTIME PUBLICATION FOR NEW TABLES
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'damage_reports'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.damage_reports;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lab_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lab_settings;
  END IF;
END $$;

-- =============================================================================
-- 9. OPTIONAL STORAGE BUCKET FOR DAMAGE REPORT PHOTOS
-- =============================================================================

DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public)
  VALUES ('damage-photos', 'damage-photos', true)
  ON CONFLICT (id) DO NOTHING;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public read damage photos" ON storage.objects;
  CREATE POLICY "Public read damage photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'damage-photos');

  DROP POLICY IF EXISTS "Authenticated upload damage photos" ON storage.objects;
  CREATE POLICY "Authenticated upload damage photos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'damage-photos');
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;
