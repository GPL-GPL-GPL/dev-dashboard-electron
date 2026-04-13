import { useEffect, useCallback } from 'react'
import { useStore } from './state/store'
import OverviewPage from './components/OverviewPage'
import ProjectWorkspace from './components/ProjectWorkspace'
import CommandPalette from './components/CommandPalette'
import HelpDrawer from './components/HelpDrawer'
import { formatTimestamp } from './lib/format'
import { FILTER_OPTIONS, TIMEFRAME_OPTIONS, HELP_SECTIONS } from './lib/workbench'
import type { Timeframe, QueueSort, OverviewFacet } from '@shared/types'

export default function App() {
  const {
    settings, snapshot, shellState, saving, refreshing, loading,
    errorMessage, statusMessage,
    paletteOpen, helpOpen,
    sortedEntries, allProjects,
    bootstrap, refreshPortfolio, updateSettings
  } = useStore()

  useEffect(() => { bootstrap() }, [bootstrap])

  // Load actions when selected project changes
  const selectedProject = useStore(s => s.selectedProject)
  const loadActionsFor = useStore(s => s.loadActionsFor)
  const loadTelemetryConfigFor = useStore(s => s.loadTelemetryConfigFor)

  useEffect(() => {
    if (selectedProject?.slug) {
      loadActionsFor(selectedProject.slug)
      loadTelemetryConfigFor(selectedProject.slug)
    }
  }, [selectedProject?.slug, loadActionsFor, loadTelemetryConfigFor])

  // Keyboard shortcuts
  const handleKeydown = useCallback((e: KeyboardEvent) => {
    const meta = e.ctrlKey || e.metaKey

    if (meta && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      useStore.setState({ paletteOpen: true, paletteQuery: '' })
      return
    }

    if (meta && e.key.toLowerCase() === 'r') {
      e.preventDefault()
      refreshPortfolio(true)
      return
    }

    if (e.key === 'Escape') {
      if (useStore.getState().helpOpen) {
        useStore.setState({ helpOpen: false })
        return
      }
      if (useStore.getState().paletteOpen) {
        useStore.setState({ paletteOpen: false })
        return
      }
      if (useStore.getState().settings.viewMode === 'project') {
        useStore.getState().returnToOverview()
        return
      }
    }

    if (e.key === '/' && !isEditable(e.target)) {
      e.preventDefault()
      const input = document.querySelector<HTMLInputElement>('.toolbar__search input')
      input?.focus()
      input?.select()
    }
  }, [refreshPortfolio])

  useEffect(() => {
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [handleKeydown])

  return (
    <main className="app-shell">
      <header className="toolbar">
        <div className="toolbar__search">
          <input
            type="search"
            placeholder="Search projects, features, branch names, or categories"
            value={settings.searchText}
            onChange={e => updateSettings({ searchText: e.target.value })}
          />
        </div>

        <div className="toolbar__controls">
          <label className="toolbar__field">
            <span>Timeframe</span>
            <select value={settings.timeframe} onChange={e => updateSettings({ timeframe: e.target.value as Timeframe })}>
              {TIMEFRAME_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>

          <label className="toolbar__field">
            <span>Queue filter</span>
            <select value={settings.activeFilter} onChange={e => updateSettings({ activeFilter: e.target.value })}>
              {FILTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>

          <label className="toolbar__field">
            <span>Sort</span>
            <select value={settings.queueSort} onChange={e => updateSettings({ queueSort: e.target.value as QueueSort })}>
              <option value="attention">Attention / opportunity</option>
              <option value="usage">Usage</option>
              <option value="spend">Spend</option>
              <option value="reliability">Reliability</option>
              <option value="recent">Recent change</option>
              <option value="code_health">Code health</option>
              <option value="name">Name</option>
            </select>
          </label>

          <button className="toolbar__button toolbar__button--primary" onClick={() => refreshPortfolio(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>

          <button className="toolbar__button" onClick={() => useStore.setState({ helpOpen: true })}>
            Help
          </button>
        </div>

        <div className="toolbar__status">
          <strong>{formatTimestamp(shellState?.lastScanAt ?? snapshot?.generatedAt ?? null)}</strong>
          <span>{saving ? 'Saving workspace state...' : statusMessage}</span>
        </div>
      </header>

      {errorMessage && (
        <section className="feedback feedback--error">
          <strong>Something needs attention.</strong>
          <span>{errorMessage}</span>
        </section>
      )}

      {settings.viewMode === 'overview' ? (
        <OverviewPage />
      ) : selectedProject ? (
        <ProjectWorkspace />
      ) : null}

      {paletteOpen && <CommandPalette />}
      {helpOpen && <HelpDrawer sections={HELP_SECTIONS} />}
    </main>
  )
}

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}
