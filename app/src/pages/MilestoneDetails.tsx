import { Alert, Button, NonIdealState, Spinner } from '@blueprintjs/core'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { EditBar } from '../components/EditBar'
import { WorkstreamIcon } from '../components/WorkstreamIcon'
import { InlineDate, InlineSelect, InlineText } from '../features/milestone/Inline'
import { ItemDialog, type ItemRef } from '../features/milestone/ItemDialog'
import { Criteria, Decisions, Links, Notes, Relations, Tasks } from '../features/milestone/Sections'
import { StatusPill } from '../features/timeline/Pieces'
import { useAuth } from '../hooks/useAuth'
import { useTimelineData } from '../hooks/useTimelineData'
import { isWeekend, longDate, todayIso } from '../lib/timeline/dates'
import { useWrite } from '../lib/useWrite'
import { PageFrame } from '../shell/PageFrame'
import { showToast } from '../shell/toaster'

const byDate = (a: { on_date: string; name: string }, b: { on_date: string; name: string }) => a.on_date.localeCompare(b.on_date) || a.name.localeCompare(b.name)

/**
 * A milestone's full page. Visitors and admins see the same layout. For an admin each value becomes click-to-edit, sections get
 * "+ Task"-style buttons, and a private Notes log appears. Real admins can preview the visitor view with the switch at the top.
 */
