import { Alert, Button, NonIdealState, Spinner } from '@blueprintjs/core'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { EditBar } from '../components/EditBar'
import { WorkstreamIcon } from '../components/WorkstreamIcon'
import { InlineText } from '../features/milestone/Inline'
import { MilestonesPanel } from '../features/workstream/MilestonesPanel'
import { WorkstreamDialog } from '../features/workstream/WorkstreamDialog'
import { WorkstreamInfo } from '../features/workstream/WorkstreamInfo'
import { useAuth } from '../hooks/useAuth'
import { useTimelineData } from '../hooks/useTimelineData'
import { useWrite } from '../lib/useWrite'
import { PageFrame } from '../shell/PageFrame'

/** One workstream's own page: name, lead, partners, description (editable by admins), and all of its milestones. */
export function WorkstreamPage() {
  const { id } = useParams()
  const { data, isLoading } = useTimelineData()
  const auth = useAuth()
  const write = useWrite()
  const nav = useNavigate()
  const [styling, setStyling] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const base = [{ text: 'Workstreams', to: '/workstreams' }]

  if (isLoading) return <PageFrame crumbs={[...base, { text: '…' }]}><Spinner /></PageFrame>
  const ws = data?.workstreams.find((w) => w.id === id)
  if (!data || !ws) return <PageFrame crumbs={[...base, { text: 'Not found' }]}><NonIdealState icon="search" title="Workstream not found" /></PageFrame>

  return (
    <PageFrame crumbs={[...base, { text: ws.name }]}>
      <EditBar hint="Editing as an admin: click the name, lead, partners or description to change them, and add or edit milestones below." />
      <div className="ws-hero">
        <WorkstreamIcon name={ws.lucide_icon} hex={ws.hex_code} size={32} />
        <h1 className="ws-hero-title"><InlineText editable={auth.isAdmin} required label="name" value={ws.name} onCommit={(name) => void write((sb) => sb.from('workstreams').update({ name }).eq('id', ws.id))} /></h1>
        {auth.isAdmin && <Button variant="outlined" size="small" icon="edit" text="Color and icon" onClick={() => setStyling(true)} />}
      </div>
      <WorkstreamInfo ws={ws} people={data.people} partners={data.partners} editable={auth.isAdmin} write={write} />
      <MilestonesPanel ws={ws} milestones={data.milestones.filter((m) => m.workstream_id === ws.id)} statuses={data.statuses} editable={auth.isAdmin} />
      {auth.isAdmin && (
        <div className="detail-section">
          <Button variant="solid" intent="danger" icon="archive" text="Archive this workstream" onClick={() => setConfirmArchive(true)} />
          <Alert isOpen={confirmArchive} intent="danger" icon="archive" cancelButtonText="Cancel" confirmButtonText="Archive"
            onCancel={() => setConfirmArchive(false)}
            onConfirm={async () => { setConfirmArchive(false); if (await write((sb) => sb.from('workstreams').update({ archived_on: new Date().toISOString() }).eq('id', ws.id))) nav('/workstreams') }}>
            <p>Archive “{ws.name}”? It and its {data.milestones.filter((m) => m.workstream_id === ws.id).length} milestones disappear for visitors, and the milestones are listed under Unassigned on the Workstreams page. You can restore it from there.</p>
          </Alert>
        </div>
      )}
      <WorkstreamDialog isOpen={styling} onClose={() => setStyling(false)} existing={ws} all={data.workstreams} />
    </PageFrame>
  )
}
