import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Link, NavLink, Navigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Layers,
  BookMarked,
  BookA,
  PenLine,
  Mic,
  Timer,
  ClipboardList,
  History,
  NotebookPen,
  ChartNoAxesCombined,
  Settings,
  Boxes,
  Library,
  Sun,
  Moon,
  Menu,
  PanelLeftClose,
  Target,
  GraduationCap,
  Clock3,
  ListChecks,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { ui, useProfile, save, load, warn, library } from './store'
import { identity } from './profiles'
import { strict } from './domain'
const Studio = lazy(() => import('./features/Studio'))
const Lab = lazy(() => import('./features/Lab'))
const Knowledge = lazy(() => import('./features/Knowledge'))
const Tutor = lazy(() => import('./features/Tutor'))
const Reports = lazy(() => import('./features/Review').then((m) => ({ default: m.History })))
const Dashboard = lazy(() => import('./features/Dashboard')),
  Learn = lazy(() => import('./features/Learn')),
  Exam = lazy(() => import('./features/Exam')),
  Practice = lazy(() => import('./features/Practice')),
  Results = lazy(() => import('./features/Review')),
  Assess = lazy(() => import('./features/Assess')),
  Study = lazy(() => import('./features/Study')),
  Words = lazy(() => import('./features/Words')),
  Manage = lazy(() => import('./features/Manage'))
