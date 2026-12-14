import { Button, HTMLSelect, Tag } from '@blueprintjs/core'
import { useState } from 'react'
import { InlineSelect, InlineText } from '../milestone/Inline'
import { AddButton } from '../milestone/Sections'
import type { Write } from '../../lib/useWrite'
import type { Stakeholder, Workstream, WorkstreamPartner } from '../../types/db'

/**
 * Lead, Partners and description for a workstream. "Partners" are the offices, units, and groups doing the work (the word
 * "stakeholders" suggests people with an opinion; these are active participants, and they match the Implementation Partners page).
 * Read-only on the Workstreams page; editable on the workstream's own page.
 */
export function WorkstreamInfo({ ws, people, partners, editable, write }: {
  ws: Workstream; people: Stakeholder[]; partners: WorkstreamPartner[]; editable: boolean; write?: Write
}) {
  const [adding, setAdding] = useState(false)
  const byId = new Map(people.map((p) => [p.id, p]))
  const mine = partners.filter((p) => p.workstream_id === ws.id).map((p) => byId.get(p.stakeholder_id)).filter((x): x is Stakeholder => !!x).sort((a, b) => a.name.localeCompare(b.name))
  const lead = ws.lead_id ? byId.get(ws.lead_id) : undefined
  const persons = people.filter((p) => p.type === 'person').sort((a, b) => a.name.localeCompare(b.name))
  const choices = people.filter((p) => p.type !== 'person' && !mine.some((m) => m.id === p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const edit = editable && !!write

  return (
    <div className="ws-info">
      {(lead || edit) && (
        <div className="ws-line"><span className="muted">Lead</span>
          <span>
            <InlineSelect editable={edit} label="lead" value={ws.lead_id ?? ''} onCommit={(v) => void write!((sb) => sb.from('workstreams').update({ lead_id: v || null }).eq('id', ws.id))}
              options={[{ value: '', label: 'Unassigned' }, ...persons.map((p) => ({ value: p.id, label: p.name }))]}
              display={lead ? `${lead.name}${lead.title ? `, ${lead.title}` : ''}` : <span className="muted">Unassigned</span>} />
          </span>
        </div>
      )}
      {(mine.length > 0 || edit) && (
        <div className="ws-line"><span className="muted">Partners</span>
          <span className="ws-chips">
            {mine.length === 0 && !adding && <span className="muted">None yet</span>}
            {mine.map((p) => (
              <Tag key={p.id} minimal round onRemove={edit ? () => void write!((sb) => sb.from('workstream_partners').delete().match({ workstream_id: ws.id, stakeholder_id: p.id })) : undefined}>{p.name}</Tag>
            ))}
            {edit && !adding && <AddButton label="Partner" disabled={choices.length === 0} tip="Every office, unit, and group is already a partner." onClick={() => setAdding(true)} />}
            {edit && adding && (
              <HTMLSelect autoFocus value="" aria-label="Choose a partner" onBlur={() => setAdding(false)}
                onChange={async (e) => { if (e.target.value && (await write!((sb) => sb.from('workstream_partners').insert({ workstream_id: ws.id, stakeholder_id: e.target.value })))) setAdding(false) }}>
                <option value="">Choose an office, unit, or group…</option>
                {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </HTMLSelect>
            )}
            {edit && adding && <Button minimal small text="Cancel" onClick={() => setAdding(false)} />}
          </span>
        </div>
      )}
      {(ws.description || edit) && (
        <p className="ws-desc"><InlineText editable={edit} multiline label="description" placeholder="Add a description" value={ws.description}
          onCommit={(description) => void write!((sb) => sb.from('workstreams').update({ description }).eq('id', ws.id))} /></p>
      )}
    </div>
  )
}
