import { Button, Checkbox, HTMLSelect, Tag, Tooltip } from '@blueprintjs/core'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useMilestoneNotes } from '../../hooks/useMilestoneNotes'
import { longDate, plainDate, todayIso } from '../../lib/timeline/dates'
import type { Write } from '../../lib/useWrite'
import { showToast } from '../../shell/toaster'
import type { Decision, LinkRow, Milestone, SuccessCriterion, Task } from '../../types/db'
import { useAutosize, InlineText } from './Inline'
import type { ItemRef } from './ItemDialog'

const stamp = () => new Date().toISOString()
const none = (text = 'None yet.') => <p className="muted">{text}</p>
const WEB = /^https?:\/\/\S+$/i
const badUrl = () => showToast({ intent: 'warning', message: 'Enter a full web address starting with http:// or https://' })

/** Section heading with an optional right-aligned action (the outlined "+ Task" style button). */
function SectionHead({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return <div className="sec-head"><h3>{title}</h3>{action}</div>
}
export function AddButton({ label, onClick, disabled, tip }: { label: string; onClick: () => void; disabled?: boolean; tip?: string }) {
  const btn = <Button variant="outlined" size="small" icon="plus" text={label} disabled={disabled} onClick={onClick} />
  return disabled && tip ? <Tooltip content={tip} placement="left"><span>{btn}</span></Tooltip> : btn
}

/** Archive instead of delete: the row stays in the database but disappears from the site. Shown on hover. */
function Remove({ onClick, label }: { onClick: () => void; label: string }) {
  return <Button className="rm" minimal small icon="cross" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClick() }} />
}

/** The field that appears after pressing a "+ Thing" button. Enter or clicking away saves (if not empty); Esc or an empty field cancels. */
export function NewItem({ placeholder, onSave, onClose }: { placeholder: string; onSave: (text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)
  useAutosize(ref, text)
  const finish = async () => {
    if (done.current) return
    done.current = true
    const t = text.trim()
    if (t && !(await onSave(t))) { done.current = false; ref.current?.focus(); return }
    onClose()
  }
  return (
    <textarea ref={ref} autoFocus className="bp6-input ed-ta ed-new" rows={1} placeholder={placeholder} aria-label={placeholder} value={text}
      onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))} onBlur={() => void finish()}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void finish() } else if (e.key === 'Escape') { done.current = true; onClose() } }} />
  )
}

// ---------------------------------------------------------------------- clickable rows
/** What a row opens in the item dialog. */
export type OpenItem = (item: ItemRef) => void

/** A list row that opens the item's dialog when clicked or when Enter is pressed. Controls inside it must stop propagation. */
function Row({ onOpen, className = '', children }: { onOpen: () => void; className?: string; children: ReactNode }) {
  return (
    <li role="button" tabIndex={0} className={`item-row ${className}`} onClick={onOpen}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen() } }}>
      {children}
    </li>
  )
}

/** A checkbox in a row. Admins can toggle it; for visitors it is just an open or checked box that does nothing (not greyed out). */
function RowCheck({ checked, editable, label, onToggle }: { checked: boolean; editable: boolean; label: string; onToggle: (v: boolean) => void }) {
  return (
    <span className="row-check" onClick={(e) => e.stopPropagation()}>
      <Checkbox inline className={`ed-check ${editable ? '' : 'ro-check'}`} checked={checked} aria-label={label} tabIndex={editable ? 0 : -1}
        onChange={(e) => { if (editable) onToggle(e.currentTarget.checked) }} />
    </span>
  )
}