const groups = [
  [
    'Workspace',
    ['dashboard', 'Dashboard', LayoutDashboard],
    ['daily', 'Daily study', CalendarDays],
    ['planner', 'Study planner', ListChecks],
    ['knowledge', 'Knowledge map', ChartNoAxesCombined],
    ['analytics', 'Analytics', ChartNoAxesCombined],
  ],
  [
    'Learn',
    ['tutor', 'Personal tutor', GraduationCap],
    ['learn', 'Playbook', BookOpen],
    ['curriculum', 'Curriculum', GraduationCap],
    ['vocabulary', 'Vocabulary', Layers],
    ['dictionary', 'Dictionary', BookA],
  ],
  [
    'Practise',
    ['practice', 'Practice', Target],
    ['quiz', 'Quiz builder', Clock3],
    ['sectional', 'Section tests', Timer],
    ['mocks', 'Full mocks', ClipboardList],
    ['lab', 'Language lab', PenLine],
    ['writing', 'Writing lab', PenLine],
    ['speaking', 'Speaking lab', Mic],
  ],
  [
    'Review',
    ['review', 'History', History],
    ['mistakes', 'Mistakes', NotebookPen],
    ['library', 'Library', BookMarked],
    ['content-packs', 'Content packs', Boxes],
  ],
] as const
export const disclaimer = 'Unofficial practice platform — not affiliated with or endorsed by ETS.'
function Shell() {
  const { drawer, toggle, small, collapse } = ui(),
    p = useProfile(),
    path = useLocation().pathname,
    active = useLiveQuery(
      async () =>
        (await db.runs.where('state').anyOf(['active', 'instructions']).filter(strict).first()) ?? null,
    )
  const solo = path.startsWith('/exam/')
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme
  }, [p.theme])
  useEffect(() => {
    window.scrollTo(0, 0)
    if (ui.getState().drawer) toggle()
  }, [path, toggle])
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ui.getState().drawer) toggle()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [toggle])
  if (active === undefined) return <div className="loading">Checking for an active assessment…</div>
  if (active && path !== '/exam/' + active.id) return <Navigate replace to={'/exam/' + active.id} />
  if (solo)
    return (
      <Routes>
        <Route path="/exam/:sessionId" element={<Exam key={path} />} />
      </Routes>
    )
  return (
    <div className={'shell ' + (small ? 'compact ' : '') + (drawer ? 'opened' : '')}>
      {drawer && <button className="scrim" aria-label="Close navigation" onClick={toggle} />}
      <aside>
        <div className="brand">
          <img width="35" src="/mark.svg" alt="" />
          <span>PrepForge</span>
          <button className="icon desktop" onClick={collapse} aria-label="Collapse sidebar">
            <PanelLeftClose />
          </button>
          <button className="icon mobile" aria-label="Close" onClick={toggle}>
            <X />
          </button>
        </div>
        <nav>
          {groups.map(([name, ...items]) => (
            <div key={name}>
              <small>{name}</small>
              {items.map(([to, title, Icon]) => (
                <NavLink key={to} title={title} to={'/' + to}>
                  <Icon />
                  <span>{title}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <NavLink className="settings" to="/settings" title="Settings">
          <Settings />
          <span>Settings</span>
        </NavLink>
      </aside>
      <div className="body">
        <header className="top row spread">
          <div className="row">
            <button onClick={toggle} aria-label="Navigation" className="icon mobile">
              <Menu />
            </button>
            {small && (
              <button className="icon desktop" onClick={collapse} aria-label="Open sidebar">
                <PanelLeftOpen />
              </button>
            )}
            <div className="switch">
              {(['GRE', 'TOEFL'] as const).map((exam) => (
                <button key={exam} aria-pressed={p.exam === exam} onClick={() => save({ ...p, exam })}>
                  {exam === 'GRE' ? 'GRE' : 'TOEFL iBT'}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <span className="desktop row muted">
              <CalendarDays />
              {new Date().toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            <button
              aria-label="Toggle theme"
              className="icon"
              onClick={() => save({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' })}
            >
              {p.theme === 'dark' ? <Sun /> : <Moon />}
            </button>
            <Link className="avatar" aria-label="Profile" to="/settings">
              {p.name ? p.name.charAt(0).toUpperCase() : <GraduationCap />}
            </Link>
          </div>
        </header>
        <main key={path + p.exam}>
          <Routes>
            <Route path="/studio" element={<Studio />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="/tutor/:lessonId?" element={<Tutor />} />
            <Route path="/learn/:lessonId?" element={<Learn />} />
            <Route path="/curriculum" element={<Learn />} />
            <Route path="/results/:sessionId" element={<Results />} />
            <Route path="/review" element={<Reports />} />
            {['practice', 'quiz', 'writing', 'speaking'].map((x) => (
              <Route key={x} path={'/' + x} element={<Practice />} />
            ))}
            {['sectional', 'mocks'].map((x) => (
              <Route key={x} path={'/' + x} element={<Assess />} />
            ))}
            {['daily', 'planner', 'analytics', 'mistakes', 'library'].map((x) => (
              <Route key={x} path={'/' + x} element={<Study />} />
            ))}
            {['dictionary/:lemmaId?', 'vocabulary'].map((x) => (
              <Route key={x} path={'/' + x} element={<Words />} />
            ))}
            {['content-packs', 'settings'].map((x) => (
              <Route key={x} path={'/' + x} element={<Manage />} />
            ))}
            <Route path="*" element={<Navigate replace to="/dashboard" />} />
          </Routes>
          <footer className="fine">
            <Library />
            {disclaimer}
          </footer>
        </main>
      </div>
    </div>
  )
}
export default function App() {
  const { message, alert } = ui(),
    ready = library((s) => s.ready)
  useEffect(() => {
    if (identity === 'unavailable') {
      warn(
        Error(
          'Learner index unreadable. No profile data was opened. Restore the learner index from this device before continuing.',
        ),
      )
      return
    }
    load().catch(warn)
    const error = (e: PromiseRejectionEvent) => warn(e.reason)
    window.addEventListener('unhandledrejection', error)
    return () => window.removeEventListener('unhandledrejection', error)
  }, [])
  return (
    <>
      {message && (
        <div role="alert" className="toast">
          {message}
          <button
            onClick={() => {
              alert('')
              if (!ready) location.reload()
            }}
          >
            {ready ? 'Dismiss' : 'Retry'}
          </button>
        </div>
      )}
      <Suspense fallback={<div className="loading">Opening workspace…</div>}>
        {ready ? <Shell /> : <div className="loading">Opening PrepForge…</div>}
      </Suspense>
    </>
  )
}
