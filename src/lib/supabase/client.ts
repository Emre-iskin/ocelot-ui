import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn("Supabase credentials not configured in .env");
}

export const supabase = createClient(
    supabaseUrl || "https://placeholder.supabase.co",
    supabaseAnonKey || "placeholder",
);

// Cached session — populated by onAuthStateChange, avoids getSession() hangs
let _cachedSession: any = null;

export function setCachedSession(session: any) {
    _cachedSession = session;
}

export function getCachedSession(): any {
    return _cachedSession;
}
