-- =============================================================================
-- LABSHARE - SMART LAB EQUIPMENT SHARING SYSTEM
-- Complete PostgreSQL & Supabase Schema, Triggers, RLS Policies & Realtime
-- Team: LabVengers
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- 1.1 Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  building TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  usn TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 Equipment
CREATE TABLE IF NOT EXISTS public.equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL REFERENCES public.departments(name) ON UPDATE CASCADE,
  description TEXT NOT NULL,
  borrowing_instructions TEXT NOT NULL DEFAULT 'Inspect instrument before checkout. Return clean with all probes, cables, and accessories in the original case.',
  location TEXT NOT NULL,
  image_url TEXT NOT NULL DEFAULT '/images/components-kit.svg',
  total_quantity INTEGER NOT NULL DEFAULT 1 CHECK (total_quantity >= 1),
  available_quantity INTEGER NOT NULL DEFAULT 1 CHECK (available_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'unavailable', 'maintenance')),
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  added_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_available_lte_total CHECK (available_quantity <= total_quantity)
);

-- 1.4 Bookings (supports quantity-based reservations)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  usn TEXT NOT NULL,
  department TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  booking_date DATE NOT NULL,
  expected_return_date DATE NOT NULL,
  actual_return_date DATE,
  purpose TEXT NOT NULL CHECK (char_length(trim(purpose)) >= 5),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Approved', 'Rejected', 'Borrowed', 'Returned', 'Cancelled', 'Overdue')
  ),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_valid_booking_dates CHECK (expected_return_date >= booking_date)
);

-- 1.5 Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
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
      'system'
    )
  ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 Equipment History (Audit Log)
CREATE TABLE IF NOT EXISTS public.equipment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe idempotent column additions if upgrading an existing database
ALTER TABLE public.equipment
  ADD COLUMN IF NOT EXISTS borrowing_instructions TEXT NOT NULL DEFAULT 'Inspect instrument before checkout. Return clean with all probes, cables, and accessories in the original case.';
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1);

-- =============================================================================
-- 2. INDEXES
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_department ON public.profiles(department);
CREATE INDEX IF NOT EXISTS idx_profiles_usn ON public.profiles(usn);