// ------------------------------------------------------------------ success criteria
export function Criteria({ milestoneId, items, editable, write, onOpen }: { milestoneId: string; items: SuccessCriterion[]; editable: boolean; write: Write; onOpen: OpenItem }) {
  const [adding, setAdding] = useState(false)
  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order)
  if (!editable && sorted.length === 0) return null // visitors never see an empty section
  return (
    <div className="detail-section">
      <SectionHead title={`Success criteria (${sorted.filter((c) => c.is_met).length}/${sorted.length})`} action={editable && <AddButton label="Criterion" onClick={() => setAdding(true)} />} />
      {sorted.length === 0 && !adding && none()}
      <ul className="detail-list">
        {sorted.map((c) => (
          <Row key={c.id} className={c.is_met ? 'is-done' : ''} onOpen={() => onOpen({ kind: 'criterion', id: c.id })}>
            <RowCheck checked={c.is_met} editable={editable} label="Met" onToggle={(is_met) => void write((sb) => sb.from('success_criteria').update({ is_met, ...('met_on' in c ? { met_on: is_met ? todayIso() : null } : {}) }).eq('id', c.id))} />
            <span className="item-text grow">{c.text}</span>
            {editable && <Remove label="Remove criterion" onClick={() => void write((sb) => sb.from('success_criteria').update({ archived_on: stamp() }).eq('id', c.id))} />}
          </Row>
        ))}
      </ul>
      {adding && <NewItem placeholder="New success criterion" onClose={() => setAdding(false)}
        onSave={(text) => write((sb) => sb.from('success_criteria').insert({ milestone_id: milestoneId, text, sort_order: Math.max(-1, ...sorted.map((c) => c.sort_order)) + 1 }))} />}
    </div>
  )
}

// ------------------------------------------------------------------------------ tasks
/** The date a task row shows: when it was completed once done, otherwise when it is due. Everything else is in the dialog. */
export const taskDate = (t: Task) => (t.is_complete ? t.completed_on ?? t.due_on : t.due_on)

/** Rows are: checkbox, date, task name (one line, cut with an ellipsis). The date column has a fixed width so every name lines up. */
export function Tasks({ milestoneId, items, editable, write, onOpen, target }: { milestoneId: string; items: Task[]; editable: boolean; write: Write; onOpen: OpenItem; target: string }) {
  const [adding, setAdding] = useState(false)
  if (!editable && items.length === 0) return null
  return (
    <div className="detail-section">
      <SectionHead title={`Tasks (${items.filter((t) => t.is_complete).length}/${items.length})`} action={editable && <AddButton label="Task" onClick={() => setAdding(true)} />} />
      {items.length === 0 && !adding && none()}
      <ul className="detail-list">
        {items.map((t) => {
          const date = taskDate(t)
          return (
            <Row key={t.id} className={`task-row ${t.is_complete ? 'is-done' : ''}`} onOpen={() => onOpen({ kind: 'task', id: t.id })}>
              <RowCheck checked={t.is_complete} editable={editable} label="Complete"
                onToggle={(done) => void write((sb) => sb.from('tasks').update({ is_complete: done, completed_on: done ? todayIso() : null }).eq('id', t.id))} />
              <span className="task-date muted small">{date ? plainDate(date) : ''}</span>
              <span className="item-text truncate" title={t.name}>{t.name}</span>
              {editable && <Remove label="Remove task" onClick={() => void write((sb) => sb.from('tasks').update({ archived_on: stamp() }).eq('id', t.id))} />}
            </Row>
          )
        })}
      </ul>
      {adding && <NewItem placeholder={`New task (due on or before ${plainDate(target)})`} onClose={() => setAdding(false)} onSave={(name) => write((sb) => sb.from('tasks').insert({ milestone_id: milestoneId, name }))} />}
    </div>
  )
}

