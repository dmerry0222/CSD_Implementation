import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Note } from '../types/db'

/** Private notes on a milestone. Only requested for admins; the database also refuses to return them to anyone else. */
export function useMilestoneNotes(milestoneId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['notes', milestoneId],
    enabled: enabled && !!milestoneId && !!supabase,
    queryFn: async (): Promise<Note[]> => {
      const { data, error } = await supabase!.from('notes').select('*').eq('milestone_id', milestoneId!).is('archived_on', null)
        .order('on_date', { ascending: false }).order('created_on', { ascending: false })
      if (error) throw error
      return (data ?? []) as Note[]
    },
  })
}
