import { useState, type ReactNode, type Ref } from 'react'
import { Button } from '@blueprintjs/core'
import { longDate } from '../../lib/timeline/dates'
import { WorkstreamIcon } from '../../components/WorkstreamIcon'
import { ItemDialog, type ItemRef } from '../milestone/ItemDialog'
import type { TimelineData } from '../../hooks/useTimelineData'
import type { Write } from '../../lib/useWrite'
import type { Decision, LinkRow, Milestone, Stakeholder, Status, SuccessCriterion, Task, Workstream } from '../../types/db'
import { CloseButton, Collapsible, RelationRow, StatusPill } from './Pieces'

interface Props {
  m: Milestone
  ws: Workstream | undefined
  status: Status | undefined
  statusById: Map<string, Status>
  lead: Stakeholder | undefined
  deps: Milestone[]
  reqs: Milestone[]
  criteria: SuccessCriterion[]
  tasks: Task[]
  decisions: Decision[]
  links: LinkRow[]
  depRef: Ref<HTMLDivElement>
  onFocus: (id: string) => void
  onClose: () => void
  onOpenDetails: () => void
  /** Everything the item dialog needs (its rows open it, as on the milestone page). */
  data: TimelineData
  editable: boolean
  write: Write
}

/** The spotlight: "Depends on" card above, the milestone's own card, "Required for" card below. */
export function FocusPanel({ m, ws, status, statusById, lead, deps, reqs, criteria, tasks, decisions, links, depRef, onFocus, onClose, onOpenDetails, data, editable, write }: Props) {
  const [openItem, setOpenItem] = useState<ItemRef | null>(null)
  const open = decisions.filter((d) => !d.is_decided)
  const decided = decisions.filter((d) => d.is_decided)
  const metCount = criteria.filter((c) => c.is_met).length
  const doneCount = tasks.filter((t) => t.is_complete).length

  return (
    <>
      {deps.length > 0 && (
        <div className="tl-rel-card is-above" ref={depRef}>
          <div className="tl-rel-title">Depends on</div>
          {deps.map((d) => <RelationRow key={d.id} m={d} status={statusById.get(d.status_id)} dir="up" onFocus={onFocus} />)}
        </div>
      )}

      <div className="tl-card tl-fcard" role="region" aria-label={m.name}>
        <div className="tl-fhead">
          <h3>{m.name}</h3>
          <CloseButton onClick={onClose} label="Close focus" />
        </div>
        {ws && <div className="tl-fws"><WorkstreamIcon name={ws.lucide_icon} hex={ws.hex_code} /><span>{ws.name}</span></div>}
        <div className="tl-fmeta">
          <span>{status?.key === 'complete' && m.completed_on ? `Completed ${longDate(m.completed_on)}` : longDate(m.on_date)}</span>
          <StatusPill status={status} />
        </div>
        <div className="tl-flead"><span className="muted">Lead: </span>{lead ? lead.name : 'Unassigned'}</div>
        {m.description && <p className="tl-fdesc">{m.description}</p>}

        <div className="tl-secs" key={m.id}>
          {(editable || criteria.length > 0) && <Collapsible title="Success Criteria" count={`${metCount}/${criteria.length}`}>
            {criteria.length === 0 ? <p className="muted">None yet.</p> : <ul className="tl-list">{[...criteria].sort((a, b) => a.sort_order - b.sort_order).map((c) => <ClickRow key={c.id} done={c.is_met} onOpen={() => setOpenItem({ kind: 'criterion', id: c.id })}>{c.text}</ClickRow>)}</ul>}
          </Collapsible>}
          {(editable || tasks.length > 0) && <Collapsible title="Tasks" count={`${doneCount}/${tasks.length}`}>
            {tasks.length === 0 ? <p className="muted">None yet.</p> : <ul className="tl-list">{tasks.map((t) => <ClickRow key={t.id} done={t.is_complete} onOpen={() => setOpenItem({ kind: 'task', id: t.id })}>{t.name}</ClickRow>)}</ul>}
          </Collapsible>}
          {(editable || open.length > 0) && <Collapsible title="Open Questions" count={String(open.length)}>
            {open.length === 0 ? <p className="muted">None.</p> : <ul className="tl-list">{open.map((d) => <ClickRow key={d.id} onOpen={() => setOpenItem({ kind: 'decision', id: d.id })}>{d.name}</ClickRow>)}</ul>}
          </Collapsible>}
          {(editable || decided.length > 0) && <Collapsible title="Decisions" count={String(decided.length)}>
            {decided.length === 0 ? <p className="muted">None yet.</p> : <ul className="tl-list">{decided.map((d) => <ClickRow key={d.id} onOpen={() => setOpenItem({ kind: 'decision', id: d.id })}>{d.name}{d.outcome && <span className="muted"> — {d.outcome}</span>}</ClickRow>)}</ul>}
          </Collapsible>}
          {(editable || links.length > 0) && <Collapsible title="Files and Links" count={String(links.length)}>
            {links.length === 0 ? <p className="muted">None yet.</p> : <ul className="tl-list">{links.map((l) => <li key={l.id}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a></li>)}</ul>}
          </Collapsible>}
        </div>

        <Button fill intent="primary" rightIcon="arrow-right" text="Open Milestone Details" onClick={onOpenDetails} />
      </div>

      <ItemDialog item={openItem} onClose={() => setOpenItem(null)} data={data} milestone={m} editable={editable} write={write} />

      {reqs.length > 0 && (
        <div className="tl-rel-card is-below">
          <div className="tl-rel-title">Required for</div>
          {reqs.map((r) => <RelationRow key={r.id} m={r} status={statusById.get(r.status_id)} dir="down" onFocus={onFocus} />)}
        </div>
      )}
    </>
  )
}

/** A list row in the focus card that opens the item dialog. */
function ClickRow({ done, onOpen, children }: { done?: boolean; onOpen: () => void; children: ReactNode }) {
  return (
    <li role="button" tabIndex={0} className={`tl-click ${done ? 'is-done' : ''}`} onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}>{children}</li>
  )
}
