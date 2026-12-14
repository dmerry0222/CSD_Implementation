import { useQuery } from '@tanstack/react-query'
import { isConnected, supabase } from '../lib/supabase'

/** Editable page text by key (supabase/15_site_text.sql). Empty until that file is run or a row is saved, so pages keep their built-in defaults. */
export function useSiteText() {
  return useQuery({
    queryKey: ['site-text'],
    enabled: isConnected,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase!.from('site_text').select('key,value')
      if (error) return {}   // table not created yet: fall back to the defaults
      return Object.fromEntries((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]))
    },
  })
}
