import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useAuth } from './useAuth'
import { isConnected, supabase } from '../lib/supabase'
import type { Decision, DecisionPerson, LinkRow, Membership, Milestone, MilestoneDependency, Stakeholder, Status, SuccessCriterion, Task, TaskPerson, TimelineEvent, Workstream, WorkstreamPartner } from '../types/db'

/** Everything about a stakeholder except email, which only admins can read (17_stakeholder_email_private.sql). */
export const PEOPLE_COLS = 'id,created_on,last_modified,archived_on,is_archived,is_sample,type,name,title,description,url,is_partner,partner_kind'

export interface TimelineData {
  milestones: Milestone[]
  deps: MilestoneDependency[]
  statuses: Status[]
  /** Active workstreams only. */
  workstreams: Workstream[]
  /** Archived workstreams (admins only: the database shows visitors none). */
  archivedWorkstreams: Workstream[]
  people: Stakeholder[]
  events: TimelineEvent[]
  tasks: Task[]
  decisions: Decision[]
  criteria: SuccessCriterion[]
  links: LinkRow[]
  /** Which offices/units/groups are involved in each workstream. Empty until 07_workstream_architecture.sql has been run. */
  partners: WorkstreamPartner[]
  /** Which units/groups each person belongs to. */
  memberships: Membership[]
  /** Who is responsible for each task and decision/question. */
  taskPeople: TaskPerson[]
  decisionPeople: DecisionPerson[]
}

/** A milestone is public only if it belongs to a workstream that is not archived (the database enforces this for real visitors). */
export function isUnassigned(m: Milestone, workstreams: Workstream[]) {
  return !m.workstream_id || !workstreams.some((w) => w.id === m.workstream_id)
}

/**
 * Everything the timeline shows, fetched once (the data set is small). Archived rows are excluded. Admins also receive the milestones
 * of archived workstreams (and ones with no workstream: "Unassigned"); while previewing as a visitor those and everything attached
 * to them are filtered out here, matching what the database shows a real visitor.
 */
export function useTimelineData() {
  const { isAdmin } = useAuth()
  const select = useCallback((d: TimelineData): TimelineData => {
    if (isAdmin) return d
    const milestones = d.milestones.filter((m) => !isUnassigned(m, d.workstreams))
    const ok = new Set(milestones.map((m) => m.id))
    const keep = <T extends { milestone_id: string | null }>(rows: T[]) => rows.filter((r) => !r.milestone_id || ok.has(r.milestone_id))
    return { ...d, milestones, tasks: keep(d.tasks), decisions: keep(d.decisions), criteria: keep(d.criteria), links: keep(d.links), deps: d.deps.filter((x) => ok.has(x.milestone_id) && ok.has(x.depends_on_id)) }
  }, [isAdmin])
  return useQuery({
    select,
    queryKey: ['timeline'],
    enabled: isConnected,
    queryFn: async (): Promise<TimelineData> => {
      const sb = supabase!
      const live = <T,>(table: string, cols = '*') => sb.from(table).select(cols).is('archived_on', null).then((r) => { if (r.error) throw r.error; return (r.data ?? []) as T[] })
      const [milestones, statuses, workstreams, people, events, tasks, decisions, criteria, links, depsRes] = await Promise.all([
        live<Milestone>('milestones'), live<Status>('statuses'), live<Workstream>('workstreams'), live<Stakeholder>('stakeholders', PEOPLE_COLS),
        live<TimelineEvent>('events'), live<Task>('tasks'), live<Decision>('decisions'), live<SuccessCriterion>('success_criteria'), live<LinkRow>('links'),
        sb.from('milestone_dependencies').select('*'),
      ])
      // Tolerant on purpose: before the 07 migration this table does not exist, and that must not break the timeline.
      const archivedRes = await sb.from('workstreams').select('*').not('archived_on', 'is', null)
      const [taskPeopleRes, decisionPeopleRes] = await Promise.all([sb.from('task_stakeholders').select('*'), sb.from('decision_stakeholders').select('*')])
      const partnersRes = await sb.from('workstream_partners').select('*')
      const membersRes = await sb.from('stakeholder_memberships').select('*')
      if (depsRes.error) throw depsRes.error
      return { milestones, statuses, workstreams, archivedWorkstreams: archivedRes.error ? [] : ((archivedRes.data ?? []) as Workstream[]), people, memberships: membersRes.error ? [] : ((membersRes.data ?? []) as Membership[]), events, tasks, decisions, criteria, links, deps: (depsRes.data ?? []) as MilestoneDependency[], taskPeople: taskPeopleRes.error ? [] : ((taskPeopleRes.data ?? []) as TaskPerson[]), decisionPeople: decisionPeopleRes.error ? [] : ((decisionPeopleRes.data ?? []) as DecisionPerson[]), partners: partnersRes.error ? [] : ((partnersRes.data ?? []) as WorkstreamPartner[]) }
    },
  })
}
