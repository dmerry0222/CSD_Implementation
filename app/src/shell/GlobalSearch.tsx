import { InputGroup, Menu, MenuDivider, MenuItem, Popover } from '@blueprintjs/core'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTimelineData } from '../hooks/useTimelineData'
import { PAGE_LINKS } from './Header'

const MAX_PER_GROUP = 4

/**
 * Site-wide search: pages, workstreams, milestones, tasks, decisions, and partners. Notes are deliberately not searched.
 * People have no page to open yet, so they join once the Partners page exists.
 */
export function GlobalSearch({ onClose }: { onClose: () => void }) {
  const nav = useNavigate()
  const { data } = useTimelineData()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()

  const r = useMemo(() => {
    if (!needle || !data) return null
    const has = (s: string | null | undefined) => !!s && s.toLowerCase().includes(needle)
    const msName = new Map(data.milestones.map((m) => [m.id, m.name]))
    return {
      pages: PAGE_LINKS.filter((p) => has(p.label)),
      workstreams: data.workstreams.filter((w) => has(w.name)).slice(0, MAX_PER_GROUP),
      milestones: data.milestones.filter((m) => has(m.name) || has(m.description)).slice(0, MAX_PER_GROUP),
      tasks: data.tasks.filter((t) => t.milestone_id && (has(t.name) || has(t.description))).slice(0, MAX_PER_GROUP).map((t) => ({ ...t, parent: msName.get(t.milestone_id!) })),
      decisions: data.decisions.filter((d) => d.milestone_id && (has(d.name) || has(d.description) || has(d.outcome))).slice(0, MAX_PER_GROUP).map((d) => ({ ...d, parent: msName.get(d.milestone_id!) })),
      partners: data.people.filter((p) => p.is_partner && (has(p.name) || has(p.description))).slice(0, MAX_PER_GROUP),
    }
  }, [needle, data])

  const go = (to: string) => { onClose(); nav(to) }

  // Mouse-down anywhere outside the search box (or its results list) closes it and brings the header icons back.
  useEffect(() => {
    const onDown = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('.hdr-search, .search-pop')) onClose() }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [onClose])
  const empty = r && Object.values(r).every((x) => x.length === 0)

  return (
    <Popover
      isOpen={!!needle} onInteraction={(next) => { if (!next) setQ('') }}
      placement="bottom-end" minimal autoFocus={false} enforceFocus={false} popoverClassName="search-pop"
      content={
        <Menu className="search-results">
          {empty && <MenuItem disabled icon="search" text="No matches" />}
          {r?.pages.length ? <MenuDivider title="Pages" /> : null}
          {r?.pages.map((p) => <MenuItem key={p.to} icon={p.icon} text={p.label} onClick={() => go(p.to)} />)}
          {r?.workstreams.length ? <MenuDivider title="Workstreams" /> : null}
          {r?.workstreams.map((w) => <MenuItem key={w.id} icon="layers" text={w.name} onClick={() => go(`/workstreams/${w.id}`)} />)}
          {r?.milestones.length ? <MenuDivider title="Milestones" /> : null}
          {r?.milestones.map((m) => <MenuItem key={m.id} icon="flag" text={m.name} onClick={() => go(`/?m=${m.id}`)} />)}
          {r?.tasks.length ? <MenuDivider title="Tasks" /> : null}
          {r?.tasks.map((t) => <MenuItem key={t.id} icon="tick-circle" text={t.name} label={t.parent} onClick={() => go(`/?m=${t.milestone_id}`)} />)}
          {r?.decisions.length ? <MenuDivider title="Decisions and questions" /> : null}
          {r?.decisions.map((d) => <MenuItem key={d.id} icon="endorsed" text={d.name} label={d.parent} onClick={() => go(`/?m=${d.milestone_id}`)} />)}
          {r?.partners.length ? <MenuDivider title="Partners" /> : null}
          {r?.partners.map((p) => <MenuItem key={p.id} icon="people" text={p.name} onClick={() => go('/partners')} />)}
        </Menu>
      }
    >
      <InputGroup
        className="hdr-search" leftIcon="search" round autoFocus placeholder="Search milestones, tasks, partners…" aria-label="Search the site"
        value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
      />
    </Popover>
  )
}
