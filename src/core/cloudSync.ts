import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppState } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let client: SupabaseClient | null = null;

export function isCloudConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (!isCloudConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

export async function getSignedInUser(): Promise<User | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function signInWithMagicLink(email: string): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel.' };
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Revisa tu correo para abrir el enlace de acceso.' };
}

export async function signInWithGoogle(): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: 'Supabase aún no está configurado.' };
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Redirigiendo a Google…' };
}

export async function signOutCloud(): Promise<void> {
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}

export async function pullCloudState(userId: string): Promise<{ state: AppState; updatedAt: string } | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from('qalam_user_state')
    .select('state_json, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return { state: data.state_json as AppState, updatedAt: data.updated_at as string };
}

export async function pushCloudState(userId: string, state: AppState): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from('qalam_user_state').upsert({
    user_id: userId,
    state_json: state,
    updated_at: new Date().toISOString(),
  });
  return !error;
}
