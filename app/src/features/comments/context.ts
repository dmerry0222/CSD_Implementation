import { useMatch } from 'react-router-dom'
import { useTimelineData, type TimelineData } from '../../hooks/useTimelineData'

/** What a comment is about: a milestone or a workstream, with the trail of names to show ("Workstream › Milestone") and a link to it. */
export interface CommentContext { milestoneId: string | null; workstreamId: string | null; chain: string[]; to: string }

/** Names and link for a comment's milestone / workstream, or null for a general comment (or one about something no longer visible). */
export function contextFor(data: TimelineData | undefined, milestoneId: string | null, workstreamId: string | null): CommentContext | null {
  if (!data) return null
  if (milestoneId) {
    const m = data.milestones.find((x) => x.id === milestoneId)
    if (!m) return null
    const ws = data.workstreams.find((w) => w.id === m.workstream_id)
    return { milestoneId, workstreamId: null, chain: [...(ws ? [ws.name] : []), m.name], to: `/milestone/${m.id}` }
  }
  if (workstreamId) {
    const ws = data.workstreams.find((w) => w.id === workstreamId)
    return ws ? { milestoneId: null, workstreamId, chain: [ws.name], to: `/workstreams/${ws.id}` } : null
  }
  return null
}

/** The comment context of the page being viewed: a milestone page or a workstream page; null everywhere else. */
export function useCommentContext(): CommentContext | null {
  const ms = useMatch('/milestone/:id')
  const ws = useMatch('/workstreams/:id')
  const { data } = useTimelineData()
  return contextFor(data, ms?.params.id ?? null, ms ? null : ws?.params.id ?? null)
}
