import { Button, InputGroup, NonIdealState, Spinner } from '@blueprintjs/core'
import gitMerge from 'lucide-static/icons/git-merge.svg?raw'
import diamond from 'lucide-static/icons/diamond.svg?raw'
import rss from 'lucide-static/icons/rss.svg?raw'
import shieldCheck from 'lucide-static/icons/shield-check.svg?raw'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { lucideIcon } from '../components/lucideIcon'
import { ShortDateInput } from '../components/ShortDateInput'
import { Dropdown } from '../features/timeline/Dropdown'
import { UpdateDialog } from '../features/updates/UpdateDialog'
import { useAuth } from '../hooks/useAuth'
import { useTimelineData } from '../hooks/useTimelineData'
import { useAllUpdates, type UpdateItem } from '../hooks/useLatestUpdate'
import { isConnected } from '../lib/supabase'
import { longDate, plainDate } from '../lib/timeline/dates'
import { PageFrame } from '../shell/PageFrame'

type Kind = 'update' | 'milestone' | 'criterion' | 'decision'
// `short` is what the closed type dropdown says; `label` is the menu entry.
const KINDS: Record<Kind, { label: string; short: string; one: string; icon: ReactNode }> = {
  update: { label: 'Updates', short: 'Updates', one: 'Update', icon: lucideIcon(rss) },
  decision: { label: 'Decisions', short: 'Decisions', one: 'Decision made', icon: lucideIcon(gitMerge) },
  criterion: { label: 'Success criteria', short: 'Criteria', one: 'Success criterion met', icon: lucideIcon(shieldCheck) },
  milestone: { label: 'Milestones', short: 'Milestones', one: 'Milestone completed', icon: lucideIcon(diamond) },
}
const KIND_ORDER = Object.keys(KINDS) as Kind[]

interface FeedItem { key: string; kind: Kind; date: string; title: string; body: string; context?: string; milestoneId?: string | null }

/**
 * The log: every public update, plus milestones completed, success criteria met, and decisions made (tasks are left out).
 * Dates on the left with a title each (one line), newest first; clicking one opens it in a reading view on the right.
 * The left side has its own text search, date range, and type filter. Selection lives in the URL (?u=kind:id) so links can point at an item.
 */
