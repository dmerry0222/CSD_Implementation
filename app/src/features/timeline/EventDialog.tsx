import { Button, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup } from '@blueprintjs/core'
import { useState } from 'react'
import { ShortDateInput } from '../../components/ShortDateInput'
import { todayIso } from '../../lib/timeline/dates'
import { useWrite } from '../../lib/useWrite'
import type { TimelineEvent } from '../../types/db'

/** Admin: add a key date to the timeline, or (with `event`) change its text and date or delete it. Events are labels on the line, not milestones. */
export function EventDialog({ isOpen, onClose, event }: { isOpen: boolean; onClose: () => void; event?: TimelineEvent }) {
  const write = useWrite()
  const [name, setName] = useState(event?.name ?? '')
  const [date, setDate] = useState(event?.on_date ?? todayIso())
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)

  const run = async (op: Parameters<typeof write>[0]) => {
    setBusy(true)
    const ok = await write(op)
    setBusy(false)
    if (ok) onClose()
  }
  const save = () => run((sb) => event
    ? sb.from('events').update({ name: name.trim(), on_date: date }).eq('id', event.id)
    : sb.from('events').insert({ name: name.trim(), on_date: date }))
  // Like everything else on the site, a deleted event is archived (hidden), not erased.
  const remove = () => run((sb) => sb.from('events').update({ archived_on: new Date().toISOString() }).eq('id', event!.id))

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={event ? 'Edit event' : 'New event'} className="cmt-dialog">
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save() }}>
        <DialogBody>
          <div className="stack">
            <FormGroup label="Label" labelFor="ev-name" style={{ margin: 0 }}><InputGroup id="ev-name" autoFocus maxLength={120} placeholder="e.g. Spring break" value={name} onChange={(e) => setName(e.target.value)} /></FormGroup>
            <FormGroup label="Date" style={{ margin: 0 }}><ShortDateInput label="Event date" value={date} onChange={(d) => setDate(d || todayIso())} /></FormGroup>
          </div>
        </DialogBody>
        <DialogFooter actions={<>
          <Button text="Cancel" onClick={onClose} />
          <Button type="submit" intent="primary" text={event ? 'Save' : 'Add event'} loading={busy} disabled={!name.trim()} />
        </>}>
          {event && (sure
            ? <Button intent="danger" text="Click again to delete" disabled={busy} onClick={() => void remove()} onBlur={() => setSure(false)} autoFocus />
            : <Button variant="outlined" intent="danger" icon="trash" text="Delete" disabled={busy} onClick={() => setSure(true)} />)}
        </DialogFooter>
      </form>
    </Dialog>
  )
}
