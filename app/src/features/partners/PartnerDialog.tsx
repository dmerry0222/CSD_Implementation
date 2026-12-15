import { Button, Checkbox, Dialog, DialogBody, DialogFooter, FormGroup, HTMLSelect, InputGroup, SegmentedControl, Spinner, Switch, TextArea } from '@blueprintjs/core'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { TimelineData } from '../../hooks/useTimelineData'
import { supabase } from '../../lib/supabase'
import { useWrite } from '../../lib/useWrite'
import type { Stakeholder, StakeholderType } from '../../types/db'

const TYPES: { value: StakeholderType; label: string }[] = [{ value: 'person', label: 'Person' }, { value: 'unit', label: 'Unit' }, { value: 'group', label: 'Group' }]

/** Admin: add a person, unit or group, or (with `person`) change or delete one. Email is read separately because visitors cannot read it. */
export function PartnerDialog({ onClose, data, person, startType = 'person' }: { onClose: () => void; data: TimelineData; person?: Stakeholder; startType?: StakeholderType }) {
  const email = useQuery({
    queryKey: ['partner-email', person?.id],
    enabled: !!person && !!supabase,
    queryFn: async () => {
      const { data: row, error } = await supabase!.from('stakeholders').select('email').eq('id', person!.id).single()
      if (error) throw error
      return (row as { email: string | null }).email ?? ''
    },
  })
  const waiting = !!person && email.isPending
  return (
    <Dialog isOpen onClose={onClose} title={person ? `Edit ${person.type}` : 'New entry'} className="cmt-dialog">
      {waiting ? <DialogBody><Spinner /></DialogBody> : <Form onClose={onClose} data={data} person={person} startType={startType} initialEmail={email.data ?? ''} />}
    </Dialog>
  )
}

function Form({ onClose, data, person, startType, initialEmail }: { onClose: () => void; data: TimelineData; person?: Stakeholder; startType: StakeholderType; initialEmail: string }) {
  const write = useWrite()
  const [type, setType] = useState<StakeholderType>(person?.type ?? startType)
  const [name, setName] = useState(person?.name ?? '')
  const [title, setTitle] = useState(person?.title ?? '')
  const [email, setEmail] = useState(initialEmail)
  const [description, setDescription] = useState(person?.description ?? '')
  const [url, setUrl] = useState(person?.url ?? '')
  const [partner, setPartner] = useState(person?.is_partner ?? false)
  const [kind, setKind] = useState<'internal' | 'external'>(person?.partner_kind ?? 'internal')
  const [groups, setGroups] = useState<string[]>(() => data.memberships.filter((m) => m.person_id === person?.id).map((m) => m.group_id))
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const isPerson = type === 'person'
  const places = data.people.filter((p) => p.type !== 'person' && p.id !== person?.id).sort((a, b) => a.name.localeCompare(b.name))

  const run = async (op: Parameters<typeof write>[0]) => {
    setBusy(true)
    const ok = await write(op)
    setBusy(false)
    if (ok) onClose()
  }
  const save = () => run(async (sb) => {
    const id = person?.id ?? crypto.randomUUID()
    const row = {
      type, name: name.trim(), title: isPerson ? title.trim() || null : null, email: isPerson ? email.trim() || null : null,
      description: description.trim(), url: url.trim() || null, is_partner: partner, partner_kind: partner ? kind : null,
    }
    const saved = await (person ? sb.from('stakeholders').update(row).eq('id', id) : sb.from('stakeholders').insert({ id, ...row }))
    if (saved.error) return saved
    if (person) { const cleared = await sb.from('stakeholder_memberships').delete().eq('person_id', id); if (cleared.error) return cleared }
    return isPerson && groups.length ? sb.from('stakeholder_memberships').insert(groups.map((g) => ({ person_id: id, group_id: g }))) : { error: null }
  })
  // Like everything else on the site, a deleted entry is archived (hidden), not erased. It also stops leading any workstream.
  const remove = () => run(async (sb) => {
    const cleared = await sb.from('workstreams').update({ lead_id: null }).eq('lead_id', person!.id)
    if (cleared.error) return cleared
    return sb.from('stakeholders').update({ archived_on: new Date().toISOString() }).eq('id', person!.id)
  })

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save() }}>
      <DialogBody>
        <div className="stack">
          <SegmentedControl small fill options={TYPES} value={type} onValueChange={(v) => setType(v as StakeholderType)} />
          <FormGroup label="Name" labelFor="pt-name" style={{ margin: 0 }}><InputGroup id="pt-name" autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></FormGroup>
          {isPerson && <FormGroup label="Title" labelFor="pt-title" style={{ margin: 0 }}><InputGroup id="pt-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></FormGroup>}
          {isPerson && <FormGroup label="Email" labelFor="pt-email" helperText="Only admins can see this. It is never shown on the site." style={{ margin: 0 }}><InputGroup id="pt-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></FormGroup>}
          <FormGroup label="Description" labelFor="pt-desc" style={{ margin: 0 }}><TextArea id="pt-desc" fill rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></FormGroup>
          <FormGroup label="Link" labelFor="pt-url" style={{ margin: 0 }}><InputGroup id="pt-url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></FormGroup>
          <div className="pt-flag">
            <Switch checked={partner} label="Show on the Partners page" onChange={(e) => setPartner(e.currentTarget.checked)} style={{ margin: 0 }} />
            {partner && <HTMLSelect aria-label="Inside or outside Suffolk" value={kind} onChange={(e) => setKind(e.target.value as 'internal' | 'external')} options={[{ value: 'internal', label: 'Inside Suffolk' }, { value: 'external', label: 'Outside Suffolk' }]} />}
          </div>
          {isPerson && places.length > 0 && (
            <FormGroup label="Member of" style={{ margin: 0 }}>
              <div className="pt-groups">{places.map((g) => <Checkbox key={g.id} label={g.name} checked={groups.includes(g.id)} style={{ margin: 0 }}
                onChange={(e) => setGroups(e.currentTarget.checked ? [...groups, g.id] : groups.filter((x) => x !== g.id))} />)}</div>
            </FormGroup>
          )}
        </div>
      </DialogBody>
      <DialogFooter actions={<><Button text="Cancel" onClick={onClose} /><Button type="submit" intent="primary" text={person ? 'Save' : 'Add'} loading={busy} disabled={!name.trim()} /></>}>
        {person && (sure
          ? <Button intent="danger" text="Click again to delete" disabled={busy} onClick={() => void remove()} onBlur={() => setSure(false)} autoFocus />
          : <Button variant="outlined" intent="danger" icon="trash" text="Delete" disabled={busy} onClick={() => setSure(true)} />)}
      </DialogFooter>
    </form>
  )
}
