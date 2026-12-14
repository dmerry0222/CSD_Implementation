import { memo } from 'react'
import { dateAtIndex, dowOf, type TermSpan } from '../../lib/timeline/dates'
import { MONTH_H, RAIL_DAY_W, RAIL_LABEL_W, RAIL_W, TERM_H, type Zoom } from '../../lib/timeline/layout'

/**
 * The date rail: term and month names (sticky) and date numbers. Each term/month is a block of exactly the right
 * height; its header is `position: sticky` with a negative bottom margin, so it takes no layout space and
 * simply rides at the top of the scroll area until the next term/month's block pushes it out.
 */
export const Rail = memo(function Rail({ terms, px, zoom }: { terms: TermSpan[]; px: number; zoom: Zoom }) {
  return (
    <div className="tl-rail" style={{ width: RAIL_W }}>
      {terms.map((t) => (
        <section key={t.key} className="tl-term" style={{ height: t.count * px }}>
          <div className="tl-term-head" style={{ height: TERM_H, marginBottom: -TERM_H, width: RAIL_LABEL_W }}>{t.label}</div>
          {t.months.map((m, mi) => {
            const lead = mi === 0 ? TERM_H : 0 // first month's header starts just below the term header
            return (
              <div key={m.key} className="tl-month" style={{ height: m.count * px }}>
                <div className="tl-month-head" style={{ top: TERM_H, height: MONTH_H, marginTop: lead, marginBottom: -(MONTH_H + lead), width: RAIL_LABEL_W }}>{m.label}</div>
                {zoom !== 'year' && Array.from({ length: m.count }, (_, i) => {
                  const iso = dateAtIndex(m.firstIdx + i)
                  const dow = dowOf(iso)
                  if (zoom === 'term' && dow !== 'Mon') return null
                  return (
                    <div key={iso} className={`tl-tick ${dow === 'Mon' ? 'is-mon' : ''}`} style={{ top: i * px, height: px, left: RAIL_LABEL_W, width: RAIL_DAY_W }}>
                      <span className="tl-tick-n">{Number(iso.slice(8))}</span>
                      {zoom === 'month' && <span className="tl-tick-d">{dow}</span>}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
})
