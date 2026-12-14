// Pure layout rules for the timeline. No React here, so the rules are easy to test.

export type Zoom = 'month' | 'term' | 'year'

// ---- CONFIG ----
// Pixels per weekday at each zoom level. Month zoom is roomy enough that milestones on neighboring days never
// share a row; year zoom is a dense overview.
export const PX_PER_DAY: Record<Zoom, number> = { month: 46, term: 22, year: 6 }
export const ZOOM_LABELS: Record<Zoom, string> = { month: 'Month', term: 'Term', year: 'Year' }

export const RAIL_LABEL_W = 92 // term + month names
export const RAIL_DAY_W = 44 // date numbers
export const RAIL_W = RAIL_LABEL_W + RAIL_DAY_W
export const LINE_X = 22 // x of the vertical line, measured from the left edge of the overlay
export const CARD_X = 50 // left edge of cards
export const CARD_H = 36 // height of a one-line card
export const CARD_GAP = 8
export const MIN_GAP = CARD_H + CARD_GAP // diamonds closer than this share a cluster
export const DIAMOND = 14
export const EVENT_H = 20 // height of an event's label line
export const TERM_H = 28
export const MONTH_H = 24
export const TOP_PAD = 340 // empty space above the first term (room for a "Depends on" card)
export const BOTTOM_PAD = 520
// ---- END CONFIG ----

export interface Placed { id: string; y: number }
export interface Group { key: string; y: number; ids: string[] }

/**
 * Groups items (already sorted by y) whose neighbors sit closer than `minGap`. A group of one is a plain
 * milestone; a group of two or more is drawn as a single cluster marker. The group's y is its first member's.
 */
export function clusterItems(items: Placed[], minGap = MIN_GAP): Group[] {
  const groups: Group[] = []
  let lastY = -Infinity
  for (const it of items) {
    const last = groups[groups.length - 1]
    if (last && it.y - lastY < minGap) last.ids.push(it.id)
    else groups.push({ key: it.id, y: it.y, ids: [it.id] })
    lastY = it.y
  }
  return groups
}

/**
 * The weekday-index window a milestone may be dragged within: strictly after everything it depends on and
 * strictly before everything that requires it. Either bound may be open (null).
 */
export function dragWindow(dependsOnIdx: number[], requiredForIdx: number[]): { min: number | null; max: number | null } {
  return {
    min: dependsOnIdx.length ? Math.max(...dependsOnIdx) + 1 : null,
    max: requiredForIdx.length ? Math.min(...requiredForIdx) - 1 : null,
  }
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * Where to write each event's label. A label sits level with its dot (`y`), but if that would overlap a milestone card (`cards` are the
 * cards' center ys) or an earlier label, it slides down just past it. Always downward, so dates still read top to bottom. Returns id -> label center y.
 */
export function placeEvents(events: Placed[], cards: number[], cardH = CARD_H, labelH = EVENT_H): Map<string, number> {
  const taken: [number, number][] = cards.map((y) => [y - cardH / 2, y + cardH / 2])
  const out = new Map<string, number>()
  for (const ev of [...events].sort((a, b) => a.y - b.y)) {
    let y = ev.y
    taken.sort((a, b) => a[0] - b[0])
    for (const [top, bottom] of taken) if (y - labelH / 2 < bottom && y + labelH / 2 > top) y = bottom + labelH / 2
    out.set(ev.id, y)
    taken.push([y - labelH / 2, y + labelH / 2])
  }
  return out
}
