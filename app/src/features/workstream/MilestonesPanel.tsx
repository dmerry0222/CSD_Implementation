import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { StatusPill } from '../timeline/Pieces'
import { AddButton, NewItem } from '../milestone/Sections'
import { nextWeekday, plainDate } from '../../lib/timeline/dates'
import { useCreate } from '../../lib/useWrite'
import type { Milestone, Status, Workstream } from '../../types/db'

/**
 * A workstream's milestones, with a "Milestones (done/total)" heading. `collapsible` shows it as a closed accordion (the cards on
 * the Workstreams page); the overview page shows it open. Admins get a "+ Milestone" button right-aligned with the heading: it asks
 * for a name, creates the milestone (Not started, dated today or the next weekday), and opens its page to set the rest.
 */
export function MilestonesPanel({ ws, milestones, statuses, editable, collapsible, command }: {
  /** null for the Unassigned list, which cannot create milestones. */
  ws: Workstream | null; milestones: Milestone[]; statuses: Status[]; editable: boolean; collapsible?: boolean
  /** An "Expand all" / "Collapse all" press from the page: each new `n` sets every collapsible panel open or closed (they stay individually clickable afterwards). */
  command?: { open: boolean; n: number }
}) {
  const nav = useNavigate()
  const create = useCreate()
  const [open, setOpen] = useState(!collapsible)
  const [adding, setAdding] = useState(false)
  const [seen, setSeen] = useState(command?.n ?? 0)
  if (command && command.n !== seen) { setSeen(command.n); setOpen(command.open) }   // adjusting state while rendering: no extra effect pass
  const statusById = new Map(statuses.map((s) => [s.id, s]))
  const sorted = [...milestones].sort((a, b) => a.on_date.localeCompare(b.on_date) || a.name.localeCompare(b.name))
  const done = sorted.filter((m) => statusById.get(m.status_id)?.key === 'complete').length
  const notStarted = statuses.find((s) => s.key === 'not-started') ?? statuses[0]

  const add = async (name: string) => {
    if (!ws) return false
    const id = await create('milestones', { name, workstream_id: ws.id, status_id: notStarted.id, on_date: nextWeekday() })
    if (id) nav(`/milestone/${id}`)
    return !!id
  }

  return (
    <div className="ms-panel">
      <div className="ms-head">
        {collapsible
          ? <button type="button" className="ms-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><span className={`tl-sec-caret ${open ? 'is-open' : ''}`} aria-hidden />Milestones <span className="muted">({done}/{sorted.length})</span></button>
          : <h3>Milestones <span className="muted">({done}/{sorted.length})</span></h3>}
        {editable && ws && <AddButton label="Milestone" onClick={() => { setOpen(true); setAdding(true) }} />}
      </div>
      {open && (
        <>
          {sorted.length === 0 && !adding && <p className="muted">No milestones yet.</p>}
          <ul className="ms-list">
            {sorted.map((m) => (
              <li key={m.id}>
                <span className="muted small ms-date">{plainDate(m.on_date)}</span>
                <Link to={`/milestone/${m.id}`} className="grow truncate" title={m.name}>{m.name}</Link>
                <StatusPill status={statusById.get(m.status_id)} />
              </li>
            ))}
          </ul>
          {adding && <NewItem placeholder="New milestone name" onSave={add} onClose={() => setAdding(false)} />}
        </>
      )}
    </div>
  )
}
