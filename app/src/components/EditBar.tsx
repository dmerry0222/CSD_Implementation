import { Switch } from '@blueprintjs/core'
import { useAuth } from '../hooks/useAuth'

/** Bar shown to real admins at the top of an editable page: a hint plus the "View as visitor" switch. Renders nothing for visitors. */
export function EditBar({ hint }: { hint: string }) {
  const auth = useAuth()
  if (!auth.realAdmin) return null
  return (
    <div className="ed-bar">
      <span className="muted small">{auth.viewAsVisitor ? 'Previewing what visitors see.' : hint}</span>
      <Switch className="ed-switch" label="View as visitor" checked={auth.viewAsVisitor} onChange={(e) => auth.setViewAsVisitor(e.currentTarget.checked)} />
    </div>
  )
}
