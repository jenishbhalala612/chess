import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

const GUEST_SESSION_KEY = 'chess_l2_guest_session_v1';
const GUEST_NAME_KEY = 'chess_l2_guest_name_v1';

export function getOrCreateGuestIdentity(): { sessionId: string; name: string } {
  try {
    let sessionId = localStorage.getItem(GUEST_SESSION_KEY);
    if (!sessionId) {
      sessionId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `guest-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(GUEST_SESSION_KEY, sessionId);
    }

    let name = localStorage.getItem(GUEST_NAME_KEY);
    if (!name) {
      const digits = Math.floor(1000 + Math.random() * 9000);
      name = `Guest_${digits}`;
      localStorage.setItem(GUEST_NAME_KEY, name);
    }

    return { sessionId, name };
  } catch {
    return { sessionId: 'guest-session', name: 'Guest_1000' };
  }
}
