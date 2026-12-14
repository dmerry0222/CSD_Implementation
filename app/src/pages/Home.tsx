import { Button, Icon } from '@blueprintjs/core'
import dayjs from 'dayjs'
import { useLayoutEffect, useRef, useState } from 'react'
import messageSquare from 'lucide-static/icons/message-square.svg?raw'
import { Link, useNavigate } from 'react-router-dom'
import { lucideIcon } from '../components/lucideIcon'
import { CommentForm } from '../features/comments/CommentForm'
import { InlineText } from '../features/milestone/Inline'
import { Timeline } from '../features/timeline/Timeline'
import { useAuth } from '../hooks/useAuth'
import { useSiteText } from '../hooks/useSiteText'
import { useWrite } from '../lib/useWrite'
import { useRecentUpdates, type UpdateItem } from '../hooks/useLatestUpdate'
import { Header } from '../shell/Header'

// ---- CONFIG ----
// Default intro text on the left side. An admin edits it in place on the page (saved in site_text); these show until then.
const INTRO_HEADING = 'About the implementation'
const INTRO_PARAGRAPHS = [
  'Placeholder introduction. This section is meant to stay mostly static: a short explanation of what is being implemented, why, and how to use this site.',
  'Placeholder second paragraph. Pair it with a sentence pointing visitors to the timeline on the right and the ways to get involved below.',
]
// ---- END CONFIG ----

/** Home: header and text on the left half; the milestone timeline runs top to bottom on the right half. */
export function Home() {
  return (
    <div className="home">
      <section className="home-left" aria-label="Overview">
        <Header />
        <div className="home-left-body">
          <Intro />
          <Updates />
          <Comments />
        </div>
      </section>
      <section className="home-right" aria-label="Implementation timeline"><Timeline /></section>
    </div>
  )
}

/** The intro: for an admin, the heading and body are click-to-edit (the body is one box; a blank line starts a new paragraph). */
function Intro() {
  const { isAdmin } = useAuth()
  const write = useWrite()
  const { data: text = {} } = useSiteText()
  const heading = text.intro_heading ?? INTRO_HEADING
  const body = text.intro_body ?? INTRO_PARAGRAPHS.join('\n\n')
  const save = (key: string) => (value: string) => { void write((sb) => sb.from('site_text').upsert({ key, value })) }
  return (
    <div className="home-intro">
      <h2><InlineText required editable={isAdmin} label="intro heading" value={heading} onCommit={save('intro_heading')} /></h2>
      {isAdmin
        ? <p><InlineText multiline required editable label="intro text (a blank line starts a new paragraph)" value={body} onCommit={save('intro_body')} /></p>
        : body.split(/\n\s*\n/).map((p) => <p key={p}>{p}</p>)}
    </div>
  )
}

/** Comment box, with a button to the page that lists every comment. */
function Comments() {
  const nav = useNavigate()
  return (
    <div className="home-comments">
      <div className="section-head">
        <h2>Comments, Questions, Ideas</h2>
        <Button icon={lucideIcon(messageSquare)} text="Comments Page" onClick={() => nav('/comments')} />
      </div>
      <CommentForm />
    </div>
  )
}

/** The newest update: capped at four lines, with "Read more" fitted into the end of the fourth line when the text is longer. */
function Updates() {
  const { data } = useRecentUpdates(1)
  const u = data?.[0]
  return (
    <div className="home-updates">
      <div className="section-head"><h2>Latest Update</h2></div>
      {u && <UpdateEntry u={u} />}
    </div>
  )
}

function UpdateEntry({ u }: { u: UpdateItem }) {
  const body = useRef<HTMLParagraphElement>(null)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const el = body.current
    if (el) setCut(el.scrollHeight > el.clientHeight + 1)
  }, [u.description])
  return (
    <article className="update-entry">
      <h3 className="update-head">{dayjs(u.on_date).format('MMMM D, YYYY')}</h3>
      <div className="update-clamp">
        <p ref={body} className="update-body">{u.description}</p>
        {cut && <Link to={`/updates?u=update:${u.id}`} className="update-more">Read more <Icon icon="chevron-right" size={14} /></Link>}
      </div>
    </article>
  )
}
