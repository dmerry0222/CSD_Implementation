import { ChevronRight, X } from '../../components/icons'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'
import { textOn } from '../../lib/color'
import type { Milestone, Status } from '../../types/db'

export function StatusPill({ status }: { status: Status | undefined }) {
  if (!status) return null
  return <span className="tl-pill" style={{ background: status.hex_code, color: textOn(status.hex_code) }}>{status.name}</span>
}

/** Status-colored diamond. With onPointerDown it is a drag handle (admins). */
export function Diamond({ color, x, y, grab, ghost, keep, label, onPointerDown, onClick }: {
  color: string; x?: number; y?: number; grab?: boolean; ghost?: boolean; keep?: boolean; label: string
  onPointerDown?: (e: PointerEvent) => void; onClick?: () => void
}) {
  const pos: CSSProperties = x == null ? {} : { left: x - 8, top: (y ?? 0) - 8 }
  return (
    <button type="button" aria-label={label} title={label} className={`tl-diamond ${grab ? 'is-grab' : ''} ${ghost ? 'is-ghost' : ''}`}
      style={{ ...pos, ['--dia' as string]: color }} data-tl-keep={keep ? '' : undefined} onPointerDown={onPointerDown} onClick={(e) => { e.stopPropagation(); onClick?.() }}><span /></button>
  )
}

/** Faint arrow at the end of a clickable card; brightens on hover. Decorative: the whole card is the control. */
export function Chevron() {
  return <span className="tl-chev" aria-hidden><ChevronRight size={16} /></span>
}

/** Enter or Space activates a card that is not a native button. */
export const onActivate = (fn: () => void) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }
export function CloseButton({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" className="tl-icon-btn" aria-label={label} title={label} onClick={onClick}><X size={16} /></button>
}

/** One row of a "Depends on" / "Required for" card: colored triangle, one-line name, plus to switch focus. */
export function RelationRow({ m, status, dir, onFocus }: { m: Milestone; status: Status | undefined; dir: 'up' | 'down'; onFocus: (id: string) => void }) {
  return (
    <div className="tl-rel-row is-click" role="button" tabIndex={0} title={`Focus on ${m.name}`} onClick={() => onFocus(m.id)} onKeyDown={onActivate(() => onFocus(m.id))}>
      <span className={`tl-tri is-${dir}`} style={{ ['--tri' as string]: status?.hex_code ?? 'var(--tk-text-muted)' }} aria-hidden />
      <span className="truncate grow" title={m.name}>{m.name}</span>
      <Chevron />
    </div>
  )
}

export function Collapsible({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return (
    <details className="tl-sec">
      <summary><span className="tl-sec-caret" aria-hidden />{title} <span className="muted">({count})</span></summary>
      <div className="tl-sec-body">{children}</div>
    </details>
  )
}
