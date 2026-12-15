import { Button, Icon, NonIdealState, Spinner } from '@blueprintjs/core'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PartnerDialog } from '../features/partners/PartnerDialog'
import { useAuth } from '../hooks/useAuth'
import { useTimelineData, type TimelineData } from '../hooks/useTimelineData'
import { isConnected } from '../lib/supabase'
import { PageFrame } from '../shell/PageFrame'
import type { Stakeholder, StakeholderType } from '../types/db'

const ICON: Record<StakeholderType, 'person' | 'office' | 'people'> = { person: 'person', unit: 'office', group: 'people' }
const byName = (a: Stakeholder, b: Stakeholder) => a.name.localeCompare(b.name)

/**
 * The Implementation Partners page: everyone flagged as a partner, inside Suffolk and outside. Admins also get a list of
 * the entries that are not shown publicly (for example a workstream lead), and the buttons to add and edit entries.
 * Email is never shown here; visitors cannot even read it (17_stakeholder_email_private.sql).
 */
export function Partners() {
  const { data, isLoading } = useTimelineData()
  const { isAdmin } = useAuth()
  const [dialog, setDialog] = useState<{ person?: Stakeholder; startType?: StakeholderType } | null>(null)
  const crumbs = [{ text: 'Implementation Partners' }]

  if (!isConnected) return <PageFrame crumbs={crumbs}><NonIdealState icon="offline" title="Not connected" /></PageFrame>
  if (isLoading || !data) return <PageFrame crumbs={crumbs}><Spinner /></PageFrame>

  const partners = data.people.filter((p) => p.is_partner).sort(byName)
  const inside = partners.filter((p) => p.partner_kind !== 'external')
  const outside = partners.filter((p) => p.partner_kind === 'external')
  const hidden = data.people.filter((p) => !p.is_partner).sort(byName)

  const actions = isAdmin ? <div className="row">
    <Button variant="outlined" size="small" icon="plus" text="Person" onClick={() => setDialog({ startType: 'person' })} />
    <Button variant="outlined" size="small" icon="plus" text="Group" onClick={() => setDialog({ startType: 'group' })} />
  </div> : undefined

  return (
    <PageFrame crumbs={crumbs} actions={actions}>
      {dialog && <PartnerDialog key={dialog.person?.id ?? 'new'} data={data} person={dialog.person} startType={dialog.startType} onClose={() => setDialog(null)} />}
      <div className="pt">
        {partners.length === 0 && <NonIdealState icon="people" title="No partners listed yet" description={isAdmin ? 'Use + Person or + Group, and turn on "Show on the Partners page".' : undefined} />}
        <Section title="Inside Suffolk" list={inside} data={data} isAdmin={isAdmin} onEdit={(p) => setDialog({ person: p })} />
        <Section title="Outside Suffolk" list={outside} data={data} isAdmin={isAdmin} onEdit={(p) => setDialog({ person: p })} />
        {isAdmin && <Section title="Not shown on this page" note="Visible to admins only. Turn on “Show on the Partners page” to list one publicly." list={hidden} data={data} isAdmin onEdit={(p) => setDialog({ person: p })} />}
      </div>
    </PageFrame>
  )
}

function Section({ title, note, list, data, isAdmin, onEdit }: { title: string; note?: string; list: Stakeholder[]; data: TimelineData; isAdmin: boolean; onEdit: (p: Stakeholder) => void }) {
  if (!list.length) return null
  return (
    <section className="pt-section">
      <h2 className="pt-h">{title}</h2>
      {note && <p className="muted small">{note}</p>}
      <div className="pt-grid">{list.map((p) => <Card key={p.id} p={p} data={data} isAdmin={isAdmin} onEdit={() => onEdit(p)} />)}</div>
    </section>
  )
}

function Card({ p, data, isAdmin, onEdit }: { p: Stakeholder; data: TimelineData; isAdmin: boolean; onEdit: () => void }) {
  const shown = (x: Stakeholder) => x.is_partner || isAdmin // visitors only see other entries that are themselves partners
  const byId = new Map(data.people.map((x) => [x.id, x]))
  const groups = data.memberships.filter((m) => m.person_id === p.id).map((m) => byId.get(m.group_id)).filter((x): x is Stakeholder => !!x && shown(x)).sort(byName)
  const members = data.memberships.filter((m) => m.group_id === p.id).map((m) => byId.get(m.person_id)).filter((x): x is Stakeholder => !!x && shown(x)).sort(byName)
  const wsIds = new Set([...data.partners.filter((x) => x.stakeholder_id === p.id).map((x) => x.workstream_id), ...data.workstreams.filter((w) => w.lead_id === p.id).map((w) => w.id)])
  const workstreams = data.workstreams.filter((w) => wsIds.has(w.id))
  const leads = new Set(data.workstreams.filter((w) => w.lead_id === p.id).map((w) => w.id))
  return (
    <article className="ws-card pt-card">
      <header className="pt-card-head">
        <Icon icon={ICON[p.type]} />
        <div className="grow">
          <h3 className="pt-name">{p.name}</h3>
          {p.title && <div className="muted small">{p.title}</div>}
        </div>
        {isAdmin && <Button minimal small icon="edit" aria-label={`Edit ${p.name}`} onClick={onEdit} />}
      </header>
      {p.description && <p className="pt-desc">{p.description}</p>}
      {groups.length > 0 && <div className="small"><span className="muted">Member of: </span>{groups.map((g) => g.name).join(', ')}</div>}
      {members.length > 0 && <div className="small"><span className="muted">Members: </span>{members.map((m) => m.name).join(', ')}</div>}
      {workstreams.length > 0 && <div className="small"><span className="muted">Workstreams: </span>{workstreams.map((w, i) => <span key={w.id}>{i > 0 && ', '}<Link to={`/workstreams/${w.id}`}>{w.name}</Link>{leads.has(w.id) ? ' (lead)' : ''}</span>)}</div>}
      {p.url && <div className="small"><a href={p.url} target="_blank" rel="noopener noreferrer">{p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></div>}
    </article>
  )
}
