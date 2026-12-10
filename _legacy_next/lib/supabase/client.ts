import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/supabase/database.types'
import { getSupabaseEnv } from '@/lib/supabase/config'

export function createClient() {
  const { url, anonKey } = getSupabaseEnv()
  return createBrowserClient<Database>(url, anonKey, {
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
  })
}
