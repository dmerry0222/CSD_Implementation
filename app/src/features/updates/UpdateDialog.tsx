import { Button, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, TextArea } from '@blueprintjs/core'
import { useState } from 'react'
import { ShortDateInput } from '../../components/ShortDateInput'
import { useWrite } from '../../lib/useWrite'
import { supabase } from '../../lib/supabase'
import { todayIso } from '../../lib/timeline/dates'
import type { UpdateItem } from '../../hooks/useLatestUpdate'

/** Admin: write a new general update (a note flagged is_update), or (with `update`) change its title, date and text or delete it. It shows on the home page and the Updates page, dated as chosen. */
export function UpdateDialog({ isOpen, onClose, onCreated, update }: { isOpen: boolean; onClose: () => void; onCreated?: (id: string) => void; update?: UpdateItem }) {
  const write = useWrite()
  const [title, setTitle] = useState(update?.name ?? '')
  const [date, setDate] = useState(update?.on_date ?? todayIso())
  const [body, setBody] = useState(update?.description ?? '')
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)

  const save = async () => {
    if (!supabase) return
    setBusy(true)
    const id = update?.id ?? crypto.randomUUID()
    const ok = await write((sb) => update
      ? sb.from('notes').update({ name: title.trim(), description: body.trim(), on_date: date }).eq('id', id)
      : sb.from('notes').insert({ id, name: title.trim(), description: body.trim(), on_date: date, is_update: true }))
    setBusy(false)
    if (ok) { if (!update) { setTitle(''); setBody(''); setDate(todayIso()) } onClose(); onCreated?.(id) }
  }
  // Like everything else on the site, a deleted update is archived (hidden), not erased.
  const remove = async () => {
    setBusy(true)
    const ok = await write((sb) => sb.from('notes').update({ archived_on: new Date().toISOString() }).eq('id', update!.id))
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={update ? 'Edit update' : 'New update'} className="cmt-dialog">
      <DialogBody>
        <div className="stack">
          <FormGroup label="Title" labelFor="upd-title" style={{ margin: 0 }}><InputGroup id="upd-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} /></FormGroup>
          <FormGroup label="Date" style={{ margin: 0 }}><ShortDateInput label="Update date" value={date} onChange={(d) => setDate(d || todayIso())} /></FormGroup>
          <FormGroup label="Update" labelFor="upd-body" style={{ margin: 0 }}><TextArea id="upd-body" fill rows={7} value={body} onChange={(e) => setBody(e.target.value)} /></FormGroup>
        </div>
      </DialogBody>
      <DialogFooter actions={<><Button text="Cancel" onClick={onClose} /><Button intent="primary" text={update ? 'Save' : 'Post update'} loading={busy} disabled={!title.trim() || !body.trim()} onClick={() => void save()} /></>}>
        {update && (sure
          ? <Button intent="danger" text="Click again to delete" disabled={busy} onClick={() => void remove()} onBlur={() => setSure(false)} autoFocus />
          : <Button variant="outlined" intent="danger" icon="trash" text="Delete" disabled={busy} onClick={() => setSure(true)} />)}
      </DialogFooter>
    </Dialog>
  )
}
