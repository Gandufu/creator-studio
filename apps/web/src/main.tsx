import '@creator-studio/tokens/tokens.css'
import './app/base.css'
import './app/common.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, StrictMode, Suspense, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Session } from './app/Session'
import { Shell } from './app/Shell'
import { useUi } from './app/ui'
import { Busy } from './components/State'
import './features/creation/photos.css'
import './features/records/review.css'
import './features/gallery/gallery.css'
import { kinds } from './features/creation/types'
import { home } from './features/materials/data'
import { Records } from './features/records/Records'
import { Drive } from './features/settings/Drive'
import { CallHistory, McpSettings } from './features/settings/McpSettings'
import { Models } from './features/settings/Models'
import { Settings } from './features/settings/Settings'

const Gallery = lazy(async () => ({ default: (await import('./features/gallery/Gallery')).Gallery }))
const AlbumPage = lazy(async () => ({ default: (await import('./features/gallery/Album')).AlbumPage }))
const Character = lazy(async () => ({ default: (await import('./features/materials/Character')).Character }))
const Creator = lazy(async () => ({ default: (await import('./features/creation/Creator')).Creator }))
const Collection = lazy(async () => ({
  default: (await import('./features/materials/Collection')).Collection,
}))
const Library = lazy(async () => ({ default: (await import('./features/materials/Library')).Library }))

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 8000 }, mutations: { retry: false } },
})
function App() {
  const theme = useUi((state) => state.theme)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  return (
    <Session>
      <Suspense fallback={<Busy />}>
        <Routes>
          <Route element={<Shell />}>
            {kinds.map((kind) => (
              <Route key={kind} path={home[kind]} element={<Library key={kind} kind={kind} />} />
            ))}
            {(['pose', 'wear'] as const).map((kind) => (
              <Route key={kind} path={`${home[kind]}/new`} element={<Collection key={kind} kind={kind} />} />
            ))}
            {(['pose', 'wear'] as const).map((kind) => (
              <Route key={kind} path={`${home[kind]}/:id`} element={<Collection key={kind} kind={kind} />} />
            ))}
            <Route path="/studio/image/people/new" element={<Character />} />
            <Route path="/studio/image/people/:id" element={<Character />} />
            <Route path="/studio/image" element={<Records />} />
            <Route path="/studio/image/gallery" element={<Gallery />} />
            <Route path="/studio/image/gallery/:id" element={<AlbumPage />} />
            <Route path="/studio/image/new" element={<Creator />} />
            <Route path="/studio/image/tasks/:id" element={<Creator />} />
            <Route element={<Settings />}>
              <Route path="/settings/mcp" element={<McpSettings />} />
              <Route path="/settings/calls" element={<CallHistory />} />
              <Route path="/settings/models" element={<Models />} />
              <Route path="/admin/drive" element={<Drive />} />
            </Route>
            <Route path="*" element={<Navigate replace to="/studio/image" />} />
          </Route>
        </Routes>
      </Suspense>
    </Session>
  )
}
const root = document.getElementById('root')
if (!root) throw Error('Missing root')
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
