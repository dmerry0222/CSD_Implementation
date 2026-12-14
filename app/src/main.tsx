import { HotkeysProvider } from '@blueprintjs/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './hooks/useAuth'
import { applyTheme, applyTokens, loadTheme, loadTokens } from './tokens/tokens'
import './styles/index.css'

// Apply persisted tokens and theme before first paint.
applyTokens(loadTokens())
applyTheme(loadTheme())

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } } })

// HashRouter: URLs look like /#/milestone/<id>, which works on static hosts like GitHub Pages.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <HotkeysProvider>
          <AuthProvider><App /></AuthProvider>
        </HotkeysProvider>
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>,
)