// ------------------------------------------------- decisions (decided) and open questions
export function Decisions({ milestoneId, items, decided, editable, write, onOpen }: { milestoneId: string; items: Decision[]; decided: boolean; editable: boolean; write: Write; onOpen: OpenItem }) {
  const [adding, setAdding] = useState(false)
  if (!editable && items.length === 0) return null
  return (
    <div className="detail-section">
      <SectionHead title={`${decided ? 'Decisions' : 'Open questions'} (${items.length})`} action={editable && <AddButton label={decided ? 'Decision' : 'Question'} onClick={() => setAdding(true)} />} />
      {items.length === 0 && !adding && none(decided ? 'None yet.' : 'None.')}
      <ul className="detail-list">
        {items.map((d) => (
          <Row key={d.id} onOpen={() => onOpen({ kind: 'decision', id: d.id })}>
            <span className="item-text grow">{d.name}{decided && d.outcome && <span className="muted"> — {d.outcome}</span>}</span>
            {editable && <Remove label="Remove" onClick={() => void write((sb) => sb.from('decisions').update({ archived_on: stamp() }).eq('id', d.id))} />}
          </Row>
        ))}
      </ul>
      {adding && <NewItem placeholder={decided ? 'New decision' : 'New open question'} onClose={() => setAdding(false)}
        onSave={(name) => write((sb) => sb.from('decisions').insert({ milestone_id: milestoneId, name, is_decided: decided, raised_on: todayIso(), decided_on: decided ? todayIso() : null }))} />}
    </div>
  )
}

