import { useQuery } from '@tanstack/react-query'
import { isConnected, supabase } from '../lib/supabase'
import type { Note } from '../types/db'

export type UpdateItem = Pick<Note, 'id' | 'name' | 'description' | 'on_date'>

/** Placeholders shown until the database is connected (or while it has no updates). */
const FALLBACK: UpdateItem[] = [
  { id: 'p1', name: 'Placeholder', on_date: '2026-12-12', description: 'Placeholder text standing in for the newest status update. Once the database is connected, the newest notes flagged as updates appear here. Long updates are cut off after four lines with a "Read more" link, and this sentence keeps going so you can see that happen, with a little more text on the end to make sure it runs past four lines.' },
  { id: 'p2', name: 'Placeholder', on_date: '2026-11-20', description: 'A shorter placeholder update.' },
  { id: 'p3', name: 'Placeholder', on_date: '2026-10-30', description: 'Another short placeholder update.' },
]

/** The newest updates (notes flagged is_update), newest first. */
export function useRecentUpdates(limit = 3) {
  return useQuery({
    queryKey: ['recent-updates', limit],
    queryFn: async (): Promise<UpdateItem[]> => {
      if (!isConnected || !supabase) return FALLBACK.slice(0, limit)
      const { data, error } = await supabase
        .from('notes').select('id,name,description,on_date')
        .eq('is_update', true).is('archived_on', null)
        .order('on_date', { ascending: false }).order('created_on', { ascending: false }).limit(limit)
      if (error) throw error
      return data?.length ? (data as UpdateItem[]) : FALLBACK.slice(0, limit)
    },
  })
}

/** Every public update (notes flagged is_update), newest first. Unlike useRecentUpdates it never substitutes placeholders. */
export function useAllUpdates() {
  return useQuery({
    queryKey: ['all-updates'],
    enabled: isConnected,
    queryFn: async (): Promise<UpdateItem[]> => {
      const { data, error } = await supabase!
        .from('notes').select('id,name,description,on_date')
        .eq('is_update', true).is('archived_on', null)
        .order('on_date', { ascending: false }).order('created_on', { ascending: false })
      if (error) throw error
      return (data ?? []) as UpdateItem[]
    },
  })
}
