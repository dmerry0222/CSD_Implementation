import { Dialog, DialogBody } from '@blueprintjs/core'
import { CommentForm } from './CommentForm'
import type { CommentContext } from './context'

/** The comment form in a modal, opened from the "Share a Comment" menu button. */
export function CommentDialog({ isOpen, onClose, context }: { isOpen: boolean; onClose: () => void; context: CommentContext | null }) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Share a comment" className="cmt-dialog">
      <DialogBody><CommentForm context={context} onDone={onClose} /></DialogBody>
    </Dialog>
  )
}
