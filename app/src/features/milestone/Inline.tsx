import { HTMLSelect, Icon } from '@blueprintjs/core'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { plainDate } from '../../lib/timeline/dates'

/** Grows the textarea to fit its text as it wraps. (The user cannot drag it bigger; CSS removes the resize handle.) */
export function useAutosize(ref: React.RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [ref, value])
}

const activate = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }

/**
 * Looks like ordinary page text. For an admin (`editable`) a click turns it into a text box that grows as the text wraps;
 * it saves when you click away or press Enter (Ctrl+Enter if it allows several lines), and Esc puts the old text back.
 */
export function InlineText({ value, onCommit, editable, multiline, required, placeholder, label, className = '' }: {
  value: string; onCommit: (v: string) => void; editable: boolean; multiline?: boolean; required?: boolean
  placeholder?: string; label?: string; className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (!editing) setDraft(value) }, [value, editing])
  useAutosize(ref, draft)
  useEffect(() => {
    const el = ref.current
    if (editing && el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) }
  }, [editing])

  if (!editable) return value ? <span className={`it-static ${className}`}>{value}</span> : null
  if (!editing) {
    return (
      <span role="button" tabIndex={0} className={`it ${className}`} aria-label={label ? `Edit ${label}` : undefined} title="Click to edit"
        onClick={() => setEditing(true)} onKeyDown={activate(() => setEditing(true))}>
        {value || <span className="muted">{placeholder ?? 'Click to edit'}</span>}
      </span>
    )
  }
  const finish = () => {
    const v = draft.trim()
    setEditing(false)
    if (v === value.trim() || (required && !v)) { setDraft(value); return }
    onCommit(v)
  }
  return (
    <textarea ref={ref} className="bp6-input ed-ta" rows={1} aria-label={label} placeholder={placeholder} value={draft}
      onChange={(e) => setDraft(multiline ? e.target.value : e.target.value.replace(/\n/g, ' '))} onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setDraft(value); setEditing(false) }
        else if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.blur() }
      }} />
  )
}

/** A value shown as plain page content with a small pencil; for an admin, clicking it swaps in a dropdown. */
export function InlineSelect({ editable, display, value, options, onCommit, label }: {
  editable: boolean; display: ReactNode; value: string; options: { value: string; label: string }[]; onCommit: (v: string) => void; label: string
}) {
  const [editing, setEditing] = useState(false)
  if (!editable) return <>{display}</>
  if (!editing) {
    return (
      <span role="button" tabIndex={0} className="it it-pick" aria-label={`Edit ${label}`} title="Click to edit" onClick={() => setEditing(true)} onKeyDown={activate(() => setEditing(true))}>
        {display}<Icon icon="edit" size={12} className="it-icon" />
      </span>
    )
  }
  return (
    <HTMLSelect autoFocus value={value} aria-label={label} onChange={(e) => { setEditing(false); if (e.target.value !== value) onCommit(e.target.value) }} onBlur={() => setEditing(false)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </HTMLSelect>
  )
}

/** A date shown as page text with a small pencil; clicking it shows a date picker that saves when you click away or press Enter. */
export function InlineDate({ editable, value, display, empty = 'Add a date', onCommit, label, max }: {
  /** `max` (an ISO date) is the latest date the picker offers. */
  max?: string; editable: boolean; value: string | null; display?: ReactNode; empty?: string; onCommit: (iso: string | null) => void; label: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ?? '')
  useEffect(() => { if (!editing) setDraft(value ?? '') }, [value, editing])
  const shown = value ? (display ?? plainDate(value)) : <span className="muted">{empty}</span>
  if (!editable) return value ? <>{shown}</> : null
  if (!editing) {
    return (
      <span role="button" tabIndex={0} className="it it-pick" aria-label={`Edit ${label}`} title="Click to edit" onClick={() => setEditing(true)} onKeyDown={activate(() => setEditing(true))}>
        {shown}<Icon icon="edit" size={12} className="it-icon" />
      </span>
    )
  }
  const finish = () => { setEditing(false); if ((draft || null) !== value) onCommit(draft || null) }
  return (
    <input type="date" autoFocus className="bp6-input ed-date" max={max} aria-label={label} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={finish}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { setDraft(value ?? ''); setEditing(false) } }} />
  )
}
