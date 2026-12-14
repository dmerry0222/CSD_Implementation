import { Button, InputGroup, NonIdealState, Spinner, Tag, TextArea } from '@blueprintjs/core'
import dayjs from 'dayjs'
import messageSquare from 'lucide-static/icons/message-square.svg?raw'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { lucideIcon } from '../components/lucideIcon'
import { ShortDateInput } from '../components/ShortDateInput'
import { CommentView } from '../features/comments/CommentView'
import { contextFor } from '../features/comments/context'
import { Dropdown } from '../features/timeline/Dropdown'
import { useAuth } from '../hooks/useAuth'
import { InlineText } from '../features/milestone/Inline'
import { useCommentEmails, useCommentReplies, useComments } from '../hooks/useComments'
import { useTimelineData } from '../hooks/useTimelineData'
import { isConnected } from '../lib/supabase'
import { useWrite } from '../lib/useWrite'
import { plainDate } from '../lib/timeline/dates'
import { PageFrame } from '../shell/PageFrame'
import type { CommentReply, CommentRow } from '../types/db'

type Show = 'all' | 'open' | 'answered' | 'hidden'
// `short` is what the closed dropdown says; `label` is the menu entry.
const SHOW: Record<Show, { label: string; short: string }> = {
  all: { label: 'All comments', short: 'All' }, open: { label: 'Not yet answered', short: 'Unanswered' },
  answered: { label: 'Answered', short: 'Answered' }, hidden: { label: 'Hidden from visitors', short: 'Hidden' },
}

const dayOf = (c: CommentRow) => dayjs(c.created_on).format('YYYY-MM-DD')
const firstLine = (c: CommentRow) => c.body.split('\n')[0]

/**
 * Every public comment, newest first, laid out like the Updates page: a searchable list on the left, the chosen comment and the public reply
 * on the right. Admins also reply, hide (and restore) comments, and see the private email if one was given. Selection lives in the URL (?c=id).
 */
