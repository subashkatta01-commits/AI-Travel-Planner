import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// null means "auth disabled" (local dev): the app skips the login screen.
export const supabase = url && key ? createClient(url, key) : null;
