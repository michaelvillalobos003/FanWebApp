import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Schema Reference (when connecting a live Supabase project):
 *
 * create table public.favorites (
 *   id uuid primary key default gen_random_uuid(),
 *   user_id uuid references auth.users not null,
 *   player_id text not null,
 *   created_at timestamptz default now(),
 *   unique(user_id, player_id)
 * );
 *
 * create table public.scouting_notes (
 *   id uuid primary key default gen_random_uuid(),
 *   user_id uuid references auth.users not null,
 *   player_id text not null,
 *   content text not null,
 *   created_at timestamptz default now(),
 *   updated_at timestamptz default now()
 * );
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseUrl.trim().length > 0 && supabaseAnonKey && supabaseAnonKey.trim().length > 0
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!.trim(), supabaseAnonKey!.trim())
  : null;
