import { Button, Callout, InputGroup, Tag, TextArea } from '@blueprintjs/core'
import { useState } from 'react'
import { usePostComment } from '../../hooks/useComments'
import { CommentView } from './CommentView'
import type { CommentContext } from './context'

const MAX = 5000

/**
 * Write a comment (one big box; name and email optional), look at exactly how it will appear, then post it.
 * `context` is what it is about (shown as a pill the visitor can clear). A hidden "website" field catches bots: they fill it in, people never see it.
 */
export function CommentForm({ context = null, onDone }: { context?: CommentContext | null; onDone?: () => void }) {
  const post = usePostComment()
  const [about, setAbout] = useState(context)
  const [body, setBody] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [step, setStepNow] = useState<'write' | 'preview' | 'done'>('write')
  // Changing step removes the button that was just clicked, which would drop keyboard focus (and Escape would stop closing the dialog),
  // so each new step takes focus itself. `moved` keeps the first step from grabbing focus when the form is merely on the page.
  const [moved, setMoved] = useState(false)
  const setStep = (s: typeof step) => { setMoved(true); setStepNow(s) }
  const [previewedAt, setPreviewedAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    setBusy(true); setError(null)
    // A filled-in trap field means a bot: look successful, store nothing.
    const err = trap ? null : await post({ body, name, email, milestoneId: about?.milestoneId ?? null, workstreamId: about?.workstreamId ?? null })
    setBusy(false)
    if (err) setError(err)
    else setStep('done')
  }
  const again = () => { setBody(''); setName(''); setEmail(''); setAbout(context); setStep('write') }

  if (step === 'done') {
    return (
      <div className="stack cmt-form">
        <Callout intent="success" icon="tick-circle" title="Thank you">Your comment is posted.</Callout>
        <div className="row">{onDone && <Button autoFocus text="Close" onClick={onDone} />}<Button autoFocus={!onDone} minimal text="Write another" onClick={again} /></div>
      </div>
    )
  }

  if (step === 'preview') {
    return (
      <div className="stack cmt-form">
        <p className="muted small cmt-note">This is how your comment will appear.</p>
        <div className="cmt-preview"><CommentView name={name.trim() || null} when={previewedAt} context={about} body={body.trim()} /></div>
        <p className="muted small cmt-note">{email.trim() ? 'Your email is saved privately so a reply can reach you. It is never shown on the site.' : 'No email is attached.'}</p>
        {error && <Callout intent="danger">{error}</Callout>}
        <div className="row">
          <Button autoFocus intent="primary" text="Post comment" loading={busy} onClick={send} />
          <Button text="Edit" disabled={busy} onClick={() => setStep('write')} />
        </div>
      </div>
    )
  }

  return (
    <form className="stack cmt-form" onSubmit={(e) => { e.preventDefault(); setPreviewedAt(new Date().toISOString()); setStep('preview') }}>
      {about && (
        <Tag className="cmt-pill" minimal icon="link" onRemove={() => setAbout(null)} title={about.chain.join(' › ')}>
          <span className="truncate">Commenting on: {about.chain.join(' › ')}</span>
        </Tag>
      )}
      <TextArea fill autoFocus={moved} rows={5} maxLength={MAX} aria-label="Your comment" placeholder="Your comment or question" value={body} onChange={(e) => setBody(e.target.value)} />
      <p className="muted small cmt-note">Comments and replies are public. Leave out details that could identify you if you want to stay anonymous.</p>
      <div className="cmt-who">
        <InputGroup maxLength={60} aria-label="Name (optional)" placeholder="Name (optional, otherwise Anonymous)" value={name} onChange={(e) => setName(e.target.value)} />
        <InputGroup type="email" maxLength={254} aria-label="Email (optional)" placeholder="Email (optional, for a private reply; never shown)" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <input className="cmt-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <div className="row"><Button type="submit" intent="primary" text="Preview" disabled={!body.trim()} /></div>
    </form>
  )
}
