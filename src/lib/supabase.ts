import { createClient } from "@supabase/supabase-js";

// Variables VITE_* uniquement (voir .env.example).
const env = import.meta.env;
const SUPABASE_URL = env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Missing Supabase environment variables.");
}

// Dans un navigateur, supabase-js garde la session dans localStorage avec sa
// clé par défaut (la même qu'avec l'ancien shim : pas de déconnexion forcée).
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
