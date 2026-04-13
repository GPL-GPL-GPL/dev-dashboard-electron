import { useEffect, useCallback } from 'react'
import { useStore } from './state/store'
import CardGrid from './components/CardGrid'
import ProjectDetail from './components/ProjectDetail'
import CommandPalette from './components/CommandPalette'
import HelpDrawer from './components/HelpDrawer'
import { HELP_SECTIONS, FILTER_OPTIONS, TIMEFRAME_OPTIONS } from './lib/workbench'
import type { Timeframe } from '@shared/types'

export default function App() {
  const {
    settings, snapshot, shellState, refreshing, loading,
    errorMessage, sortedEntries, allProjects,
    bootstrap, refreshPortfolio, updateSettings
  } = useStore()

  const paletteOpen = useStore(s => s.paletteOpen)
  const helpOpen = useStore(s => s.helpOpen)
  const selectedProject = useStore(s => s.selectedProject)

  useEffect(() => { bootstrap() }, [bootstrap])

  // Load actions + telemetry when a project is selected
  const loadActionsFor = useStore(s => s.loadActionsFor)
  const loadTelemetryConfigFor = useStore(s => s.loadTelemetryConfigFor)

  useEffect(() => {
    if (selectedProject?.slug && settings.viewMode === 'project') {
      loadActionsFor(selectedProject.slug)
      loadTelemetryConfigFor(selectedProject.slug)
    }
  }, [selectedProject?.slug, settings.viewMode, loadActionsFor, loadTelemetryConfigFor])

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
      if (useStore.getState().helpOpen) { useStore.setState({ helpOpen: false }); return }
      if (useStore.getState().paletteOpen) { useStore.setState({ paletteOpen: false }); return }
      if (useStore.getState().settings.viewMode === 'project') { useStore.getState().returnToOverview(); return }
    }

    if (e.key === '/' && !isEditable(e.target)) {
      e.preventDefault()
      const input = document.querySelector<HTMLInputElement>('.search-input')
      input?.focus()
      input?.select()
    }
  }, [refreshPortfolio])

  useEffect(() => {
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [handleKeydown])

  // Stats
  const active = allProjects.filter(p => p.status === 'active').length
  const gitRepos = allProjects.filter(p => p.git.isGit).length
  const totalCommits = allProjects.reduce((s, p) => s + p.git.commitCount, 0)
  const dirty = allProjects.filter(p => p.git.dirtyFiles > 0).length
  const withWarnings = allProjects.filter(p => p.warnings.length > 0).length
  const lastRefresh = shellState?.lastScanAt || snapshot?.generatedAt
    ? new Date(shellState?.lastScanAt || snapshot?.generatedAt || '').toLocaleTimeString()
    : null

  // Categories for filter tabs
  const categories = [...new Set(allProjects.map(p => p.category))].sort()
  const statuses = [...new Set(allProjects.map(p => p.status))].sort()

  return (
    <main className="shell">
      {/* Header */}
      <header className="header">
        <div>
          <h1>Dev Dashboard</h1>
          <div className="sub">Auto-scanned from ~/projects/</div>
        </div>
        <div className="header-right">
          <select
            className="timeframe-select"
            value={settings.timeframe}
            onChange={e => updateSettings({ timeframe: e.target.value as Timeframe })}
          >
            {TIMEFRAME_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button className="act-btn" onClick={() => refreshPortfolio(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="act-btn" onClick={() => useStore.setState({ helpOpen: true })}>
            Help
          </button>
          {lastRefresh && <div className="sub">Refreshed {lastRefresh}</div>}
        </div>
      </header>

      {/* Stats bar */}
      {allProjects.length > 0 && (
        <div className="stats-bar">
          <div className="stat-chip"><span className="num">{allProjects.length}</span> projects</div>
          <div className="stat-chip"><span className="num">{active}</span> active</div>
          <div className="stat-chip"><span className="num">{gitRepos}</span> git repos</div>
          <div className="stat-chip"><span className="num">{totalCommits}</span> total commits</div>
          {dirty > 0 && <div className="stat-chip"><span className="num num--amber">{dirty}</span> dirty</div>}
          {withWarnings > 0 && <div className="stat-chip"><span className="num num--amber">{withWarnings}</span> warnings</div>}
          {snapshot && snapshot.overview.totalEvents > 0 && (
            <div className="stat-chip"><span className="num num--accent">{snapshot.overview.totalEvents.toLocaleString()}</span> events tracked</div>
          )}
        </div>
      )}

      {/* Search + filter tabs */}
      <div className="filter-bar">
        <input
          type="search"
          className="search-input"
          placeholder="Search projects..."
          value={settings.searchText}
          onChange={e => updateSettings({ searchText: e.target.value })}
        />
        <div className="filter-row">
          {FILTER_OPTIONS.map(o => (
            <button
              key={o.value}
              className={`filter-btn ${settings.activeFilter === o.value ? 'active' : ''}`}
              onClick={() => updateSettings({ activeFilter: o.value })}
            >
              {o.label}
            </button>
          ))}
          {categories.map(cat => (
            <button
              key={cat}
              className={`filter-btn ${settings.activeFilter === cat ? 'active' : ''}`}
              onClick={() => updateSettings({ activeFilter: settings.activeFilter === cat ? 'all' : cat })}
            >
              {cat}
            </button>
          ))}
          {statuses.map(s => (
            <button
              key={s}
              className={`filter-btn ${settings.activeFilter === `status:${s}` ? 'active' : ''}`}
              onClick={() => updateSettings({ activeFilter: settings.activeFilter === `status:${s}` ? 'all' : `status:${s}` })}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <div className="feedback feedback--error">
          <strong>Something needs attention.</strong>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main content */}
      {settings.viewMode === 'project' && selectedProject ? (
        <ProjectDetail />
      ) : loading && !snapshot ? (
        <div className="grid">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="card-skeleton" />)}
        </div>
      ) : sortedEntries.length === 0 ? (
        <div className="empty-msg">
          No matching projects.
          <button className="act-btn" onClick={() => updateSettings({ activeFilter: 'all', searchText: '' })}>Reset filters</button>
        </div>
      ) : (
        <CardGrid entries={sortedEntries} />
      )}

      {paletteOpen && <CommandPalette />}
      {helpOpen && <HelpDrawer sections={HELP_SECTIONS} />}
    </main>
  )
}

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}
