import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Client pour le frontend (avec RLS) - utilisable côté client et serveur
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

