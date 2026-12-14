import { useQuery } from '@tanstack/react-query'
import { useMemo, type CSSProperties } from 'react'
import { cleanSvg } from '../lib/svg'
import { isConnected, supabase } from '../lib/supabase'
import book from 'lucide-static/icons/book-open.svg?raw'
import briefcase from 'lucide-static/icons/briefcase.svg?raw'
import buildingTwo from 'lucide-static/icons/building-2.svg?raw'
import calendar from 'lucide-static/icons/calendar.svg?raw'
import chart from 'lucide-static/icons/chart-column.svg?raw'
import circle from 'lucide-static/icons/circle.svg?raw'
import clipboardList from 'lucide-static/icons/clipboard-list.svg?raw'
import compass from 'lucide-static/icons/compass.svg?raw'
import database from 'lucide-static/icons/database.svg?raw'
import fileText from 'lucide-static/icons/file-text.svg?raw'
import flag from 'lucide-static/icons/flag.svg?raw'
import globe from 'lucide-static/icons/globe.svg?raw'
import graduationCap from 'lucide-static/icons/graduation-cap.svg?raw'
import handshake from 'lucide-static/icons/handshake.svg?raw'
import heart from 'lucide-static/icons/heart.svg?raw'
import heartHandshake from 'lucide-static/icons/heart-handshake.svg?raw'
import landmark from 'lucide-static/icons/landmark.svg?raw'
import layers from 'lucide-static/icons/layers.svg?raw'
import lightbulb from 'lucide-static/icons/lightbulb.svg?raw'
import megaphone from 'lucide-static/icons/megaphone.svg?raw'
import messageSquare from 'lucide-static/icons/message-square.svg?raw'
import network from 'lucide-static/icons/network.svg?raw'
import puzzle from 'lucide-static/icons/puzzle.svg?raw'
import rocket from 'lucide-static/icons/rocket.svg?raw'
import scale from 'lucide-static/icons/scale.svg?raw'
import search from 'lucide-static/icons/search.svg?raw'
import shieldCheck from 'lucide-static/icons/shield-check.svg?raw'
import star from 'lucide-static/icons/star.svg?raw'
import target from 'lucide-static/icons/target.svg?raw'
import trophy from 'lucide-static/icons/trophy.svg?raw'
import userCheck from 'lucide-static/icons/user-check.svg?raw'
import users from 'lucide-static/icons/users.svg?raw'
import wrench from 'lucide-static/icons/wrench.svg?raw'
import zap from 'lucide-static/icons/zap.svg?raw'

// Lucide icons by the name stored in workstreams.lucide_icon. Each is imported by file (as raw SVG text), never through the
// lucide-react package, whose full icon set makes the Vite dev server hang on startup. Icons added from the picker's search
// live in the database instead (see useExtraIcons). An unknown name shows a plain circle.
const ICONS: Record<string, string> = {
  landmark, 'book-open': book, database, handshake, compass, users, 'chart-column': chart, megaphone, 'heart-handshake': heartHandshake,
  briefcase, 'building-2': buildingTwo, calendar, 'clipboard-list': clipboardList, 'file-text': fileText, flag, globe, 'graduation-cap': graduationCap,
  heart, layers, lightbulb, 'message-square': messageSquare, network, puzzle, rocket, scale, search, 'shield-check': shieldCheck, star, target, trophy,
  'user-check': userCheck, wrench, zap, circle,
}
/** Names of the icons that ship inside the app. */
export const BUILT_IN_ICON_NAMES = Object.keys(ICONS).filter((n) => n !== 'circle')

/**
 * Icons an admin added from the full Lucide list (08_icons.sql): name -> cleaned SVG text. Loaded once and shared by every icon on
 * the page. Before 08 has been run the table does not exist, and that quietly means "no extra icons".
 */
export function useExtraIcons(): Record<string, string> {
  const { data } = useQuery({
    queryKey: ['icons'], enabled: isConnected, staleTime: 5 * 60_000,
    queryFn: async () => {
      const r = await supabase!.from('icons').select('name, svg')
      const out: Record<string, string> = {}
      for (const row of (r.error ? [] : r.data) as { name: string; svg: string }[]) { const svg = cleanSvg(row.svg); if (svg) out[row.name] = svg }
      return out
    },
  })
  return data ?? {}
}

/** Every icon name the picker offers: the built-in ones, then any the admin added. */
export function useIconNames(): string[] {
  const extra = useExtraIcons()
  return useMemo(() => [...BUILT_IN_ICON_NAMES, ...Object.keys(extra).filter((n) => !(n in ICONS)).sort()], [extra])
}

/** A workstream's icon in its identity color (`hex`). Sized by the surrounding text unless `size` is given. */
export function WorkstreamIcon({ name, hex, size }: { name: string | undefined; hex: string | undefined; size?: number }) {
  const extra = useExtraIcons()
  const svg = ICONS[name ?? ''] ?? extra[name ?? ''] ?? circle
  const style: CSSProperties = { color: hex, ...(size ? { width: size, height: size } : {}) }
  // Built-in SVG text comes from our own dependency; added icons were run through cleanSvg (shapes only) when loaded.
  return <span className="ws-icon" style={style} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
}
