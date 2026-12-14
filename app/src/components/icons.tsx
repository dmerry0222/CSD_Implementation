import type { ReactNode } from 'react'

// A few Lucide icons (https://lucide.dev, ISC license) as inline SVG. Importing the lucide-react package makes the
// Vite dev server pre-bundle ~1,700 icon modules, which hangs startup; four paths are all this site needs so far.
// Workstream icons stored in the database (by Lucide name) will get a small lookup when they are first drawn.
const svg = (paths: ReactNode) => ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{paths}</svg>
)

export const Plus = svg(<><path d="M5 12h14" /><path d="M12 5v14" /></>)
export const X = svg(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>)
export const ChevronRight = svg(<path d="m9 18 6-6-6-6" />)
export const ChevronUp = svg(<path d="m18 15-6-6-6 6" />)
export const ExternalLink = svg(<><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></>)
