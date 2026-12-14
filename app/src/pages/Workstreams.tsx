import { Button, Icon, NonIdealState, Spinner } from '@blueprintjs/core'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EditBar } from '../components/EditBar'
import { WorkstreamIcon } from '../components/WorkstreamIcon'
import { MilestonesPanel } from '../features/workstream/MilestonesPanel'
import { WorkstreamDialog } from '../features/workstream/WorkstreamDialog'
import { WorkstreamInfo } from '../features/workstream/WorkstreamInfo'
import { useAuth } from '../hooks/useAuth'
import { isUnassigned, useTimelineData } from '../hooks/useTimelineData'
import { isConnected } from '../lib/supabase'
import { useWrite } from '../lib/useWrite'
import { PageFrame } from '../shell/PageFrame'

/** Top-level view of every workstream: icon and name, lead, partners, description, and a collapsible Milestones list. */
export function Workstreams() {
  const { data, isLoading } = useTimelineData()
  const auth = useAuth()
  const write = useWrite()
  const [creating, setCreating] = useState(false)
  const [command, setCommand] = useState({ open: false, n: 0 })
  const crumbs = [{ text: 'Workstreams' }]

  if (!isConnected) return <PageFrame crumbs={crumbs}><NonIdealState icon="offline" title="Not connected" /></PageFrame>
  if (isLoading || !data) return <PageFrame crumbs={crumbs}><Spinner /></PageFrame>
  const list = [...data.workstreams].sort((a, b) => a.sort_order - b.sort_order)
  const unassigned = data.milestones.filter((m) => isUnassigned(m, data.workstreams))

  // Move one workstream a step earlier (-1) or later (+1): renumber the whole list 1..n in the new order and save whichever numbers changed.
  const move = (index: number, by: -1 | 1) => {
    const order = [...list]
    const [item] = order.splice(index, 1)
    order.splice(index + by, 0, item)
    return write(async (sb) => {
      for (const [i, w] of order.entries()) {
        if (w.sort_order === i + 1) continue
        const r = await sb.from('workstreams').update({ sort_order: i + 1 }).eq('id', w.id)
        if (r.error) return r
      }
      return { error: null }
    })
  }

  return (
    <PageFrame crumbs={crumbs} actions={
      <div className="row">
        <Button variant="outlined" size="small" icon="expand-all" text="Expand all" onClick={() => setCommand((c) => ({ open: true, n: c.n + 1 }))} />
        <Button variant="outlined" size="small" icon="collapse-all" text="Collapse all" onClick={() => setCommand((c) => ({ open: false, n: c.n + 1 }))} />
        {auth.isAdmin && <Button variant="outlined" size="small" icon="plus" text="Workstream" onClick={() => setCreating(true)} />}
      </div>
    }>
      <EditBar hint="Editing as an admin: use + Workstream to add one, and open a workstream to edit its details." />
      <div className="ws-grid">
        {list.map((ws, i) => (
          <section key={ws.id} className="ws-card" aria-label={ws.name}>
            <h2 className="ws-title">
              <WorkstreamIcon name={ws.lucide_icon} hex={ws.hex_code} size={24} />
              <Link to={`/workstreams/${ws.id}`}>{ws.name}</Link>
              {auth.isAdmin && (
                <span className="ws-move">
                  <Button minimal size="small" icon="arrow-left" aria-label={`Move ${ws.name} earlier`} title="Move earlier" disabled={i === 0} onClick={() => void move(i, -1)} />
                  <Button minimal size="small" icon="arrow-right" aria-label={`Move ${ws.name} later`} title="Move later" disabled={i === list.length - 1} onClick={() => void move(i, 1)} />
                </span>
              )}
            </h2>
            <WorkstreamInfo ws={ws} people={data.people} partners={data.partners} editable={false} />
            <MilestonesPanel ws={ws} milestones={data.milestones.filter((m) => m.workstream_id === ws.id)} statuses={data.statuses} editable={auth.isAdmin} collapsible command={command} />
          </section>
        ))}
      </div>
      {auth.isAdmin && unassigned.length > 0 && (
        <section className="ws-card ws-extra" aria-label="Unassigned">
          <h2 className="ws-title"><Icon icon="eye-off" size={24} />Unassigned</h2>
          <p className="muted small">Hidden from visitors. These milestones have no workstream, or their workstream is archived. Open one to give it a workstream.</p>
          <MilestonesPanel ws={null} milestones={unassigned} statuses={data.statuses} editable={false} collapsible command={command} />
        </section>
      )}
      {auth.isAdmin && data.archivedWorkstreams.length > 0 && (
        <section className="ws-card ws-extra" aria-label="Archived workstreams">
          <h2 className="ws-title"><Icon icon="archive" size={24} />Archived workstreams</h2>
          <p className="muted small">Hidden from visitors, along with their milestones. Restoring a workstream brings its milestones back.</p>
          <ul className="ms-list">
            {data.archivedWorkstreams.map((w) => (
              <li key={w.id}>
                <WorkstreamIcon name={w.lucide_icon} hex={w.hex_code} />
                <span className="grow truncate">{w.name} <span className="muted small">({data.milestones.filter((m) => m.workstream_id === w.id).length} milestones)</span></span>
                <Button size="small" variant="outlined" icon="unarchive" text="Restore" onClick={() => void write((sb) => sb.from('workstreams').update({ archived_on: null }).eq('id', w.id))} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {list.length === 0 && <NonIdealState icon="layers" title="No workstreams yet" />}
      <WorkstreamDialog isOpen={creating} onClose={() => setCreating(false)} all={data.workstreams} />
    </PageFrame>
  )
}
