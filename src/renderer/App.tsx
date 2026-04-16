import { useEffect, useCallback } from 'react'
import { useStore } from './state/store'
import CardGrid from './components/CardGrid'
import GroupedView from './components/GroupedView'
import ProjectDetail from './components/ProjectDetail'
import CommandPalette from './components/CommandPalette'
import HelpDrawer from './components/HelpDrawer'
import { HELP_SECTIONS, FILTER_OPTIONS, TIMEFRAME_OPTIONS } from './lib/workbench'
import { TIPS } from './lib/tips'
import type { Timeframe, Theme } from '@shared/types'

const FILTER_TIPS: Record<string, string> = {
  all: TIPS.filterAll,
  attention: TIPS.filterAttention,
  usage: TIPS.filterUsage,
  reliability: TIPS.filterReliability,
  spend: TIPS.filterSpend,
  launchable: TIPS.filterLaunchable,
  not_instrumented: TIPS.filterNotInstrumented,
}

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme ?? 'dark')
  }, [settings.theme])

  const loadActionsFor = useStore(s => s.loadActionsFor)
  const loadTelemetryConfigFor = useStore(s => s.loadTelemetryConfigFor)

  useEffect(() => {
    if (selectedProject?.slug && settings.viewMode === 'project') {
      loadActionsFor(selectedProject.slug)
      loadTelemetryConfigFor(selectedProject.slug)
    }
  }, [selectedProject?.slug, settings.viewMode, loadActionsFor, loadTelemetryConfigFor])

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

  const active = allProjects.filter(p => p.status === 'active').length
  const gitRepos = allProjects.filter(p => p.git.isGit).length
  const totalCommits = allProjects.reduce((s, p) => s + p.git.commitCount, 0)
  const dirty = allProjects.filter(p => p.git.dirtyFiles > 0).length
  const withWarnings = allProjects.filter(p => p.warnings.length > 0).length
  const lastRefresh = shellState?.lastScanAt || snapshot?.generatedAt
    ? new Date(shellState?.lastScanAt || snapshot?.generatedAt || '').toLocaleTimeString()
    : null

  const categories = [...new Set(allProjects.map(p => p.category))].sort()
  const statuses = [...new Set(allProjects.map(p => p.status))].sort()

  return (
    <main className="shell">
      <header className="header">
        <div>
          <h1 data-tip={TIPS.appTitle} data-tip-below="">Dev Dashboard</h1>
          <div className="sub" data-tip={TIPS.appSubtitle} data-tip-below="" data-tip-left="">Auto-scanned from ~/projects/</div>
        </div>
        <div className="header-right">
          <select
            className="timeframe-select"
            data-tip={TIPS.timeframeSelect}
            data-tip-below=""
            data-tip-right=""
            value={settings.timeframe}
            onChange={e => updateSettings({ timeframe: e.target.value as Timeframe })}
          >
            {TIMEFRAME_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            className="theme-select"
            data-tip="Switch visual theme. Dark is pure black, Light is soft gray, and Midnight is a deep navy with warm gold accents and layered depth."
            data-tip-below=""
            data-tip-right=""
            value={settings.theme ?? 'dark'}
            onChange={e => updateSettings({ theme: e.target.value as Theme })}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="midnight">Midnight</option>
          </select>
          <button
            className={`act-btn ${settings.layoutMode === 'grouped' ? 'primary' : ''}`}
            data-tip={settings.layoutMode === 'flat'
              ? 'Switch to GROUPED view. In grouped mode, you can drag project cards into custom groups, designate master projects (the canonical/current version), and mark which projects you want to actively track. Great for organizing old versions, related projects, or client work.'
              : 'Switch back to FLAT view. The flat view shows all projects in a simple card grid without grouping. Filters and search still work. Your groups are preserved and will be here when you switch back.'}
            data-tip-below=""
            onClick={() => updateSettings({ layoutMode: settings.layoutMode === 'flat' ? 'grouped' : 'flat' })}
          >
            {settings.layoutMode === 'flat' ? 'Group view' : 'Flat view'}
          </button>
          <button className="act-btn" data-tip={TIPS.refreshBtn} data-tip-below="" onClick={() => refreshPortfolio(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="act-btn" data-tip={TIPS.helpBtn} data-tip-below="" data-tip-right="" onClick={() => useStore.setState({ helpOpen: true })}>
            Help
          </button>
          {lastRefresh && <div className="sub" data-tip={TIPS.lastRefresh} data-tip-below="" data-tip-right="">Refreshed {lastRefresh}</div>}
        </div>
      </header>

      {allProjects.length > 0 && (
        <div className="stats-bar">
          <div className="stat-chip" data-tip={TIPS.statProjects}><span className="num">{allProjects.length}</span> projects</div>
          <div className="stat-chip" data-tip={TIPS.statActive}><span className="num">{active}</span> active</div>
          <div className="stat-chip" data-tip={TIPS.statGitRepos}><span className="num">{gitRepos}</span> git repos</div>
          <div className="stat-chip" data-tip={TIPS.statTotalCommits}><span className="num">{totalCommits}</span> total commits</div>
          {dirty > 0 && <div className="stat-chip" data-tip={TIPS.statDirty}><span className="num num--amber">{dirty}</span> dirty</div>}
          {withWarnings > 0 && <div className="stat-chip" data-tip={TIPS.statWarnings}><span className="num num--amber">{withWarnings}</span> warnings</div>}
          {snapshot && snapshot.overview.totalEvents > 0 && (
            <div className="stat-chip" data-tip={TIPS.statEventsTracked}><span className="num num--accent">{snapshot.overview.totalEvents.toLocaleString()}</span> events tracked</div>
          )}
        </div>
      )}

      <div className="filter-bar">
        <input
          type="search"
          className="search-input"
          data-tip={TIPS.searchInput}
          data-tip-below=""
          placeholder="Search projects... (press / to focus)"
          value={settings.searchText}
          onChange={e => updateSettings({ searchText: e.target.value })}
        />
        <div className="filter-row">
          {FILTER_OPTIONS.map(o => (
            <button
              key={o.value}
              className={`filter-btn ${settings.activeFilter === o.value ? 'active' : ''}`}
              data-tip={FILTER_TIPS[o.value] || o.label}
              onClick={() => updateSettings({ activeFilter: o.value })}
            >
              {o.label}
            </button>
          ))}
          {categories.map(cat => (
            <button
              key={cat}
              className={`filter-btn ${settings.activeFilter === cat ? 'active' : ''}`}
              data-tip={TIPS.filterCategory(cat)}
              onClick={() => updateSettings({ activeFilter: settings.activeFilter === cat ? 'all' : cat })}
            >
              {cat}
            </button>
          ))}
          {statuses.map(s => (
            <button
              key={s}
              className={`filter-btn ${settings.activeFilter === `status:${s}` ? 'active' : ''}`}
              data-tip={TIPS.filterStatus(s)}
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

      {settings.viewMode === 'project' && selectedProject ? (
        <ProjectDetail />
      ) : loading && !snapshot ? (
        <div className="grid">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="card-skeleton" />)}
        </div>
      ) : sortedEntries.length === 0 ? (
        <div className="empty-msg">
          No matching projects.
          <button className="act-btn" data-tip="Clears the current search text and filter, returning you to the full unfiltered project grid." onClick={() => updateSettings({ activeFilter: 'all', searchText: '' })}>Reset filters</button>
        </div>
      ) : settings.layoutMode === 'grouped' ? (
        <GroupedView entries={sortedEntries} />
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
