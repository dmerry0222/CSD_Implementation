import { Button, NonIdealState, SegmentedControl, Spinner, Tooltip } from '@blueprintjs/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronUp } from '../../components/icons'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useWrite } from '../../lib/useWrite'
import { useTimelineData, type TimelineData } from '../../hooks/useTimelineData'
import { isConnected, supabase } from '../../lib/supabase'
import { buildTerms, dateAtIndex, isWeekend, longDate, shortDate, todayIso, wdIndex } from '../../lib/timeline/dates'
import {
  CARD_H, CARD_X, EVENT_H, LINE_X, PX_PER_DAY, RAIL_W, TOP_PAD, BOTTOM_PAD, ZOOM_LABELS,
  clamp, clusterItems, dragWindow, placeEvents, type Zoom,
} from '../../lib/timeline/layout'
import { showToast } from '../../shell/toaster'
import type { Milestone, TimelineEvent } from '../../types/db'
import { Dropdown } from './Dropdown'
import { EventDialog } from './EventDialog'
import { FocusPanel } from './FocusPanel'
import { WorkstreamIcon } from '../../components/WorkstreamIcon'
import { Chevron, CloseButton, Diamond, onActivate } from './Pieces'
import { Rail } from './Rail'

const ORDER = (a: Milestone, b: Milestone) => a.on_date.localeCompare(b.on_date) || a.sort_order - b.sort_order || a.name.localeCompare(b.name)

export function Timeline() {
  const { data, isLoading, error } = useTimelineData()
  if (!isConnected) return <NonIdealState icon="offline" title="Not connected" description="Add the Supabase URL and key to app/.env to load the timeline." />
  if (isLoading) return <div className="tl-center"><Spinner /></div>
  if (error || !data) return <NonIdealState icon="error" title="Could not load the timeline" description={error instanceof Error ? error.message : undefined} />
  return <TimelineView data={data} />
}

// x/y are mouse (screen) pixels; scale converts screen pixels to the page's CSS pixels (the UI runs under CSS zoom)
interface DragState { id: string; idx: number; x: number; y: number; scale: number }

