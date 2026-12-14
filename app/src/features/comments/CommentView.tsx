import dayjs from 'dayjs'
import messageSquare from 'lucide-static/icons/message-square.svg?raw'
import { Link } from 'react-router-dom'
import { lucideIcon } from '../../components/lucideIcon'
import type { CommentContext } from './context'

/** A comment as visitors see it: who (a name, or Anonymous), when, what it is about, and the text. Also used for the preview before posting. */
export function CommentView({ name, when, context, body }: { name: string | null; when: string; context: CommentContext | null; body: string }) {
  return (
    <div className="cmt">
      <div className="upd-kind">{lucideIcon(messageSquare)}{name || 'Anonymous'} · {dayjs(when).format('MMMM D, YYYY')}</div>
      {context && <p className="muted small cmt-about">About: <Link to={context.to}>{context.chain.join(' › ')}</Link></p>}
      <p className="upd-body cmt-body">{body}</p>
    </div>
  )
}
