-- =============================================================================
-- LABSHARE - SECURE FIRST ADMIN ACCOUNT SETUP (admin@gmail.com)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- AFTER creating admin@gmail.com in Authentication -> Users -> Add user.
-- Does NOT delete tables, disable RLS, or remove existing users/data.
-- =============================================================================

-- 1. Ensure protect_profile_role() allows Supabase SQL Editor (postgres)
--    to assign the initial admin role while strictly blocking API students
--    from escalating their own role.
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

-- 2. Create or promote the profile for admin@gmail.com from auth.users.
INSERT INTO public.profiles (id, full_name, usn, email, department, role)
SELECT
  u.id,
  COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'Lab Administrator'),
  'ADMIN-' || UPPER(substr(u.id::text, 1, 6)),
  LOWER(u.email),
  'Computer Science',
  'admin'
FROM auth.users u
WHERE LOWER(u.email) = LOWER('admin@gmail.com')
ON CONFLICT (id) DO UPDATE
SET
  role = 'admin',
  email = LOWER(EXCLUDED.email),
  full_name = CASE
    WHEN public.profiles.full_name IS NULL
      OR trim(public.profiles.full_name) = ''
      OR LOWER(trim(public.profiles.full_name)) = 'admin'
    THEN 'Lab Administrator'
    ELSE public.profiles.full_name
  END;

-- 3. Verify the admin profile exists with role = 'admin':
SELECT id, full_name, usn, email, department, role
FROM public.profiles
WHERE LOWER(email) = LOWER('admin@gmail.com');