function TimelineView({ data }: { data: TimelineData }) {
  const auth = useAuth()
  const write = useWrite()
  const qc = useQueryClient()
  const nav = useNavigate()
  // View state lives in the URL (#/?z=month&ws=<id>&m=<milestone>), so it survives leaving the page and coming back.
  const [params, setParams] = useSearchParams()
  // Several changes can land before React re-renders (e.g. a click outside the spotlight that also changes the zoom), so each
  // patch builds on the previous one through a ref instead of the last rendered params.
  const latest = useRef(params)
  latest.current = params
  const patch = useCallback((changes: Record<string, string | null>) => {
    const next = new URLSearchParams(latest.current)
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k) }
    latest.current = next
    setParams(next, { replace: true })
  }, [setParams])
  const zParam = params.get('z')
  const zoom: Zoom = zParam === 'month' || zParam === 'year' ? zParam : 'term'
  const wsParam = params.get('ws')
  const wsFilter = wsParam && data.workstreams.some((w) => w.id === wsParam) ? wsParam : null
  const focusId = params.get('m')
  const setZoom = (z: Zoom) => patch({ z: z === 'term' ? null : z })
  const setWsFilter = (id: string | null) => patch({ ws: id })
  const setFocusId = (id: string | null) => patch({ m: id })
  const [openCluster, setOpenCluster] = useState<string | null>(null)
  // Admin: the event dialog. `{}` adds a new event; `{ ev }` edits that one.
  const [eventEdit, setEventEdit] = useState<{ ev?: TimelineEvent } | null>(null)
  const justDragged = useRef(false)
  const [drag, setDrag] = useState<DragState | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const depRef = useRef<HTMLDivElement>(null)
  const anchor = useRef<number | null>(null) // weekday offset at the viewport center, kept across zoom changes

  const px = PX_PER_DAY[zoom]
  const today = todayIso()

  // ---------------------------------------------------------------- lookups
  const maps = useMemo(() => {
    const msById = new Map(data.milestones.map((m) => [m.id, m]))
    const dependsOn = new Map<string, string[]>()
    const requiredFor = new Map<string, string[]>()
    for (const d of data.deps) {
      dependsOn.set(d.milestone_id, [...(dependsOn.get(d.milestone_id) ?? []), d.depends_on_id])
      requiredFor.set(d.depends_on_id, [...(requiredFor.get(d.depends_on_id) ?? []), d.milestone_id])
    }
    return {
      msById, dependsOn, requiredFor,
      statusById: new Map(data.statuses.map((s) => [s.id, s])),
      wsById: new Map(data.workstreams.map((w) => [w.id, w])),
      personById: new Map(data.people.map((p) => [p.id, p])),
    }
  }, [data])

  // The domain: whole terms covering every milestone, event, and today.
  const { terms, baseIdx, totalDays } = useMemo(() => {
    const dates = [...data.milestones.map((m) => m.on_date), ...data.events.map((e) => e.on_date), today].sort()
    const t = buildTerms(dates[0], dates[dates.length - 1])
    return { terms: t, baseIdx: t[0].firstIdx, totalDays: t.reduce((n, x) => n + x.count, 0) }
  }, [data, today])

  const yOf = useCallback((iso: string) => (wdIndex(iso) - baseIdx + (isWeekend(iso) ? 0 : 0.5)) * px, [baseIdx, px])
  const totalH = totalDays * px

  // ---------------------------------------------------------------- what is visible
  const visible = useMemo(() => {
    return data.milestones.filter((m) => !wsFilter || m.workstream_id === wsFilter).sort(ORDER)
  }, [data.milestones, wsFilter])

  const groups = useMemo(() => clusterItems(visible.map((m) => ({ id: m.id, y: yOf(m.on_date) }))), [visible, yOf])
  // Event labels are written on the line beside their dots, sliding down past any milestone card or earlier label they would cover.
  const eventY = useMemo(() => placeEvents(data.events.map((e) => ({ id: e.id, y: yOf(e.on_date) })), groups.map((g) => g.y)), [data.events, groups, yOf])

  // ---------------------------------------------------------------- scrolling
  const scrollToY = useCallback((y: number, offset = 110, smooth = true) => {
    scrollRef.current?.scrollTo({ top: Math.max(0, TOP_PAD + y - offset), behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  // First paint: land on today.
  const landed = useRef(false)
  useLayoutEffect(() => { if (!landed.current) { landed.current = true; if (!focusId) scrollToY(yOf(today), 160, false) } }, [scrollToY, yOf, today, focusId])

  // Keep the same date in the middle of the view when the zoom changes.
  const changeZoom = (z: Zoom) => {
    const sc = scrollRef.current
    if (sc) anchor.current = (sc.scrollTop + sc.clientHeight / 2 - TOP_PAD) / px
    setZoom(z)
  }
  useLayoutEffect(() => {
    const sc = scrollRef.current
    if (sc && anchor.current != null) { sc.scrollTop = TOP_PAD + anchor.current * px - sc.clientHeight / 2; anchor.current = null }
  }, [px])

  const jumpItems = [
    { key: 'today', text: 'Today', icon: 'calendar' as const, onSelect: () => scrollToY(yOf(today), 160) },
    ...terms.map((t) => ({ key: t.key, text: t.label, onSelect: () => scrollToY((t.firstIdx - baseIdx) * px, 0) })),
  ]

  // ---------------------------------------------------------------- focus mode
  const focused = focusId ? maps.msById.get(focusId) : undefined
  const focusY = focused ? yOf(focused.on_date) : 0

  const firstFocus = useRef(true) // arriving with a milestone already focused: jump there instead of gliding from the top
  useLayoutEffect(() => {
    if (!focused) return
    const depH = depRef.current ? depRef.current.offsetHeight + 8 : 0
    scrollToY(focusY, depH + 28, !firstFocus.current)
    firstFocus.current = false
  }, [focused, focusY, scrollToY])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.item-dialog-portal')) { patch({ m: null }); setOpenCluster(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [patch])

  // Click outside to close, like a small modal: any pointer-down outside the open spotlight or expanded cluster dismisses it.
  // (Elements inside carry data-tl-keep. Scrolling never closes it, and the opening click has already happened.)
  useEffect(() => {
    if (!focusId && !openCluster) return
    const onDown = (e: globalThis.PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-tl-keep], .item-dialog-portal')) return
      if (focusId) patch({ m: null })
      setOpenCluster(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [focusId, openCluster, patch])
  const focusMilestone = (id: string) => { setOpenCluster(null); setFocusId(id) }

  const refs = (ids: string[] | undefined) => (ids ?? []).map((id) => maps.msById.get(id)).filter((m): m is Milestone => !!m).sort(ORDER)

  // ---------------------------------------------------------------- dragging (admins)
  const move = useMutation({
    mutationFn: async ({ id, date }: { id: string; date: string }) => {
      const { error: err } = await supabase!.from('milestones').update({ on_date: date }).eq('id', id)
      if (err) throw err
    },
    onMutate: async ({ id, date }) => {
      await qc.cancelQueries({ queryKey: ['timeline'] })
      const prev = qc.getQueryData<TimelineData>(['timeline'])
      if (prev) qc.setQueryData<TimelineData>(['timeline'], { ...prev, milestones: prev.milestones.map((m) => (m.id === id ? { ...m, on_date: date } : m)) })
      return { prev }
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['timeline'], ctx.prev)
      showToast({ intent: 'danger', message: `Could not move the milestone: ${err instanceof Error ? err.message : 'unknown error'}` })
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['timeline'] }),
  })

  const startDrag = (e: PointerEvent, m: Milestone) => {
    if (!auth.isAdmin || e.button !== 0) return
    e.preventDefault(); e.stopPropagation()
    const win = dragWindow(refs(maps.dependsOn.get(m.id)).map((d) => wdIndex(d.on_date)), refs(maps.requiredFor.get(m.id)).map((d) => wdIndex(d.on_date)))
    const startIdx = wdIndex(m.on_date)
    const pointer = { x: e.clientX, y: e.clientY }
    // Mouse coordinates are in screen pixels but layout math is in CSS pixels; the ratio is the page zoom.
    const body = bodyRef.current!
    const scale = body.getBoundingClientRect().height / body.offsetHeight || 1
    let moved = false

    // The weekday under the pointer, held inside the allowed window (earlier than anything it requires, later than what it depends on).
    const target = () => {
      const top = body.getBoundingClientRect().top
      let idx = clamp(baseIdx + Math.floor((pointer.y - top) / scale / px), baseIdx, baseIdx + totalDays - 1)
      if (win.min != null) idx = Math.max(idx, win.min)
      if (win.max != null) idx = Math.min(idx, win.max)
      return idx
    }
    const update = () => setDrag({ id: m.id, idx: target(), x: pointer.x, y: pointer.y, scale })

    let raf = 0
    const autoscroll = () => {
      const sc = scrollRef.current!
      const r = sc.getBoundingClientRect(), edge = 70
      const v = pointer.y < r.top + edge ? -(r.top + edge - pointer.y) / 3 : pointer.y > r.bottom - edge ? (pointer.y - (r.bottom - edge)) / 3 : 0
      if (v) { sc.scrollTop += v; update() }
      raf = requestAnimationFrame(autoscroll)
    }
    const onMove = (ev: PointerEvent | globalThis.PointerEvent) => { pointer.x = ev.clientX; pointer.y = ev.clientY; moved = true; update() }
    const finish = () => {
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', finish); window.removeEventListener('pointercancel', finish)
      cancelAnimationFrame(raf); document.body.classList.remove('tl-dragging')
      const idx = target()
      setDrag(null)
      if (moved && idx !== startIdx) move.mutate({ id: m.id, date: dateAtIndex(idx) })
      if (moved) { justDragged.current = true; setTimeout(() => { justDragged.current = false }, 0) }
    }
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', finish); window.addEventListener('pointercancel', finish)
    document.body.classList.add('tl-dragging')
    raf = requestAnimationFrame(autoscroll)
    update()
  }

  // ---------------------------------------------------------------- rendering helpers
  const color = (m: Milestone) => maps.statusById.get(m.status_id)?.hex_code ?? '#8C95A1'
  const wsOf = (m: Milestone) => (m.workstream_id ? maps.wsById.get(m.workstream_id) : undefined)
  const wsIcon = (m: Milestone) => <WorkstreamIcon name={wsOf(m)?.lucide_icon} hex={wsOf(m)?.hex_code} />
  const handle = (m: Milestone) => (auth.isAdmin ? (e: PointerEvent) => startDrag(e, m) : undefined)
  const todayY = yOf(today)
  const weekOffset = ((5 - (baseIdx % 5)) % 5) * px // aligns the faint week lines with Mondays

  const wsItems = [
    { key: 'all', text: 'All workstreams', active: !wsFilter, onSelect: () => setWsFilter(null) },
    ...data.workstreams.sort((a, b) => a.sort_order - b.sort_order).map((w) => ({
      key: w.id, text: w.name, active: wsFilter === w.id, onSelect: () => setWsFilter(w.id),
      icon: <WorkstreamIcon name={w.lucide_icon} hex={w.hex_code} />,
    })),
  ]

  const card = (m: Milestone, y: number, extra?: string) => (
    <div key={m.id} role="button" tabIndex={0} className={`tl-card tl-row is-click ${extra ?? ''}`} style={{ top: y - CARD_H / 2, left: CARD_X }}
      title={`${m.name} · ${longDate(m.on_date)}`} onClick={() => setFocusId(m.id)} onKeyDown={onActivate(() => setFocusId(m.id))}>
      {wsIcon(m)}
      <span className="tl-card-name truncate grow">{m.name}</span>
      <span className="tl-card-date">{shortDate(m.on_date)}</span>
      <Chevron />
    </div>
  )

  return (
    <div className={`tl ${focused ? 'is-focus' : ''}`}>
      <div className="tl-toolbar">
        <h2>Implementation Timeline</h2>
        <div className="tl-controls">
          <Dropdown label="Jump to…" icon="arrow-down" items={jumpItems} />
          <Dropdown label={wsFilter ? maps.wsById.get(wsFilter)?.name ?? 'Workstream' : 'All workstreams'} icon="filter" items={wsItems} />
          {auth.isAdmin && <Button variant="outlined" icon="plus" text="Event" onClick={() => setEventEdit({})} />}
          <SegmentedControl small value={zoom} onValueChange={(v) => changeZoom(v as Zoom)} options={(Object.keys(ZOOM_LABELS) as Zoom[]).map((z) => ({ value: z, label: ZOOM_LABELS[z] }))} />
        </div>
      </div>

      <div className="tl-scroll" ref={scrollRef}>
        <div className="tl-body" ref={bodyRef} style={{ height: totalH, marginTop: TOP_PAD, marginBottom: BOTTOM_PAD }}>
          <Rail terms={terms} px={px} zoom={zoom} />
          <div className="tl-overlay" style={{ left: RAIL_W, ['--week-offset' as string]: `${weekOffset}px`, ['--week-h' as string]: `${5 * px}px` }}>
            <div className="tl-line" style={{ left: LINE_X }} />
            <div className="tl-today" style={{ top: todayY }}><span>Today</span></div>

            {!focused && data.events.map((ev) => {
              const dotY = yOf(ev.on_date)
              const edit = auth.isAdmin ? () => setEventEdit({ ev }) : undefined
              return (
                <div key={ev.id}>
                  <span className={`tl-event ${edit ? 'is-edit' : ''}`} style={{ left: LINE_X - 4, top: dotY - 4 }} onClick={edit} />
                  <div className={`tl-event-label ${edit ? 'is-edit' : ''}`} style={{ left: CARD_X, top: (eventY.get(ev.id) ?? dotY) - EVENT_H / 2, height: EVENT_H }}
                    {...(edit ? { role: 'button', tabIndex: 0, title: 'Click to edit this event', onClick: edit, onKeyDown: onActivate(edit) } : {})}>
                    <span className="truncate">{ev.name}</span><span className="tl-event-date">{shortDate(ev.on_date)}</span>
                  </div>
                </div>
              )
            })}

            {!focused && groups.map((g) => {
              if (g.ids.length === 1) {
                const m = maps.msById.get(g.ids[0])!
                const dragging = drag?.id === m.id
                return (
                  <div key={g.key}>
                    <Diamond color={color(m)} x={LINE_X} y={g.y} grab={auth.isAdmin} label={`${m.name}, ${longDate(m.on_date)}`} onPointerDown={handle(m)} onClick={() => { if (!justDragged.current) setFocusId(m.id) }} />
                    {card(m, g.y, dragging ? 'is-dim' : '')}
                  </div>
                )
              }
              const members = g.ids.map((id) => maps.msById.get(id)!)
              const isOpen = openCluster === g.key
              return (
                <div key={g.key}>
                  <button type="button" className="tl-cluster" data-tl-keep={isOpen ? '' : undefined} style={{ left: LINE_X - 11, top: g.y - 11 }} aria-label={`${members.length} milestones`} onClick={() => setOpenCluster(isOpen ? null : g.key)}><i /><i /></button>
                  {!isOpen ? (
                    <div role="button" tabIndex={0} className="tl-card tl-row is-cluster is-click" style={{ top: g.y - CARD_H / 2, left: CARD_X }}
                      onClick={() => setOpenCluster(g.key)} onKeyDown={onActivate(() => setOpenCluster(g.key))}>
                      <span className="tl-card-name truncate grow">{members.length} milestones</span>
                      <Chevron />
                    </div>
                  ) : (
                    <div className="tl-stack" data-tl-keep style={{ top: g.y - CARD_H / 2, left: CARD_X }}>
                      <div role="button" tabIndex={0} className="tl-card tl-row is-cluster is-click" onClick={() => setOpenCluster(null)} onKeyDown={onActivate(() => setOpenCluster(null))}>
                        <span className="tl-card-name truncate grow">{members.length} milestones</span>
                        <CloseButton onClick={() => setOpenCluster(null)} label="Collapse" />
                      </div>
                      <div className="tl-bracket">
                        {members.map((m) => (
                          <div key={m.id} role="button" tabIndex={0} className={`tl-card tl-row is-click ${drag?.id === m.id ? 'is-dim' : ''}`} 
                            title={`${m.name} · ${longDate(m.on_date)}`} onClick={() => focusMilestone(m.id)} onKeyDown={onActivate(() => focusMilestone(m.id))}>
                            <Diamond color={color(m)} grab={auth.isAdmin} label={`${m.name}, ${longDate(m.on_date)}`} onPointerDown={handle(m)} onClick={() => { if (!justDragged.current) focusMilestone(m.id) }} />
                            {wsIcon(m)}
                            <span className="tl-card-name truncate grow">{m.name}</span>
                            <span className="tl-card-date">{shortDate(m.on_date)}</span>
                            <Chevron />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}

            {focused && (
              <>
                <Diamond keep color={color(focused)} x={LINE_X} y={focusY} label={focused.name} />
                <div className="tl-focus" data-tl-keep style={{ top: focusY - CARD_H / 2, left: CARD_X }}>
                  <FocusPanel
                    m={focused} ws={wsOf(focused)} status={maps.statusById.get(focused.status_id)} statusById={maps.statusById}
                    lead={focused.lead_id ? maps.personById.get(focused.lead_id) : undefined}
                    deps={refs(maps.dependsOn.get(focused.id))} reqs={refs(maps.requiredFor.get(focused.id))}
                    criteria={data.criteria.filter((c) => c.milestone_id === focused.id)} tasks={data.tasks.filter((t) => t.milestone_id === focused.id)}
                    decisions={data.decisions.filter((d) => d.milestone_id === focused.id)} links={data.links.filter((l) => l.milestone_id === focused.id)}
                    depRef={depRef} onFocus={setFocusId} onClose={() => setFocusId(null)} onOpenDetails={() => nav(`/milestone/${focused.id}`)}
                    data={data} editable={auth.isAdmin} write={write}
                  />
                </div>
              </>
            )}

            {drag && <Diamond ghost color={color(maps.msById.get(drag.id)!)} x={LINE_X} y={(drag.idx - baseIdx + 0.5) * px} label="New date" />}
          </div>
        </div>
      </div>

      {drag && <div className="tl-drag-tip" style={{ left: drag.x / drag.scale + 18, top: drag.y / drag.scale + 10 }}>{longDate(dateAtIndex(drag.idx))}</div>}
      {!focused && (
        <Tooltip content="Back to today" placement="left" compact>
          <button type="button" className="tl-fab" aria-label="Back to today" onClick={() => scrollToY(todayY, 160)}><ChevronUp size={16} /> Today</button>
        </Tooltip>
      )}
      {eventEdit && <EventDialog isOpen onClose={() => setEventEdit(null)} event={eventEdit.ev} />}
    </div>
  )
}
