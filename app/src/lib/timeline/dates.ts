// Weekday-only date math for the timeline. Dates are 'YYYY-MM-DD' strings; no time zones involved.
// A "weekday index" counts Monday-Friday days from 1970-01-05 (a Monday). Saturdays and Sundays have no row of
// their own: they map to the index of the following Monday, i.e. the boundary between Friday and Monday.

const DAY = 86_400_000
const MONDAY_OFFSET = 4 // 1970-01-01 was a Thursday, so 1970-01-05 is day 4

const toDays = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / DAY)
}
const fromDays = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)

/** Weekday index of a date (weekends map to the next Monday's index). */
export function wdIndex(iso: string): number {
  const n = toDays(iso) - MONDAY_OFFSET
  const week = Math.floor(n / 7)
  const rem = n - week * 7 // 0 = Monday ... 6 = Sunday
  return week * 5 + Math.min(rem, 5)
}

export function isWeekend(iso: string): boolean {
  const n = toDays(iso) - MONDAY_OFFSET
  return n - Math.floor(n / 7) * 7 >= 5
}

/** The weekday (Mon-Fri) date at a weekday index. */
export function dateAtIndex(idx: number): string {
  const week = Math.floor(idx / 5)
  const rem = idx - week * 5
  return fromDays(week * 7 + rem + MONDAY_OFFSET)
}

export const todayIso = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ---------------------------------------------------------------- terms and months
// Spring = Jan-Apr, Summer = May-Aug, Fall = Sep-Dec (four months each).
export const TERM_NAMES = ['Spring', 'Summer', 'Fall'] as const
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const ymd = (y: number, m0: number, d = 1) => `${y}-${String(m0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export interface MonthSpan { key: string; label: string; short: string; start: string; firstIdx: number; count: number }
export interface TermSpan { key: string; label: string; start: string; firstIdx: number; count: number; months: MonthSpan[] }

/** Index (0-2) of the term containing a month (0-11). */
export const termOfMonth = (m0: number) => Math.floor(m0 / 4)

/** All terms covering [minIso, maxIso], whole terms only. */
export function buildTerms(minIso: string, maxIso: string): TermSpan[] {
  const y0 = Number(minIso.slice(0, 4)), t0 = termOfMonth(Number(minIso.slice(5, 7)) - 1)
  const y1 = Number(maxIso.slice(0, 4)), t1 = termOfMonth(Number(maxIso.slice(5, 7)) - 1)
  const terms: TermSpan[] = []
  for (let y = y0, t = t0; y < y1 || (y === y1 && t <= t1); t === 2 ? (y++, (t = 0)) : t++) {
    const months: MonthSpan[] = []
    for (let m = t * 4; m < t * 4 + 4; m++) {
      const start = ymd(y, m)
      const next = m === 11 ? ymd(y + 1, 0) : ymd(y, m + 1)
      months.push({ key: start, label: MONTH_NAMES[m], short: MONTH_NAMES[m].slice(0, 3), start, firstIdx: wdIndex(start), count: wdIndex(next) - wdIndex(start) })
    }
    terms.push({
      key: `${y}-${t}`, label: `${TERM_NAMES[t]} ${y}`, start: months[0].start, firstIdx: months[0].firstIdx,
      count: months.reduce((n, mo) => n + mo.count, 0), months,
    })
  }
  return terms
}

// ---------------------------------------------------------------- formatting
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const dowOf = (iso: string) => DOW[new Date(toDays(iso) * DAY).getUTCDay()]
/** "Mon, Feb 15, 2027" */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${dowOf(iso)}, ${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${y}`
}
/** "Feb 15, 2027" */
export const plainDate = (iso: string) => `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}`
/** "Feb 15" */
export const shortDate = (iso: string) => `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${Number(iso.slice(8, 10))}`

/** Today, or the next Monday if today is a weekend: the earliest date a new milestone can sit on. */
export function nextWeekday(from: string = todayIso()): string {
  return isWeekend(from) ? dateAtIndex(wdIndex(from)) : from
}
