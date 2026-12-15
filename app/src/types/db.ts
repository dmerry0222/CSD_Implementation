// Row shapes for the tables in supabase/01_schema.sql. Keep in sync by hand (the schema is small).
export interface Base {
  id: string
  created_on: string
  last_modified: string
  archived_on: string | null
  is_archived: boolean
}

/** lead_id is absent until supabase/07_workstream_architecture.sql has been run. */
export interface Workstream extends Base { name: string; description: string; hex_code: string; lucide_icon: string; sort_order: number; lead_id?: string | null }
export interface Membership { person_id: string; group_id: string }
export interface WorkstreamPartner { workstream_id: string; stakeholder_id: string }
export interface Status extends Base { key: string; name: string; hex_code: string; sort_order: number }

export type StakeholderType = 'person' | 'unit' | 'group'
export interface Stakeholder extends Base {
  type: StakeholderType; name: string; title: string | null; email: string | null; description: string
  url: string | null; is_partner: boolean; partner_kind: 'internal' | 'external' | null
}

export interface Milestone extends Base {
  name: string; description: string; workstream_id: string | null; lead_id: string | null
  status_id: string; on_date: string; sort_order: number
  /** Actual completion date; absent until 07_workstream_architecture.sql has been run. */
  completed_on?: string | null
}
export interface MilestoneDependency { milestone_id: string; depends_on_id: string }
export interface SuccessCriterion extends Base {
  milestone_id: string; text: string; is_met: boolean; sort_order: number
  /** Absent until supabase/10_task_dates.sql has been run. */
  description?: string
  /** When it was met; absent until supabase/11_criterion_met_on.sql has been run. */
  met_on?: string | null
}
/** Who is responsible for a task (task_stakeholders) or a decision (decision_stakeholders). */
export interface TaskPerson { task_id: string; stakeholder_id: string }
export interface DecisionPerson { decision_id: string; stakeholder_id: string }

export interface Task extends Base {
  milestone_id: string | null; meeting_id: string | null; name: string; description: string
  due_on: string | null; is_complete: boolean; completed_on: string | null
}
export interface Decision extends Base {
  milestone_id: string | null; meeting_id: string | null; name: string; description: string
  raised_on: string | null; is_decided: boolean; decided_on: string | null; outcome: string; submitted_by: string | null
}
export interface Meeting extends Base { name: string; description: string; on_date: string }
export interface Note extends Base {
  name: string; description: string; on_date: string; is_update: boolean
  workstream_id: string | null; milestone_id: string | null; meeting_id: string | null; task_id: string | null; decision_id: string | null
}
export interface LinkRow extends Base {
  title: string; url: string; kind: 'file' | 'link'
  workstream_id: string | null; milestone_id: string | null; meeting_id: string | null; note_id: string | null
}
export interface TimelineEvent extends Base { name: string; description: string; on_date: string; url: string | null }

/** A public comment (supabase/12_comments.sql). The commenter's email is never in this row; admins read it from comment_emails. */
export interface CommentRow extends Base {
  body: string; display_name: string | null; milestone_id: string | null; workstream_id: string | null
}
/** One public reply to a comment (supabase/14_comment_replies.sql); a comment can have several. */
export interface CommentReply extends Base { comment_id: string; body: string }

export type SubmissionKind = 'story' | 'comment'
export interface SubmissionInsert {
  kind: SubmissionKind; workstream_id?: string | null; email: string; body: string; details?: Record<string, unknown>
}