export function MilestoneDetails() {
  const { id } = useParams()
  const nav = useNavigate()
  const auth = useAuth()
  const write = useWrite()
  const { data, isLoading } = useTimelineData()
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [openItem, setOpenItem] = useState<ItemRef | null>(null)
  const back = `/?m=${id}` // "Home" returns to the timeline with this milestone focused
  const wsCrumb = { text: 'Workstreams', to: '/workstreams' }

  if (isLoading) return <PageFrame crumbs={[wsCrumb, { text: '…' }]} homeTo={back}><Spinner /></PageFrame>
  const m = data?.milestones.find((x) => x.id === id)
  if (!data || !m) return <PageFrame crumbs={[wsCrumb, { text: 'Not found' }]}><NonIdealState icon="search" title="Milestone not found" /></PageFrame>

  const editable = auth.isAdmin
  const hasCompleted = 'completed_on' in m // false until supabase/07_workstream_architecture.sql has been run
  const status = data.statuses.find((s) => s.id === m.status_id)
  const ws = data.workstreams.find((w) => w.id === m.workstream_id)
  const lead = data.people.find((p) => p.id === m.lead_id)
  const others = data.milestones.filter((x) => x.id !== m.id)
  const byId = new Map(data.milestones.map((x) => [x.id, x]))
  const dependsOn = data.deps.filter((d) => d.milestone_id === m.id).map((d) => byId.get(d.depends_on_id)).filter((x): x is typeof m => !!x).sort(byDate)
  const requiredFor = data.deps.filter((d) => d.depends_on_id === m.id).map((d) => byId.get(d.milestone_id)).filter((x): x is typeof m => !!x).sort(byDate)
  const earlier = others.filter((x) => x.on_date < m.on_date)
  const later = others.filter((x) => x.on_date > m.on_date)
  const decisions = data.decisions.filter((d) => d.milestone_id === m.id)
  const isComplete = status?.key === 'complete'
  const patch = (changes: Record<string, unknown>) => void write((sb) => sb.from('milestones').update(changes).eq('id', m.id))

  const changeDate = (iso: string | null) => {
    if (!iso || iso === m.on_date) return
    if (isWeekend(iso)) { showToast({ intent: 'warning', message: 'Milestones fall on weekdays (Monday to Friday).' }); return }
    patch({ on_date: iso })
  }
  // Becoming Complete records today as the completed date (unless one is already set); leaving Complete clears it.
  const changeStatus = (statusId: string) => {
    const becomes = data.statuses.find((s) => s.id === statusId)?.key === 'complete'
    patch({ status_id: statusId, ...(hasCompleted ? { completed_on: becomes ? (m.completed_on ?? todayIso()) : null } : {}) })
  }
  const statusOptions = [...data.statuses].sort((a, b) => a.sort_order - b.sort_order).map((s) => ({ value: s.id, label: s.name }))
  const wsOptions = [{ value: '', label: 'None' }, ...[...data.workstreams].sort((a, b) => a.sort_order - b.sort_order).map((w) => ({ value: w.id, label: w.name }))]
  const leadOptions = [{ value: '', label: 'Unassigned' }, ...data.people.filter((p) => p.type === 'person').sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ value: p.id, label: p.name }))]

  return (
    <PageFrame crumbs={[wsCrumb, ...(ws ? [{ text: ws.name, to: `/workstreams/${ws.id}` }] : []), { text: m.name }]} homeTo={back}>
      <EditBar hint="Editing as an admin: click any text, date, status, workstream or lead to change it. Text saves when you click away or press Enter; Esc undoes." />

      <div className="detail-cols">
        <div>
          <div className="detail-grid">
            {editable && <><span className="muted">Name</span><InlineText editable required label="name" value={m.name} onCommit={(name) => patch({ name })} /></>}
            {/* Visitors see the one date that applies: the completed date once done, the target date until then. Admins edit both. */}
            {(editable || !(isComplete && m.completed_on)) && <><span className="muted">{editable || !isComplete ? 'Target date' : 'Date'}</span>
            <span><InlineDate editable={editable} label="target date" value={m.on_date} display={longDate(m.on_date)} onCommit={changeDate} /></span></>}
            {isComplete && hasCompleted && (editable || m.completed_on) && <><span className="muted">Completed</span>
            <span><InlineDate editable={editable} label="completed date" value={m.completed_on ?? null} display={m.completed_on ? longDate(m.completed_on) : undefined} empty="Add the completed date" onCommit={(v) => patch({ completed_on: v })} /></span></>}
            <span className="muted">Status</span>
            <span><InlineSelect editable={editable} label="status" value={m.status_id} options={statusOptions} display={<StatusPill status={status} />} onCommit={changeStatus} /></span>
            <span className="muted">Workstream</span>
            <span><InlineSelect editable={editable} label="workstream" value={m.workstream_id ?? ''} options={wsOptions} onCommit={(v) => patch({ workstream_id: v || null })}
              display={<span className="row">{ws && <WorkstreamIcon name={ws.lucide_icon} hex={ws.hex_code} />}{ws?.name ?? 'None'}</span>} /></span>
            <span className="muted">Lead</span>
            <span><InlineSelect editable={editable} label="lead" value={m.lead_id ?? ''} options={leadOptions} onCommit={(v) => patch({ lead_id: v || null })}
              display={lead ? `${lead.name}${lead.title ? `, ${lead.title}` : ''}` : 'Unassigned'} /></span>
          </div>
          {(m.description || editable) && <p className="detail-desc"><InlineText editable={editable} multiline label="description" placeholder="Add a description" value={m.description} onCommit={(description) => patch({ description })} /></p>}

          <Relations milestoneId={m.id} kind="dependsOn" title="Depends on" current={dependsOn} allOnThatSide={earlier.length} editable={editable} write={write}
            candidates={earlier.filter((x) => !dependsOn.some((d) => d.id === x.id)).sort(byDate)} />
          <Relations milestoneId={m.id} kind="requiredFor" title="Required for" current={requiredFor} allOnThatSide={later.length} editable={editable} write={write}
            candidates={later.filter((x) => !requiredFor.some((d) => d.id === x.id)).sort(byDate)} />
          <Criteria milestoneId={m.id} items={data.criteria.filter((c) => c.milestone_id === m.id)} editable={editable} write={write} onOpen={setOpenItem} />
        </div>
        <div>
          <Tasks milestoneId={m.id} items={data.tasks.filter((t) => t.milestone_id === m.id)} editable={editable} write={write} onOpen={setOpenItem} target={m.on_date} />
          <Decisions milestoneId={m.id} items={decisions.filter((d) => !d.is_decided)} decided={false} editable={editable} write={write} onOpen={setOpenItem} />
          <Decisions milestoneId={m.id} items={decisions.filter((d) => d.is_decided)} decided editable={editable} write={write} onOpen={setOpenItem} />
          <Links milestoneId={m.id} items={data.links.filter((l) => l.milestone_id === m.id)} editable={editable} write={write} />
        </div>
      </div>

      <ItemDialog item={openItem} onClose={() => setOpenItem(null)} data={data} milestone={m} editable={editable} write={write} />

      {editable && <Notes milestoneId={m.id} write={write} />}

      {editable && (
        <div className="detail-section">
          <Button variant="solid" intent="danger" icon="trash" text="Archive this milestone" onClick={() => setConfirmArchive(true)} />
          <Alert isOpen={confirmArchive} intent="danger" icon="trash" cancelButtonText="Cancel" confirmButtonText="Archive"
            onCancel={() => setConfirmArchive(false)}
            onConfirm={async () => { setConfirmArchive(false); if (await write((sb) => sb.from('milestones').update({ archived_on: new Date().toISOString() }).eq('id', m.id))) nav('/') }}>
            <p>Archive “{m.name}”? It disappears from the timeline and this page. The record is kept in the database and can be restored there.</p>
          </Alert>
        </div>
      )}
    </PageFrame>
  )
}
