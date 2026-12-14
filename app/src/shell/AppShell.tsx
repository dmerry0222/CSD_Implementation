import { Outlet } from 'react-router-dom'

/** Pages draw their own header (the home page lays it out beside the timeline), so the shell is just the routed page. */
export function AppShell() {
  return <Outlet />
}
