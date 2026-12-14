import { Button, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, TextArea } from '@blueprintjs/core'
import { useState } from 'react'
import { ShortDateInput } from '../../components/ShortDateInput'
import { useWrite } from '../../lib/useWrite'
import { supabase } from '../../lib/supabase'
import { todayIso } from '../../lib/timeline/dates'

/** Admin: write a new general update (a note flagged is_update). It shows on the home page and the Updates page, dated as chosen. */
export function UpdateDialog({ isOpen, onClose, onCreated }: { isOpen: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const write = useWrite()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayIso())
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!supabase) return
    setBusy(true)
    const id = crypto.randomUUID()
    const ok = await write((sb) => sb.from('notes').insert({ id, name: title.trim(), description: body.trim(), on_date: date, is_update: true }))
    setBusy(false)
    if (ok) { setTitle(''); setBody(''); setDate(todayIso()); onClose(); onCreated(id) }
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="New update" className="cmt-dialog">
      <DialogBody>
        <div className="stack">
          <FormGroup label="Title" labelFor="upd-title" style={{ margin: 0 }}><InputGroup id="upd-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} /></FormGroup>
          <FormGroup label="Date" style={{ margin: 0 }}><ShortDateInput label="Update date" value={date} onChange={(d) => setDate(d || todayIso())} /></FormGroup>
          <FormGroup label="Update" labelFor="upd-body" style={{ margin: 0 }}><TextArea id="upd-body" fill rows={7} value={body} onChange={(e) => setBody(e.target.value)} /></FormGroup>
        </div>
      </DialogBody>
      <DialogFooter actions={<><Button text="Cancel" onClick={onClose} /><Button intent="primary" text="Post update" loading={busy} disabled={!title.trim() || !body.trim()} onClick={() => void save()} /></>} />
    </Dialog>
  )
}