export function Updates() {
  const { data, isLoading } = useTimelineData()
  const { data: notes = [] } = useAllUpdates()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const { isAdmin } = useAuth()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<UpdateItem | null>(null)
  const crumbs = [{ text: 'Updates' }]

  const feed = useMemo<FeedItem[]>(() => {
    if (!data) return []
    const msName = new Map(data.milestones.map((m) => [m.id, m.name]))
    const wsName = new Map(data.workstreams.map((w) => [w.id, w.name]))
    const completeId = data.statuses.find((s) => s.key === 'complete')?.id
    const items: FeedItem[] = notes.map((n) => ({ key: `update:${n.id}`, kind: 'update', date: n.on_date, title: n.name, body: n.description }))
    for (const m of data.milestones) if (m.status_id === completeId) {
      items.push({ key: `milestone:${m.id}`, kind: 'milestone', date: m.completed_on ?? m.on_date, title: m.name, body: m.description, context: m.workstream_id ? wsName.get(m.workstream_id) : undefined, milestoneId: m.id })
    }
    // met_on comes from 11_criterion_met_on.sql; criteria met before it was run fall back to the date they were last changed.
    for (const c of data.criteria) if (c.is_met && msName.has(c.milestone_id)) {
      items.push({ key: `criterion:${c.id}`, kind: 'criterion', date: c.met_on ?? c.last_modified.slice(0, 10), title: c.text, body: c.description ?? '', context: msName.get(c.milestone_id), milestoneId: c.milestone_id })
    }
    for (const d of data.decisions) if (d.is_decided && (!d.milestone_id || msName.has(d.milestone_id))) {
      items.push({ key: `decision:${d.id}`, kind: 'decision', date: d.decided_on ?? d.last_modified.slice(0, 10), title: d.name, body: [d.outcome && `Outcome: ${d.outcome}`, d.description].filter(Boolean).join('\n\n'), context: d.milestone_id ? msName.get(d.milestone_id) : undefined, milestoneId: d.milestone_id })
    }
    return items.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
  }, [data, notes])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return feed.filter((i) => (kind === 'all' || i.kind === kind) && (!from || i.date >= from) && (!to || i.date <= to)
      && (!needle || i.title.toLowerCase().includes(needle) || i.body.toLowerCase().includes(needle) || (i.context ?? '').toLowerCase().includes(needle)))
  }, [feed, q, from, to, kind])

  if (!isConnected) return <PageFrame crumbs={crumbs}><NonIdealState icon="offline" title="Not connected" /></PageFrame>
  if (isLoading || !data) return <PageFrame crumbs={crumbs}><Spinner /></PageFrame>

  const selected = shown.find((i) => i.key === params.get('u')) ?? shown[0]

  return (
    <PageFrame crumbs={crumbs} actions={isAdmin ? <Button variant="outlined" size="small" icon="plus" text="Update" onClick={() => setAdding(true)} /> : undefined}>
      <UpdateDialog isOpen={adding} onClose={() => setAdding(false)} onCreated={(id) => { setKind('all'); setQ(''); setFrom(''); setTo(''); setParams({ u: `update:${id}` }, { replace: true }) }} />
      {editing && <UpdateDialog key={editing.id} isOpen onClose={() => setEditing(null)} update={editing} />}
      <div className="upd">
        <aside className="upd-side" aria-label="Update log">
          <div className="upd-filters">
            <InputGroup className="upd-search" leftIcon="search" placeholder="Search these items" aria-label="Search the log" value={q} onChange={(e) => setQ(e.target.value)}
              rightElement={q ? <Button minimal small icon="cross" aria-label="Clear search" onClick={() => setQ('')} /> : undefined} />
              <ShortDateInput label="From date" value={from} onChange={setFrom} />
              <span className="muted">to</span>
              <ShortDateInput label="To date" value={to} onChange={setTo} />
              {(from || to) && <Button minimal small icon="cross" aria-label="Clear dates" onClick={() => { setFrom(''); setTo('') }} />}
              <Dropdown label={kind === 'all' ? 'All types' : KINDS[kind].short} icon={kind === 'all' ? undefined : KINDS[kind].icon}
                items={[{ key: 'all', text: 'All types', active: kind === 'all', onSelect: () => setKind('all') },
                  ...KIND_ORDER.map((k) => ({ key: k, text: KINDS[k].label, icon: KINDS[k].icon, active: kind === k, onSelect: () => setKind(k) }))]} />
          </div>
          <ul className="upd-list">
            {shown.length === 0 && <li className="muted small upd-empty">Nothing matches.</li>}
            {shown.map((i) => (
              <li key={i.key}>
                <button type="button" className={`upd-item ${i === selected ? 'is-on' : ''}`} onClick={() => setParams({ u: i.key }, { replace: true })}>
                  {KINDS[i.kind].icon}
                  <span className="upd-item-date">{plainDate(i.date)}</span>
                  <span className="upd-item-title truncate" style={{ gridColumn: 2 }} title={i.title}>{i.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <article className="upd-read">
          {selected ? (
            <>
              <div className="upd-kind">{KINDS[selected.kind].icon}{KINDS[selected.kind].one} · {longDate(selected.date)}</div>
              <h2>{selected.title}</h2>
              {isAdmin && selected.kind === 'update' && <p><Button variant="outlined" size="small" icon="edit" text="Edit update" onClick={() => setEditing(notes.find((n) => `update:${n.id}` === selected.key) ?? null)} /></p>}
              {selected.body && <p className="upd-body">{selected.body}</p>}
              {selected.context && <p className="muted">{selected.kind === 'milestone' ? 'Workstream' : 'Milestone'}: {selected.milestoneId && selected.kind !== 'milestone' ? <Link to={`/milestone/${selected.milestoneId}`}>{selected.context}</Link> : selected.context}</p>}
              {selected.kind === 'milestone' && selected.milestoneId && <p><Link to={`/milestone/${selected.milestoneId}`}>Open the milestone</Link></p>}
            </>
          ) : <NonIdealState icon="inbox" title="Nothing to show" description="Try clearing a filter." />}
        </article>
      </div>
    </PageFrame>
  )
}
