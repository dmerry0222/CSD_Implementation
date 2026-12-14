import { Button, Menu, MenuDivider, MenuItem, Popover, Tooltip } from '@blueprintjs/core'
import type { IconName } from '@blueprintjs/icons'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import bookOpenCheck from 'lucide-static/icons/book-open-check.svg?raw'
import graphHub from 'lucide-static/icons/graph-hub.svg?raw'
import house from 'lucide-static/icons/house.svg?raw'
import messageSquare from 'lucide-static/icons/message-square.svg?raw'
import rss from 'lucide-static/icons/rss.svg?raw'
import userRoundGroup from 'lucide-static/icons/user-round-group.svg?raw'
import { lucideIcon as menuIcon } from '../components/lucideIcon'
import { SignInDialog } from '../components/SignInDialog'
import { CommentDialog } from '../features/comments/CommentDialog'
import { useCommentContext } from '../features/comments/context'
import { useAuth } from '../hooks/useAuth'
import { applyTheme, loadTheme, saveTheme } from '../tokens/tokens'
import { GlobalSearch } from './GlobalSearch'

// ---- CONFIG ----
// Letter inside the blue logo square, and the title beside it. Clicking either returns to the home page.
const LOGO_LETTER = 'C'
const TITLE = 'Career Strategy & Design'
// The curriculum site opens in a new tab.
const CURRICULUM_URL = 'https://dmerry0222.github.io/CareerStrategyandDesign/'
// The pages the search box can jump to (the menu row has the same pages).
export const PAGE_LINKS: { to: string; label: string; icon: IconName }[] = [
  { to: '/workstreams', label: 'Workstreams', icon: 'layers' },
  { to: '/updates', label: 'Updates', icon: 'chat' },
  { to: '/comments', label: 'Comments', icon: 'comment' },
  { to: '/partners', label: 'Implementation Partners', icon: 'people' },
]
// The button menu under the title, in order.
const MENU: { to: string; label: string; svg: string }[] = [
  { to: '/', label: 'Home', svg: house },
  { to: '/workstreams', label: 'Workstreams', svg: graphHub },
  { to: '/partners', label: 'Implementation Partners', svg: userRoundGroup },
  { to: '/updates', label: 'Updates', svg: rss },
]
// ---- END CONFIG ----

/** Title row (logo and title on the left, search and settings on the right) over a row of page buttons. Identical on every page. */
export function Header() {
  const nav = useNavigate()
  const loc = useLocation()
  const auth = useAuth()
  const [searchOpen, setSearchOpen] = useState(false)
  const [signInOpen, setSignInOpen] = useState(false)
  const [commentOpen, setCommentOpen] = useState(false)
  const commentContext = useCommentContext()
  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme)
  useEffect(() => { applyTheme(theme); saveTheme(theme) }, [theme])

  const here = (to: string) => (to === '/' ? loc.pathname === '/' : loc.pathname === to || loc.pathname.startsWith(to + '/') || (to === '/workstreams' && loc.pathname.startsWith('/milestone/')))

  return (
    <header className="hdr">
      <div className="hdr-top">
        <button type="button" className="brand" aria-label={`${TITLE}: go to the home page`} onClick={() => nav('/')}>
          <span className="brand-logo" aria-hidden>{LOGO_LETTER}</span>
          <span className="brand-text"><h1>{TITLE}</h1></span>
        </button>

        <div className="hdr-actions">
          {/* An admin previewing the public view sees no edit controls, which is easy to mistake for being signed out. */}
          {auth.realAdmin && auth.viewAsVisitor && (
            <Tooltip content="Click to go back to editing" placement="bottom" compact>
              <Button size="small" intent="warning" variant="outlined" icon="eye-open" text="Viewing as visitor" onClick={() => auth.setViewAsVisitor(false)} />
            </Tooltip>
          )}
          {searchOpen ? <GlobalSearch onClose={() => setSearchOpen(false)} /> : (
            <Tooltip content="Search" placement="bottom" compact><Button minimal icon="search" aria-label="Search" onClick={() => setSearchOpen(true)} /></Tooltip>
          )}
          <Popover
            placement="bottom-end" minimal
            content={
              <Menu>
                {auth.email && <MenuItem icon="user" text={auth.realAdmin ? `${auth.email} (admin${auth.viewAsVisitor ? ', viewing as visitor' : ''})` : auth.email} disabled />}
                {auth.realAdmin && <MenuItem icon={auth.viewAsVisitor ? 'edit' : 'eye-open'} text={auth.viewAsVisitor ? 'View as admin' : 'View as visitor'} shouldDismissPopover={false} onClick={() => auth.setViewAsVisitor(!auth.viewAsVisitor)} />}
                <MenuItem icon={theme === 'dark' ? 'flash' : 'moon'} text={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} shouldDismissPopover={false} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
                <MenuDivider />
                {auth.email ? <MenuItem icon="log-out" text="Sign out" onClick={() => auth.signOut()} /> : <MenuItem icon="log-in" text="Sign in" onClick={() => setSignInOpen(true)} />}
              </Menu>
            }
          >
            <Tooltip content="Settings" placement="bottom" compact><Button minimal icon="cog" aria-label="Settings" /></Tooltip>
          </Popover>
        </div>
      </div>

      <nav className="hdr-menu" aria-label="Site">
        {MENU.map((p) => <Button key={p.to} icon={menuIcon(p.svg)} text={p.label} active={here(p.to)} onClick={() => nav(p.to)} />)}
        <Button icon={menuIcon(bookOpenCheck)} text="Curriculum" onClick={() => window.open(CURRICULUM_URL, '_blank', 'noopener')} />
        {/* The home page has the comment form on it (and no room here, beside the timeline); every other page gets a button that opens it. */}
        {loc.pathname !== '/' && <Button icon={menuIcon(messageSquare)} text="Share a Comment" onClick={() => setCommentOpen(true)} />}
      </nav>
      <CommentDialog isOpen={commentOpen} onClose={() => setCommentOpen(false)} context={commentContext} />
      <SignInDialog isOpen={signInOpen} onClose={() => setSignInOpen(false)} />
    </header>
  )
}