// ---------------------------------------------------------------------- files and links
export function Links({ milestoneId, items, editable, write }: { milestoneId: string; items: LinkRow[]; editable: boolean; write: Write }) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const reset = () => { setAdding(false); setTitle(''); setUrl('') }
  if (!editable && items.length === 0) return null
  const save = async () => {
    const u = url.trim()
    if (!WEB.test(u)) { badUrl(); return }
    if (await write((sb) => sb.from('links').insert({ milestone_id: milestoneId, title: title.trim() || u, url: u }))) reset()
  }
  return (
    <div className="detail-section">
      <SectionHead title={`Files and links (${items.length})`} action={editable && <AddButton label="Link" onClick={() => setAdding(true)} />} />
      {items.length === 0 && !adding && none()}
      <ul className="detail-list">
        {items.map((l) => (
          <li key={l.id} className={editable ? 'is-edit is-col' : ''}>
            {!editable ? <a href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a> : (
              <>
                <div className="li-line">
                  <InlineText editable required label="link title" className="grow" value={l.title} onCommit={(t) => void write((sb) => sb.from('links').update({ title: t }).eq('id', l.id))} />
                  <Button minimal small icon="share" aria-label="Open link" title="Open link" onClick={() => window.open(l.url, '_blank', 'noopener')} />
                  <Remove label="Remove link" onClick={() => void write((sb) => sb.from('links').update({ archived_on: stamp() }).eq('id', l.id))} />
                </div>
                <div className="li-sub small"><InlineText editable required label="link address" value={l.url} onCommit={(u) => { if (WEB.test(u)) void write((sb) => sb.from('links').update({ url: u }).eq('id', l.id)); else badUrl() }} /></div>
              </>
            )}
          </li>
        ))}
      </ul>
      {adding && (
        <div className="ed-stack">
          <input autoFocus className="bp6-input bp6-fill" placeholder="Link title" aria-label="New link title" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') reset() }} />
          <input className="bp6-input bp6-fill" placeholder="https://…" aria-label="New link address" value={url} onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void save(); else if (e.key === 'Escape') reset() }} />
          <div className="row"><Button intent="primary" small text="Add link" disabled={!url.trim()} onClick={() => void save()} /><Button minimal small text="Cancel" onClick={reset} /></div>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------------ dependencies
/**
 * "Depends on" / "Required for". A prerequisite must be dated strictly before this milestone and a dependent strictly after
 * (the database enforces the same rule), so the picker offers only milestones that fit. When none fit, the button is disabled and says why.
 */
export function Relations({ milestoneId, kind, title, current, allOnThatSide, candidates, editable, write }: {
  milestoneId: string; kind: 'dependsOn' | 'requiredFor'; title: string; current: Milestone[]; allOnThatSide: number; candidates: Milestone[]; editable: boolean; write: Write
}) {
  const [adding, setAdding] = useState(false)
  const row = (other: string) => (kind === 'dependsOn' ? { milestone_id: milestoneId, depends_on_id: other } : { milestone_id: other, depends_on_id: milestoneId })
  const link = (x: Milestone) => <><Link to={`/milestone/${x.id}`}>{x.name}</Link> <span className="muted">({longDate(x.on_date)})</span></>
  const side = kind === 'dependsOn' ? 'before' : 'after'
  if (!editable && current.length === 0) return null
  const tip = allOnThatSide === 0 ? `No milestones are dated ${side} this one, so there is nothing it could ${kind === 'dependsOn' ? 'depend on' : 'be required for'}.` : 'Every milestone dated ' + side + ' this one is already linked.'
  return (
    <div className="detail-section">
      <SectionHead title={title} action={editable && <AddButton label={kind === 'dependsOn' ? 'Prerequisite' : 'Dependent'} disabled={candidates.length === 0} tip={tip} onClick={() => setAdding(true)} />} />
      {current.length === 0 && !adding && none('None.')}
      <ul className="detail-list">
        {current.map((x) => (
          <li key={x.id} className={editable ? 'is-edit' : ''}>
            <span className="grow">{link(x)}</span>
            {editable && <Remove label="Remove" onClick={() => void write((sb) => sb.from('milestone_dependencies').delete().match(row(x.id)))} />}
          </li>
        ))}
      </ul>
      {adding && (
        <HTMLSelect fill autoFocus value="" aria-label={kind === 'dependsOn' ? 'Choose a prerequisite' : 'Choose a dependent milestone'} onBlur={() => setAdding(false)}
          onChange={async (e) => { if (e.target.value && (await write((sb) => sb.from('milestone_dependencies').insert(row(e.target.value))))) setAdding(false) }}>
          <option value="">{kind === 'dependsOn' ? 'Choose a prerequisite…' : 'Choose a milestone that requires this…'}</option>
          {candidates.map((c) => <option key={c.id} value={c.id}>{c.name} ({plainDate(c.on_date)})</option>)}
        </HTMLSelect>
      )}
    </div>
  )
}

// --------------------------------------------------------------------------- notes (admin only)
/** A running log: a field that stays at the top (Enter or the paper plane sends; Shift+Enter makes a new line) with notes below, newest first. */
export function Notes({ milestoneId, write }: { milestoneId: string; write: Write }) {
  const { data: notes = [], isLoading, error } = useMilestoneNotes(milestoneId, true)
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useAutosize(ref, text)
  const send = async () => {
    const t = text.trim()
    if (t && (await write((sb) => sb.from('notes').insert({ milestone_id: milestoneId, name: t.slice(0, 80), description: t, is_update: false, on_date: todayIso() })))) setText('')
  }
  const stampOf = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <div className="detail-section notes">
      <SectionHead title={<>Notes <Tag minimal icon="lock">Admin only</Tag></>} />
      <p className="muted small">Visitors cannot see these notes. The database withholds them from anyone who is not an admin.</p>
      <div className="composer">
        <textarea ref={ref} className="bp6-input ed-ta" rows={1} placeholder="Write a note…" aria-label="New note" value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} />
        <Button className="composer-send" minimal intent="primary" icon="send-message" aria-label="Send note" title="Send (Enter)" disabled={!text.trim()} onClick={() => void send()} />
      </div>
      {error && <p className="muted">Could not load notes: {error instanceof Error ? error.message : 'unknown error'}</p>}
      {isLoading ? <p className="muted">Loading…</p> : (
        <ul className="note-list">
          {notes.map((n) => (
            <li key={n.id} className="is-edit is-col">
              <div className="li-line">
                <span className="muted small grow">{stampOf(n.created_on)}</span>
                <Remove label="Remove note" onClick={() => void write((sb) => sb.from('notes').update({ archived_on: stamp() }).eq('id', n.id))} />
              </div>
              <InlineText editable multiline required label="note" value={n.description || n.name}
                onCommit={(v) => void write((sb) => sb.from('notes').update({ description: v, name: v.slice(0, 80) }).eq('id', n.id))} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
