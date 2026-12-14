import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isConnected, supabase } from '../lib/supabase'
import type { CommentReply, CommentRow } from '../types/db'
import { useAuth } from './useAuth'

/** Every comment, newest first. Admins also receive hidden (archived) ones; the database decides, the filter is for the preview-as-visitor switch. */
export function useComments() {
  const { isAdmin } = useAuth()
  return useQuery({
    queryKey: ['comments', isAdmin],
    enabled: isConnected,
    queryFn: async (): Promise<CommentRow[]> => {
      const { data, error } = await supabase!.from('comments').select('*').order('created_on', { ascending: false })
      if (error) throw error
      return ((data ?? []) as CommentRow[]).filter((c) => isAdmin || !c.archived_on)
    },
  })
}

/** Public replies by comment id, oldest first. Removed (archived) replies are left out, even for admins. */
export function useCommentReplies() {
  return useQuery({
    queryKey: ['comments', 'replies'],
    enabled: isConnected,
    queryFn: async (): Promise<Map<string, CommentReply[]>> => {
      const { data, error } = await supabase!.from('comment_replies').select('*').is('archived_on', null).order('created_on', { ascending: true })
      if (error) throw error
      const byComment = new Map<string, CommentReply[]>()
      for (const r of (data ?? []) as CommentReply[]) byComment.set(r.comment_id, [...(byComment.get(r.comment_id) ?? []), r])
      return byComment
    },
  })
}

/** Commenters' optional emails by comment id. Only admins can read the table; for anyone else this is empty. */
export function useCommentEmails() {
  const { isAdmin } = useAuth()
  return useQuery({
    queryKey: ['comment-emails', isAdmin],
    enabled: isConnected && isAdmin,
    queryFn: async (): Promise<Map<string, string>> => {
      const { data, error } = await supabase!.from('comment_emails').select('comment_id,email')
      if (error) throw error
      return new Map((data ?? []).map((r: { comment_id: string; email: string }) => [r.comment_id, r.email]))
    },
  })
}

export interface NewComment { body: string; name: string; email: string; milestoneId: string | null; workstreamId: string | null }

/** Adds a comment through the database function (the only door; it checks the input and rate-limits). Resolves to an error message, or null on success. */
export function usePostComment() {
  const qc = useQueryClient()
  return async (c: NewComment): Promise<string | null> => {
    if (!supabase) return 'The site is not connected to a database.'
    const { error } = await supabase.rpc('post_comment', {
      p_body: c.body, p_name: c.name || null, p_email: c.email || null, p_milestone: c.milestoneId, p_workstream: c.workstreamId,
    })
    if (error) return error.message
    await qc.invalidateQueries({ queryKey: ['comments'] })
    return null
  }
}
