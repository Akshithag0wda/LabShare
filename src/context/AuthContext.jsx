import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import { syncOverdueAndReminders } from '../services/bookingService';

const AuthContext = createContext(null);

function formatAuthError(error, fallback) {
  const msg = error?.message || fallback;
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Login requires Email Confirmation to be turned off in Supabase Dashboard (Authentication → Providers → Email → Confirm email).';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Please log in.';
  }
  if (lower.includes('rate limit')) {
    return 'Too many email requests in a short time. Turn off "Confirm email" in Supabase Dashboard or wait a few minutes and try again.';
  }
  if (lower.includes('database error saving new user')) {
    return 'Database error saving new user. Please run supabase/fix_registration.sql in Supabase SQL Editor and ensure this USN is not already registered.';
  }
  return msg;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userObjOrId) => {
    const userId = typeof userObjOrId === 'string' ? userObjOrId : userObjOrId?.id;
    const authUser = typeof userObjOrId === 'object' ? userObjOrId : null;

    if (!supabase || !userId) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user profile:', error.message);
      setProfile(null);
      return null;
    }

    if (!data && authUser) {
      // Self-heal if an authenticated user exists without a profile row
      const meta = authUser.user_metadata || {};
      const fallbackUsn = (meta.usn || `STU-${userId.slice(0, 8)}`).toUpperCase();
      const { data: created, error: insertErr } = await supabase
        .from('profiles')
        .insert({
          id: userId,
          full_name: meta.full_name || authUser.email?.split('@')[0] || 'Student',
          usn: fallbackUsn,
          email: (authUser.email || '').toLowerCase(),
          department: meta.department || 'Computer Science',
          role: 'student',
        })
        .select()
        .maybeSingle();

      if (!insertErr && created) {
        setProfile(created);
        return created;
      }
    }

    setProfile(data || null);
    return data || null;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;

    async function initSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!isMounted) return;
        const currentUser = session?.user ?? null;
        setUser(currentUser);

        if (currentUser) {
          await fetchProfile(currentUser);
          await syncOverdueAndReminders();
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!isMounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        await fetchProfile(nextUser);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const registerStudent = async ({ fullName, usn, email, department, password }) => {
    const client = requireSupabase();
    const cleanFullName = fullName.trim();
    const cleanUsn = usn.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    // Check USN uniqueness cleanly before invoking auth.signUp
    const { data: usnFree, error: usnCheckErr } = await client.rpc('is_usn_available', {
      p_usn: cleanUsn,
    });
    if (!usnCheckErr && usnFree === false) {
      throw new Error(`Student ID / USN "${cleanUsn}" is already registered.`);
    }

    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanFullName,
          usn: cleanUsn,
          department,
        },
      },
    });

    if (error) {
      throw new Error(formatAuthError(error, 'Registration failed. Please try again.'));
    }

    // Load profile created by handle_new_user() trigger without redundant upsert
    if (data.user && data.session) {
      await fetchProfile(data.user);
    }

    return data;
  };

  const login = async ({ email, password }) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) throw new Error(formatAuthError(error, 'Unable to sign in. Please try again.'));

    const loadedProfile = await fetchProfile(data.user);
    await syncOverdueAndReminders();
    return { user: data.user, profile: loadedProfile };
  };

  const logout = async () => {
    if (!supabase) {
      setUser(null);
      setProfile(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    setUser(null);
    setProfile(null);
  };

  const requestPasswordReset = async (email) => {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw new Error(formatAuthError(error, 'Unable to send reset link.'));
  };

  const updatePassword = async (newPassword) => {
    const client = requireSupabase();
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw new Error(formatAuthError(error, 'Unable to update password.'));
  };

  const updateProfile = async (updates) => {
    const client = requireSupabase();
    if (!user) throw new Error('You must be logged in to update your profile.');

    const { data, error } = await client
      .from('profiles')
      .update({
        full_name: updates.full_name.trim(),
        department: updates.department,
        phone: updates.phone?.trim() || null,
      })
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    setProfile(data);
    return data;
  };

  const value = {
    user,
    profile,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: profile?.role === 'admin',
    isSupabaseConfigured,
    registerStudent,
    login,
    logout,
    requestPasswordReset,
    updatePassword,
    updateProfile,
    refreshProfile: () => (user ? fetchProfile(user) : null),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
