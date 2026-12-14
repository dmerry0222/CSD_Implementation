import { Button, Callout, Dialog, DialogBody, DialogFooter, InputGroup } from '@blueprintjs/core'
import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'

/** Email and password sign-in (Supabase Auth). Only people listed in the admins table can edit. */
export function SignInDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true); setError(null)
    const err = await auth.signIn(email.trim(), password)
    setBusy(false)
    if (err) setError(err)
    else { setPassword(''); onClose() }
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Sign in" style={{ width: 380 }}>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <DialogBody>
          <div className="stack">
            {error && <Callout intent="danger">{error}</Callout>}
            <InputGroup type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            <InputGroup type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </DialogBody>
        <DialogFooter actions={<Button type="submit" intent="primary" text="Sign in" loading={busy} disabled={!email || !password} />} />
      </form>
    </Dialog>
  )
}