CREATE INDEX IF NOT EXISTS idx_equipment_department ON public.equipment(department);
CREATE INDEX IF NOT EXISTS idx_equipment_category ON public.equipment(category);
CREATE INDEX IF NOT EXISTS idx_equipment_status ON public.equipment(status);
CREATE INDEX IF NOT EXISTS idx_equipment_created_at ON public.equipment(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_student_id ON public.bookings(student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_equipment_id ON public.bookings(equipment_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON public.bookings(equipment_id, booking_date, expected_return_date);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON public.bookings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_equipment_history_equipment ON public.equipment_history(equipment_id, created_at DESC);

-- =============================================================================
-- 3. HELPER FUNCTIONS & SECURITY TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_equipment_updated_at ON public.equipment;
CREATE TRIGGER trg_equipment_updated_at
  BEFORE UPDATE ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Prevent students from escalating their own role via API while allowing SQL Editor administration
CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND (
       current_user NOT IN ('postgres', 'supabase_admin')
       OR COALESCE(current_setting('request.jwt.claim.role', true), '') IN ('anon', 'authenticated')
     )
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Permission denied: only administrators may change user roles.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role ON public.profiles;
CREATE TRIGGER trg_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- Public helper to check USN availability cleanly before calling auth.signUp
CREATE OR REPLACE FUNCTION public.is_usn_available(p_usn TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE UPPER(usn) = UPPER(trim(p_usn))
  );
$$;

REVOKE ALL ON FUNCTION public.is_usn_available(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_usn_available(TEXT) TO anon, authenticated;

-- Auto-create student profile on signup (always defaults role to 'student' and avoids unique constraint crashes)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_usn TEXT;
  v_email TEXT;
  v_department TEXT;
BEGIN
  v_email := LOWER(COALESCE(NULLIF(trim(NEW.email), ''), NEW.raw_user_meta_data ->> 'email', NEW.id::text || '@labshare.local'));
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(v_email, '@', 1));
  v_usn := UPPER(COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'usn'), ''), 'STU-' || substr(NEW.id::text, 1, 8)));
  v_department := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'department'), ''), 'Computer Science');

  IF EXISTS (SELECT 1 FROM public.profiles WHERE UPPER(usn) = v_usn AND id <> NEW.id) THEN
    v_usn := v_usn || '-' || UPPER(substr(NEW.id::text, 1, 4));
  END IF;

  INSERT INTO public.profiles (id, full_name, usn, email, department, role)
  VALUES (NEW.id, v_full_name, v_usn, v_email, v_department, 'student')
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    department = EXCLUDED.department,
    email = EXCLUDED.email;

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    INSERT INTO public.profiles (id, full_name, usn, email, department, role)
    VALUES (
      NEW.id,
      v_full_name,
      'STU-' || UPPER(substr(NEW.id::text, 1, 8)),
      NEW.id::text || '+' || v_email,
      v_department,
      'student'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO postgres, service_role;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 4. DOUBLE-BOOKING & QUANTITY PREVENTION + INVENTORY SYNC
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
BEGIN
  v_is_admin := public.is_admin();

  -- Row-level lock on equipment serializes concurrent booking attempts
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
    END IF;

    IF NEW.status = 'Returned' AND OLD.status <> 'Returned' AND NEW.actual_return_date IS NULL THEN
      NEW.actual_return_date := CURRENT_DATE;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_booking ON public.bookings;
CREATE TRIGGER trg_validate_booking
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.validate_and_guard_booking();

-- Sync equipment availability (reserves stock on Approved, Borrowed, Overdue; restores on Returned/Rejected/Cancelled)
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

  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.equipment_history (equipment_id, booking_id, actor_id, action, previous_status, new_status, notes)
    VALUES (NEW.equipment_id, NEW.id, auth.uid(), 'status_changed', OLD.status, NEW.status, NEW.admin_notes);

    IF NEW.status = 'Approved' THEN
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.id,
        'ready_for_collection',
        'Booking Approved – Ready for Collection',
        format('Your booking for %sx %s has been approved! Please collect it from the lab on %s.', NEW.quantity, v_eq_name, NEW.booking_date)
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
        format('%sx %s checked out. Please return it by %s.', NEW.quantity, v_eq_name, NEW.expected_return_date)
      );
    ELSIF NEW.status = 'Returned' THEN
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.id,
        'equipment_returned',
        'Equipment Returned Successfully',
        format('Thank you! %sx %s has been checked in and returned.', NEW.quantity, v_eq_name)
      );
    ELSIF NEW.status = 'Overdue' THEN
      INSERT INTO public.notifications (user_id, booking_id, type, title, message)
      VALUES (
        NEW.student_id,
        NEW.id,
        'overdue_reminder',
        'Overdue Equipment Reminder',
        format('%sx %s was due on %s. Please return it to the laboratory immediately.', NEW.quantity, v_eq_name, NEW.expected_return_date)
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

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_side_effects ON public.bookings;
CREATE TRIGGER trg_booking_side_effects
  AFTER INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.handle_booking_side_effects();

CREATE OR REPLACE FUNCTION public.sync_return_reminders_and_overdue()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
  v_rec RECORD;
BEGIN
  UPDATE public.bookings
  SET status = 'Overdue'
  WHERE status = 'Borrowed'
    AND expected_return_date < CURRENT_DATE;
  GET DIAGNOSTICS v_updated = ROW_COUNT;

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
          format('%s is due back today (%s). Please return it before lab closing.', v_rec.equipment_name, v_rec.expected_return_date)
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
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Departments readable by all" ON public.departments;
CREATE POLICY "Departments readable by all"
  ON public.departments FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage departments" ON public.departments;
CREATE POLICY "Admins manage departments"
  ON public.departments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users view own profile or admins view all" ON public.profiles;
CREATE POLICY "Users view own profile or admins view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'student');

DROP POLICY IF EXISTS "Users update own profile or admins update all" ON public.profiles;
CREATE POLICY "Users update own profile or admins update all"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Equipment readable by all" ON public.equipment;
CREATE POLICY "Equipment readable by all"
  ON public.equipment FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins insert equipment" ON public.equipment;
CREATE POLICY "Admins insert equipment"
  ON public.equipment FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update equipment" ON public.equipment;
CREATE POLICY "Admins update equipment"
  ON public.equipment FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete equipment" ON public.equipment;
CREATE POLICY "Admins delete equipment"
  ON public.equipment FOR DELETE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Students read own bookings and admins read all" ON public.bookings;
CREATE POLICY "Students read own bookings and admins read all"
  ON public.bookings FOR SELECT
  USING (student_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Students create own pending bookings" ON public.bookings;
CREATE POLICY "Students create own pending bookings"
  ON public.bookings FOR INSERT
  WITH CHECK (student_id = auth.uid() AND status = 'Pending');

DROP POLICY IF EXISTS "Students cancel own pending bookings or admins update any" ON public.bookings;
CREATE POLICY "Students cancel own pending bookings or admins update any"
  ON public.bookings FOR UPDATE
  USING (
    (student_id = auth.uid() AND status = 'Pending')
    OR public.is_admin()
  )
  WITH CHECK (
    (student_id = auth.uid() AND status = 'Cancelled')
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Admins delete bookings" ON public.bookings;
CREATE POLICY "Admins delete bookings"
  ON public.bookings FOR DELETE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins create notifications" ON public.notifications;
CREATE POLICY "Admins create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Authorized users read equipment history" ON public.equipment_history;
CREATE POLICY "Authorized users read equipment history"
  ON public.equipment_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = equipment_history.booking_id
        AND b.student_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins insert equipment history" ON public.equipment_history;
CREATE POLICY "Admins insert equipment history"
  ON public.equipment_history FOR INSERT
  WITH CHECK (public.is_admin());

-- =============================================================================
-- 6. SUPABASE REALTIME PUBLICATION
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'equipment'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.equipment;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
