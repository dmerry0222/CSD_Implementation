import { Navigate, Route, Routes } from 'react-router-dom'
import { Home } from './pages/Home'
import { Comments } from './pages/Comments'
import { Partners } from './pages/Partners'
import { Updates } from './pages/Updates'
import { MilestoneDetails } from './pages/MilestoneDetails'
import { WorkstreamPage } from './pages/WorkstreamPage'
import { Workstreams } from './pages/Workstreams'
import { AppShell } from './shell/AppShell'

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="workstreams" element={<Workstreams />} />
        <Route path="workstreams/:id" element={<WorkstreamPage />} />
        <Route path="milestone/:id" element={<MilestoneDetails />} />
        <Route path="updates" element={<Updates />} />
        <Route path="comments" element={<Comments />} />
        <Route path="partners" element={<Partners />} />
        <Route path="milestones" element={<Navigate to="/workstreams" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