export function Comments() {
  const { isAdmin } = useAuth()
  const { data: comments = [], isLoading, isError } = useComments()
  const { data: replies } = useCommentReplies()   // if 14_comment_replies.sql has not been run this stays empty and the page still works
  const { data: ws } = useTimelineData()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [show, setShow] = useState<Show>('all')
  const crumbs = [{ text: 'Comments' }]

  const repliesOf = (c: CommentRow) => replies?.get(c.id) ?? []

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const of = (c: CommentRow) => replies?.get(c.id) ?? []
    return comments.filter((c) => (show === 'hidden' ? !!c.archived_on : show === 'all' || !c.archived_on)
      && (show !== 'open' || of(c).length === 0) && (show !== 'answered' || of(c).length > 0)
      && (!from || dayOf(c) >= from) && (!to || dayOf(c) <= to)
      && (!needle || c.body.toLowerCase().includes(needle) || of(c).some((r) => r.body.toLowerCase().includes(needle)) || (c.display_name ?? '').toLowerCase().includes(needle)))
  }, [comments, replies, q, from, to, show])

  if (!isConnected) return <PageFrame crumbs={crumbs}><NonIdealState icon="offline" title="Not connected" /></PageFrame>
  if (isLoading) return <PageFrame crumbs={crumbs}><Spinner /></PageFrame>
  if (isError) return <PageFrame crumbs={crumbs}><NonIdealState icon="error" title="Comments are not available yet" description="The comments table has not been set up in the database." /></PageFrame>

  const selected = shown.find((c) => c.id === params.get('c')) ?? shown[0]
  const modes = (Object.keys(SHOW) as Show[]).filter((k) => k !== 'hidden' || isAdmin)

  return (
    <PageFrame crumbs={crumbs}>
      <div className="upd">
        <aside className="upd-side" aria-label="Comments">
          <div className="upd-filters">
            <InputGroup className="upd-search" leftIcon="search" placeholder="Search comments" aria-label="Search comments" value={q} onChange={(e) => setQ(e.target.value)}
              rightElement={q ? <Button minimal small icon="cross" aria-label="Clear search" onClick={() => setQ('')} /> : undefined} />
            <ShortDateInput label="From date" value={from} onChange={setFrom} />
            <span className="muted">to</span>
            <ShortDateInput label="To date" value={to} onChange={setTo} />
            {(from || to) && <Button minimal small icon="cross" aria-label="Clear dates" onClick={() => { setFrom(''); setTo('') }} />}
            <Dropdown label={SHOW[show].short} items={modes.map((k) => ({ key: k, text: SHOW[k].label, active: show === k, onSelect: () => setShow(k) }))} />
          </div>
          <ul className="upd-list">
            {shown.length === 0 && <li className="muted small upd-empty">{comments.length === 0 ? 'No comments yet.' : 'Nothing matches.'}</li>}
            {shown.map((c) => (
              <li key={c.id}>
                <button type="button" className={`upd-item ${c === selected ? 'is-on' : ''}`} onClick={() => setParams({ c: c.id }, { replace: true })}>
                  {lucideIcon(messageSquare)}
                  <span className="upd-item-date">{plainDate(dayOf(c))}{repliesOf(c).length ? ' · Answered' : ''}{c.archived_on ? ' · Hidden' : ''}</span>
                  <span className="upd-item-title truncate" style={{ gridColumn: 2 }} title={firstLine(c)}>{firstLine(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <article className="upd-read">
          {selected ? (
            <>
              {selected.archived_on && <Tag intent="warning" minimal>Hidden from visitors</Tag>}
              <CommentView name={selected.display_name} when={selected.created_on} context={contextFor(ws, selected.milestone_id, selected.workstream_id)} body={selected.body} />
              {repliesOf(selected).map((r) => <ReplyView key={r.id} r={r} editable={isAdmin} />)}
              {isAdmin && <AdminPanel key={selected.id} c={selected} hasReplies={repliesOf(selected).length > 0} />}
            </>
          ) : <NonIdealState icon="inbox" title={comments.length === 0 ? 'No comments yet' : 'Nothing to show'} description={comments.length === 0 ? 'Use "Share a Comment" to add the first one.' : 'Try clearing a filter.'} />}
        </article>
      </div>
    </PageFrame>
  )
}

/** One public reply. For an admin, clicking the text edits it (click away or Ctrl+Enter saves) and the small x removes it. */
function ReplyView({ r, editable }: { r: CommentReply; editable: boolean }) {
  const write = useWrite()
  return (
    <div className="cmt-reply">
      <div className="cmt-reply-label">
        <span>Reply · {dayjs(r.created_on).format('MMMM D, YYYY')}</span>
        <span className="grow" />
        {editable && <Button minimal small icon="cross" aria-label="Remove this reply" title="Remove this reply" onClick={() => write((sb) => sb.from('comment_replies').update({ archived_on: new Date().toISOString() }).eq('id', r.id))} />}
      </div>
      <p className="upd-body">
        <InlineText multiline required editable={editable} label="reply" value={r.body}
          onCommit={(v) => { void write((sb) => sb.from('comment_replies').update({ body: v }).eq('id', r.id)) }} />
      </p>
    </div>
  )
}

/** Admin only: add another public reply, hide or restore the comment, and see the private email (if one was given). */
function AdminPanel({ c, hasReplies }: { c: CommentRow; hasReplies: boolean }) {
  const write = useWrite()
  const { data: emails } = useCommentEmails()
  const [reply, setReply] = useState('')
  const email = emails?.get(c.id)
  const post = async () => { if (await write((sb) => sb.from('comment_replies').insert({ comment_id: c.id, body: reply.trim() }))) setReply('') }
  return (
    <div className="stack cmt-admin">
      <TextArea fill rows={3} aria-label="New public reply" placeholder={hasReplies ? 'Add another public reply' : 'Public reply (visible to everyone)'} value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="row">
        <Button intent="primary" text="Post reply" disabled={!reply.trim()} onClick={post} />
        <Button minimal text={c.archived_on ? 'Show again' : 'Hide comment'} icon={c.archived_on ? 'eye-open' : 'eye-off'}
          onClick={() => write((sb) => sb.from('comments').update({ archived_on: c.archived_on ? null : new Date().toISOString() }).eq('id', c.id))} />
        <span className="grow" />
        <span className="muted small">{email ? <>Private email: <a href={`mailto:${email}`}>{email}</a></> : 'No email given'}</span>
      </div>
    </div>
  )
}
