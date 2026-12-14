import { Button, Dialog, DialogBody, DialogFooter, InputGroup, TextArea } from '@blueprintjs/core'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useExtraIcons, useIconNames, WorkstreamIcon } from '../../components/WorkstreamIcon'
import { cleanSvg } from '../../lib/svg'
import { showToast } from '../../shell/toaster'
import { useCreate, useWrite } from '../../lib/useWrite'
import type { Workstream } from '../../types/db'

// The nine identity colors from workstream-color-palette.md, offered as one-click swatches (any other color can be chosen too).
const PALETTE = ['#2865CC', '#B18412', '#149AC5', '#C56525', '#008F9E', '#843DB5', '#006B68', '#B83265', '#39306D']

/**
 * Create a workstream (name, description, color, icon), or change the color and icon of an existing one.
 * After creating, it opens the new workstream's page for the rest (lead, partners, milestones).
 */
export function WorkstreamDialog({ isOpen, onClose, existing, all }: { isOpen: boolean; onClose: () => void; existing?: Workstream; all: Workstream[] }) {
  const nav = useNavigate()
  const create = useCreate()
  const write = useWrite()
  const freeColor = PALETTE.find((c) => !all.some((w) => w.hex_code.toLowerCase() === c.toLowerCase())) ?? PALETTE[0]
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(existing?.hex_code ?? freeColor)
  const [icon, setIcon] = useState(existing?.lucide_icon ?? 'layers')
  const [busy, setBusy] = useState(false)
  const iconNames = useIconNames()

  useEffect(() => {
    if (isOpen) { setName(''); setDescription(''); setColor(existing?.hex_code ?? freeColor); setIcon(existing?.lucide_icon ?? 'layers') }
  }, [isOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true)
    if (existing) {
      if (await write((sb) => sb.from('workstreams').update({ hex_code: color, lucide_icon: icon }).eq('id', existing.id))) onClose()
    } else {
      const id = await create('workstreams', { name: name.trim(), description: description.trim(), hex_code: color, lucide_icon: icon, sort_order: Math.max(0, ...all.map((w) => w.sort_order)) + 1 })
      if (id) { onClose(); nav(`/workstreams/${id}`) }
    }
    setBusy(false)
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={existing ? `Color and icon: ${existing.name}` : 'New workstream'} style={{ width: 460 }}>
      <DialogBody>
        <div className="stack ws-dialog">
          {!existing && (
            <>
              <label className="muted small" htmlFor="ws-name">Name</label>
              <InputGroup id="ws-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Workstream name" />
              <label className="muted small" htmlFor="ws-desc">Description (optional)</label>
              <TextArea id="ws-desc" fill rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </>
          )}
          <span className="muted small">Color</span>
          <div className="swatches">
            {PALETTE.map((c) => <button key={c} type="button" className={`swatch ${c.toLowerCase() === color.toLowerCase() ? 'is-on' : ''}`} style={{ background: c }} aria-label={`Color ${c}`} onClick={() => setColor(c)} />)}
            <input type="color" value={color} aria-label="Custom color" onChange={(e) => setColor(e.target.value.toUpperCase())} />
          </div>
          <span className="muted small">Icon</span>
          <div className="icon-grid">
            {iconNames.map((n) => (
              <button key={n} type="button" className={`icon-cell ${n === icon ? 'is-on' : ''}`} aria-label={n} title={n} onClick={() => setIcon(n)}>
                <WorkstreamIcon name={n} hex={n === icon ? color : undefined} size={20} />
              </button>
            ))}
          </div>
          <IconSearch onPick={setIcon} />
          <div className="row ws-preview"><WorkstreamIcon name={icon} hex={color} size={26} /><strong>{existing?.name ?? (name.trim() || 'Workstream name')}</strong></div>
        </div>
      </DialogBody>
      <DialogFooter actions={<><Button text="Cancel" onClick={onClose} /><Button intent="primary" text={existing ? 'Save' : 'Create workstream'} loading={busy} disabled={!existing && !name.trim()} onClick={() => void save()} /></>} />
    </Dialog>
  )
}

type LucideIndex = { version: string; icons: [string, string][] }
const MAX_RESULTS = 8

/**
 * Search the full Lucide list by name or tag and add one icon. The list (names and tags only, no artwork) loads when this opens;
 * pressing Add fetches just that one SVG from the CDN and saves it to the icons table (08_icons.sql), then selects it.
 */
function IconSearch({ onPick }: { onPick: (name: string) => void }) {
  const write = useWrite()
  const qc = useQueryClient()
  const have = useExtraIcons()
  const builtIn = useIconNames()
  const [index, setIndex] = useState<LucideIndex | null>(null)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  useEffect(() => { void import('../../data/lucide-index.json').then((m) => setIndex(m.default as LucideIndex)) }, [])

  const needle = q.trim().toLowerCase().replace(/\s+/g, '-')
  const results = useMemo(() => {
    if (!index || !needle) return []
    const starts: [string, string][] = []
    const inName: [string, string][] = []
    const inTags: [string, string][] = []
    for (const e of index.icons) {
      if (e[0].startsWith(needle)) starts.push(e)
      else if (e[0].includes(needle)) inName.push(e)
      else if (e[1].includes(q.trim().toLowerCase())) inTags.push(e)
    }
    return [...starts, ...inName, ...inTags].slice(0, MAX_RESULTS).map((e) => e[0])
  }, [index, needle, q])

  const add = async (name: string) => {
    setAdding(name)
    try {
      const res = await fetch(`https://cdn.jsdelivr.net/npm/lucide-static@${index!.version}/icons/${name}.svg`)
      if (!res.ok) throw new Error(`The icon server answered ${res.status}`)
      const svg = cleanSvg(await res.text())
      if (!svg) throw new Error('That file was not a usable SVG')
      if (await write((sb) => sb.from('icons').upsert({ name, svg }))) {
        await qc.invalidateQueries({ queryKey: ['icons'] })
        onPick(name)
        setQ('')
      }
    } catch (e) {
      showToast({ intent: 'danger', message: `Could not add "${name}": ${(e as Error).message}`, timeout: 6000 })
    }
    setAdding(null)
  }

  return (
    <>
      <span className="muted small">Add another icon from the full Lucide set</span>
      <InputGroup leftIcon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={index ? `Search ${index.icons.length} icons by name, e.g. "rocket" or "career"` : 'Loading the icon list…'} disabled={!index}
        rightElement={q ? <Button minimal small icon="cross" aria-label="Clear" onClick={() => setQ('')} /> : undefined} />
      {needle && index && results.length === 0 && <span className="muted small">No icons match.</span>}
      {results.map((n) => (
        <div key={n} className="row-between icon-result">
          <span className="row">{builtIn.includes(n) || n in have ? <WorkstreamIcon name={n} hex={undefined} size={18} /> : <span className="icon-blank" />}{n}</span>
          {builtIn.includes(n) || n in have
            ? <Button size="small" variant="outlined" text="Use" onClick={() => { onPick(n); setQ('') }} />
            : <Button size="small" intent="primary" icon="add" text="Add" loading={adding === n} disabled={adding !== null} onClick={() => void add(n)} />}
        </div>
      ))}
    </>
  )
}
