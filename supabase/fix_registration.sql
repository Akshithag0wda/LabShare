-- =============================================================================
-- LABSHARE - NON-DESTRUCTIVE REGISTRATION TRIGGER & USN CHECK PATCH
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- Does NOT drop tables or delete existing users/records.
-- =============================================================================

-- 1. Safe RPC to check if a Student ID / USN is already registered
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

-- 2. Hardened handle_new_user() trigger function so auth.users insert never fails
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
