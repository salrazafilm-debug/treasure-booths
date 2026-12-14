import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, backendReady } from '../lib/backend.js';

// Supabase client for the admin area (signed-in admin; Row Level Security does the rest).
export const supabase = backendReady()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

// Calls the admin-only "send-booking-email" Edge Function and returns its JSON.
export async function callAdminFunction(body) {
  const { data, error } = await supabase.functions.invoke('send-booking-email', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep the generic message */ }
    throw new Error(msg);
  }
  return data;
}

export const contractLink = (token) => `${window.location.origin}/contract/#${token}`;
