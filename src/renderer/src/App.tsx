import { useEffect, useMemo } from 'react'
import { StartupScreen } from './components/StartupScreen'
import { AlertCircle, Columns3, Plus, Search, Settings, X } from 'lucide-react'
import { StatsBar } from './components/StatsBar'
import { Board } from './components/Board'
import { ProcessDialog } from './components/ProcessDialog'
import { ProcessView } from './components/ProcessView'
import { StagesDialog } from './components/StagesDialog'
import { DeleteStageDialog } from './components/DeleteStageDialog'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { SettingsDialog } from './components/SettingsDialog'
import { ProcessListDialog } from './components/ProcessListDialog'
import { FiltersSidebar } from './components/FiltersSidebar'
import { activeFilterCount, effectiveFilters, isVisible, onBoard, useStore } from './store'
import { useT } from './lib/i18n'
import { usePartOfDay } from './lib/greeting'
import logo from '../../../resources/icon.svg'

export default function App() {
  const t = useT()
  const load = useStore((s) => s.load)
  const loaded = useStore((s) => s.loaded)
  const processes = useStore((s) => s.processes)
  const search = useStore((s) => s.search)
  const setSearch = useStore((s) => s.setSearch)
  const openStagesDialog = useStore((s) => s.openStagesDialog)
  const openEditor = useStore((s) => s.openEditor)
  const openSettings = useStore((s) => s.openSettings)
  const filters = useStore((s) => s.filters)
  const filtersSidebar = useStore((s) => s.filtersSidebar)
  const showEnded = useStore((s) => s.showEnded)
  const showStats = useStore((s) => s.showStats)
  const account = useStore((s) => s.account)
  const partOfDay = usePartOfDay()
  const entered = useStore((s) => s.entered)

  useEffect(() => {
    load()
  }, [load])

  const visibleCount = useMemo(
    () =>
      processes.filter((p) => isVisible(p, { search, filters, filtersSidebar, showEnded })).length,
    [processes, search, filters, filtersSidebar, showEnded]
  )
  const boardCount = processes.filter((p) => onBoard(p, showEnded)).length
  const narrowed =
    search.trim() !== '' ||
    activeFilterCount(effectiveFilters({ filters, filtersSidebar, showEnded })) > 0

  // The startup window shows only the sign-in panel (errors appear inside it).
  if (!entered) return <StartupScreen />

  return (
    <div className="flex h-full flex-col">
      {/* Title bar: draggable, leaves room on the right for the window controls. */}
      <header className="drag flex h-10 shrink-0 items-center gap-2 pr-40 pl-6">
        <img src={logo} alt="" className="size-6" draggable={false} />
        <span className="text-[13px] font-semibold tracking-tight text-muted">Dashprocess</span>
      </header>

      <div className="flex min-h-0 flex-1">
        {filtersSidebar && <FiltersSidebar />}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-end justify-between gap-4 px-7 pt-3 pb-5">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-fg">
                {account
                  ? t.app.greeting[partOfDay](account.givenName || account.name)
                  : t.app.pipeline}
              </h1>
              <p className="mt-0.5 text-[13px] text-muted">
                {loaded
                  ? narrowed
                    ? t.app.shown(visibleCount, boardCount)
                    : t.app.onBoard(visibleCount)
                  : t.app.loading}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setSearch('')}
                  placeholder={t.app.search}
                  className="pl-9"
                />
              </div>
              <Button
                size="icon"
                className="size-9"
                onClick={() => openSettings(true)}
                aria-label={t.app.settings}
                title={t.app.settings}
              >
                <Settings />
              </Button>
              <Button onClick={() => openStagesDialog(true)}>
                <Columns3 />
                {t.app.manageStages}
              </Button>
              <Button variant="primary" onClick={() => openEditor({ mode: 'new' })}>
                <Plus />
                {t.app.newProcess}
              </Button>
            </div>
          </div>
          {showStats && <StatsBar />}
          {loaded && <Board />}
        </main>
      </div>

      <ProcessView />
      <ProcessDialog />
      <StagesDialog />
      <DeleteStageDialog />
      <SettingsDialog />
      <ProcessListDialog />
      <Toast />
    </div>
  )
}

function Toast() {
  const toast = useStore((s) => s.toast)
  const clear = useStore((s) => s.clearToast)
  const t = useT()
  if (!toast) return null
  return (
    <div
      role="alert"
      // pointer-events-auto: an open dialog disables clicks outside it, which would block Dismiss.
      className="animate-menu-in pointer-events-auto fixed right-5 bottom-5 z-[60] flex max-w-sm items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-[var(--shadow-lift)]"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
      <p className="text-[13px] text-fg">{toast}</p>
      <button onClick={clear} className="text-subtle hover:text-fg" aria-label={t.common.dismiss}>
        <X className="size-4" />
      </button>
    </div>
  )
}
