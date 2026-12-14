import { Button, Checkbox, Dialog, DialogBody, DialogFooter, HTMLSelect, Tag } from '@blueprintjs/core'
import type { ReactNode } from 'react'
import type { TimelineData } from '../../hooks/useTimelineData'
import { longDate, plainDate, todayIso } from '../../lib/timeline/dates'
import type { Write } from '../../lib/useWrite'
import type { Milestone } from '../../types/db'
import { InlineDate, InlineText } from './Inline'

/** Which row's dialog is open. */
export interface ItemRef { kind: 'task' | 'decision' | 'criterion'; id: string }

/** People or groups responsible for something: shown as tags; admins can remove one or pick another from a list. */
function People({ ids, data, editable, onAdd, onRemove }: { ids: string[]; data: TimelineData; editable: boolean; onAdd: (id: string) => void; onRemove: (id: string) => void }) {
  const byId = new Map(data.people.map((p) => [p.id, p]))
  const free = data.people.filter((p) => !ids.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <span className="item-people">
      {ids.length === 0 && !editable && <span className="muted">Not assigned</span>}
      {ids.map((id) => <Tag key={id} minimal large={false} onRemove={editable ? () => onRemove(id) : undefined}>{byId.get(id)?.name ?? 'Unknown'}</Tag>)}
      {editable && free.length > 0 && (
        <HTMLSelect minimal value="" aria-label="Add a responsible person" onChange={(e) => { if (e.target.value) onAdd(e.target.value) }}>
          <option value="">{ids.length ? 'Add another…' : 'Add a person or group…'}</option>
          {free.map((p) => <option key={p.id} value={p.id}>{p.name}{p.type === 'person' ? '' : ` (${p.type})`}</option>)}
        </HTMLSelect>
      )}
    </span>
  )
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => <><span className="muted">{label}</span><div>{children}</div></>

/**
 * The full record behind a list row on a milestone page: name, description, status, dates, and who is responsible.
 * Admins edit in place (click the text, or the pencil beside a value); visitors get the same facts read-only.
 */
export function ItemDialog({ item, onClose, data, milestone, editable, write }: {
  item: ItemRef | null; onClose: () => void; data: TimelineData; milestone: Milestone; editable: boolean; write: Write
}) {
  let title = ''
  let body: ReactNode = null

  if (item?.kind === 'task') {
    const t = data.tasks.find((x) => x.id === item.id)
    if (t) {
      const set = (changes: Record<string, unknown>) => void write((sb) => sb.from('tasks').update(changes).eq('id', t.id))
      const ids = data.taskPeople.filter((p) => p.task_id === t.id).map((p) => p.stakeholder_id)
      title = 'Task'
      body = (
        <>
          <Field label="Task"><InlineText editable={editable} required label="task" value={t.name} onCommit={(name) => set({ name })} /></Field>
          <Field label="Status">
            {editable
              ? <Checkbox inline className="ed-check" label={t.is_complete ? 'Complete' : 'Not complete'} checked={t.is_complete} onChange={(e) => set({ is_complete: e.currentTarget.checked, completed_on: e.currentTarget.checked ? todayIso() : null })} />
              : t.is_complete ? 'Complete' : 'Not complete'}
          </Field>
          {(editable || t.due_on) && <Field label="Due date">
            <InlineDate editable={editable} max={milestone.on_date} label="due date" value={t.due_on} empty="Add a date" onCommit={(due_on) => set({ due_on })} />
            {editable && <span className="muted small"> (on or before the milestone's target, {plainDate(milestone.on_date)})</span>}
          </Field>}
          {t.is_complete && (editable || t.completed_on) && <Field label="Completed"><InlineDate editable={editable} label="completed date" value={t.completed_on} empty="Add a date" onCommit={(completed_on) => set({ completed_on })} /></Field>}
          <Field label="Responsible">
            <People ids={ids} data={data} editable={editable}
              onAdd={(id) => void write((sb) => sb.from('task_stakeholders').insert({ task_id: t.id, stakeholder_id: id }))}
              onRemove={(id) => void write((sb) => sb.from('task_stakeholders').delete().match({ task_id: t.id, stakeholder_id: id }))} />
          </Field>
          {(editable || t.description) && <Field label="Description"><InlineText editable={editable} multiline label="description" placeholder="Add a description" value={t.description} onCommit={(description) => set({ description })} /></Field>}
        </>
      )
    }
  } else if (item?.kind === 'decision') {
    const d = data.decisions.find((x) => x.id === item.id)
    if (d) {
      const set = (changes: Record<string, unknown>) => void write((sb) => sb.from('decisions').update(changes).eq('id', d.id))
      const ids = data.decisionPeople.filter((p) => p.decision_id === d.id).map((p) => p.stakeholder_id)
      const noun = d.is_decided ? 'Decision' : 'Question'
      title = noun
      body = (
        <>
          <Field label={noun}><InlineText editable={editable} required label={noun.toLowerCase()} value={d.name} onCommit={(name) => set({ name })} /></Field>
          <Field label="Status">
            <span className="row">
              {d.is_decided ? 'Decided' : 'Open question'}
              {editable && (d.is_decided
                ? <Button minimal small text="Reopen" onClick={() => set({ is_decided: false, decided_on: null })} />
                : <Button minimal small intent="primary" text="Mark decided" onClick={() => set({ is_decided: true, decided_on: todayIso() })} />)}
            </span>
          </Field>
          {(editable || d.raised_on) && <Field label="Raised"><InlineDate editable={editable} label="raised date" value={d.raised_on} empty="Add a date" onCommit={(raised_on) => set({ raised_on })} /></Field>}
          {d.is_decided && (editable || d.decided_on) && <Field label="Decided"><InlineDate editable={editable} label="decided date" value={d.decided_on} empty="Add a date" onCommit={(decided_on) => set({ decided_on })} /></Field>}
          {d.is_decided && (editable || d.outcome) && <Field label="Outcome"><InlineText editable={editable} multiline label="outcome" placeholder="Add the outcome" value={d.outcome} onCommit={(outcome) => set({ outcome })} /></Field>}
          <Field label="Responsible">
            <People ids={ids} data={data} editable={editable}
              onAdd={(id) => void write((sb) => sb.from('decision_stakeholders').insert({ decision_id: d.id, stakeholder_id: id }))}
              onRemove={(id) => void write((sb) => sb.from('decision_stakeholders').delete().match({ decision_id: d.id, stakeholder_id: id }))} />
          </Field>
          {(editable || d.description) && <Field label="Description"><InlineText editable={editable} multiline label="description" placeholder="Add a description" value={d.description} onCommit={(description) => set({ description })} /></Field>}
        </>
      )
    }
  } else if (item?.kind === 'criterion') {
    const c = data.criteria.find((x) => x.id === item.id)
    if (c) {
      const set = (changes: Record<string, unknown>) => void write((sb) => sb.from('success_criteria').update(changes).eq('id', c.id))
      title = 'Success criterion'
      body = (
        <>
          <Field label="Criterion"><InlineText editable={editable} required label="criterion" value={c.text} onCommit={(text) => set({ text })} /></Field>
          <Field label="Status">
            {editable
              ? <Checkbox inline className="ed-check" label={c.is_met ? 'Met' : 'Not yet met'} checked={c.is_met} onChange={(e) => set({ is_met: e.currentTarget.checked, ...('met_on' in c ? { met_on: e.currentTarget.checked ? todayIso() : null } : {}) })} />
              : c.is_met ? 'Met' : 'Not yet met'}
          </Field>
          {'met_on' in c && c.is_met && (editable || c.met_on) && <Field label="Met on"><InlineDate editable={editable} label="met date" value={c.met_on ?? null} empty="Add a date" onCommit={(met_on) => set({ met_on })} /></Field>}
          {/* The description column arrives with 10_task_dates.sql; until then there is nothing to show or save. */}
          {'description' in c && (editable || c.description) && <Field label="Description"><InlineText editable={editable} multiline label="description" placeholder="Add a description" value={c.description ?? ''} onCommit={(description) => set({ description })} /></Field>}
        </>
      )
    }
  }

  return (
    <Dialog isOpen={!!item && !!body} onClose={onClose} title={title} portalClassName="item-dialog-portal" style={{ width: 520 }}>
      <DialogBody>
        <p className="muted small item-ctx">{milestone.name} · target {longDate(milestone.on_date)}</p>
        <div className="detail-grid item-grid">{body}</div>
      </DialogBody>
      <DialogFooter actions={<Button text="Close" onClick={onClose} />} />
    </Dialog>
  )
}
