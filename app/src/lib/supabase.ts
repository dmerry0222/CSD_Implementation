import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Both values are public by design (see .env.example). With either blank, or a malformed URL, the site runs
// without a database and shows built-in placeholder content (the problem is logged to the console).
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

function connect(): SupabaseClient | null {
  if (!url || !key) return null
  try {
    return createClient(url, key)
  } catch (e) {
    console.error('Supabase not connected: check VITE_SUPABASE_URL (should look like https://<project>.supabase.co).', e)
    return null
  }
}

export const supabase = connect()
export const isConnected = supabase !== null
