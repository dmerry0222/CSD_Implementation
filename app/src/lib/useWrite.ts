import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { showToast } from '../shell/toaster'
import { supabase } from './supabase'

type Result = { error: { message: string } | null }
export type Write = (op: (sb: SupabaseClient) => PromiseLike<Result>) => Promise<boolean>

/**
 * Runs one database write. On failure it shows the database's message (rules like "must be dated after X" come through
 * as written) and returns false; on success it refreshes the timeline and notes data and returns true.
 */
export function useWrite(): Write {
  const qc = useQueryClient()
  return async (op) => {
    if (!supabase) return false
    const { error } = await op(supabase)
    if (error) { showToast({ intent: 'danger', message: error.message, timeout: 6000 }); return false }
    await Promise.all([qc.invalidateQueries({ queryKey: ['timeline'] }), qc.invalidateQueries({ queryKey: ['notes'] }), qc.invalidateQueries({ queryKey: ['comments'] }),
      qc.invalidateQueries({ queryKey: ['site-text'] }), qc.invalidateQueries({ queryKey: ['all-updates'] }), qc.invalidateQueries({ queryKey: ['recent-updates'] })])
    return true
  }
}

/** Inserts one row and returns its new id (or null after showing the database's message if it failed). */
export function useCreate() {
  const qc = useQueryClient()
  return async (table: string, row: Record<string, unknown>): Promise<string | null> => {
    if (!supabase) return null
    const { data, error } = await supabase.from(table).insert(row).select('id').single()
    if (error) { showToast({ intent: 'danger', message: error.message, timeout: 6000 }); return null }
    await qc.invalidateQueries({ queryKey: ['timeline'] })
    return (data as { id: string }).id
  }
}
