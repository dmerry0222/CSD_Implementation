import { Breadcrumbs } from '@blueprintjs/core'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header } from './Header'

/** One step in the trail. Every crumb but the last should have a `to`; the last is the current page. */
export interface Crumb { text: string; to?: string }

/**
 * Every page except the home page: the header, then a Blueprint breadcrumb trail (Home > ... > this page) in place of a page
 * title, then the content. `homeTo` is where "Home" goes (a milestone page sends it to the timeline with that milestone focused).
 * `actions` sit right-aligned on the breadcrumb row.
 */
export function PageFrame({ crumbs, homeTo = '/', actions, children }: { crumbs: Crumb[]; homeTo?: string; actions?: ReactNode; children?: ReactNode }) {
  const nav = useNavigate()
  const last = crumbs.length - 1
  const items = [{ text: 'Home', onClick: () => nav(homeTo) }, ...crumbs.map((c, i) => (i === last || !c.to ? { text: c.text } : { text: c.text, onClick: () => nav(c.to!) }))]
  return (
    <div className="pageframe">
      <Header />
      <div className="pageframe-body">
        <div className="crumbs-row">
          <Breadcrumbs className="crumbs" items={items} />
          {actions}
        </div>
        {children}
      </div>
    </div>
  )
}
