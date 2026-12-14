import { Button, InputGroup } from '@blueprintjs/core'
import { useEffect, useRef, useState } from 'react'

/** ISO (2026-12-13) <-> m/d/yy (12/13/26). */
const show = (iso: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}/${iso.slice(2, 4)}` : '')
function parse(text: string): string | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text.trim())
  if (!m) return null
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  const d = new Date(Date.UTC(year, Number(m[1]) - 1, Number(m[2])))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== Number(m[1]) - 1 || d.getUTCDate() !== Number(m[2])) return null
  return d.toISOString().slice(0, 10)
}

/** A narrow date box you type into as m/d/yy (m/d/yyyy also works), with a calendar button that opens the browser's date picker. Commits on blur or Enter; empty clears; anything unreadable is undone. */
export function ShortDateInput({ value, onChange, label }: { value: string; onChange: (iso: string) => void; label: string }) {
  const [text, setText] = useState(show(value))
  useEffect(() => setText(show(value)), [value])
  const commit = () => {
    if (!text.trim()) { onChange(''); return }
    const iso = parse(text)
    if (iso) onChange(iso)
    else setText(show(value))
  }
  const native = useRef<HTMLInputElement>(null)
  const openPicker = () => { try { native.current?.showPicker() } catch { native.current?.focus() } }
  return (
    <InputGroup className="short-date" inputMode="numeric" placeholder="m/d/yy" aria-label={label} value={text}
      onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      rightElement={<>
        <Button minimal small icon="calendar" aria-label={`Pick ${label.toLowerCase()} from a calendar`} onClick={openPicker} />
        {/* The browser's own picker, invisible; the button above opens it and its choice flows through onChange. */}
        <input ref={native} type="date" className="short-date-native" tabIndex={-1} aria-hidden="true" value={value} onChange={(e) => onChange(e.target.value)} />
      </>} />
  )
}
