import { create } from 'zustand'
import type {
  ActionDescriptor,
  AppSettings,
  FeatureAggregate,
  PortfolioSnapshot,
  ProjectAggregate,
  ProjectGroup,
  ProjectRecord,
  ProjectTelemetryConfig,
  ShellState,
  Timeframe,
  OverviewFacet,
  QueueSort,
  ProjectTab,
  ViewMode,
  ActionId,
  TelemetryFieldMap
} from '@shared/types'
import {
  buildQueueEntries,
  filterEntries,
  sortEntries,
  type QueueEntry
} from '@/lib/workbench'

interface DashboardState {
  // Data
  snapshot: PortfolioSnapshot | null
  shellState: ShellState | null
  actions: ActionDescriptor[]
  telemetryConfig: ProjectTelemetryConfig | null

  // UI state
  settings: AppSettings
  loading: boolean
  refreshing: boolean
  actionsLoading: boolean
  telemetryLoading: boolean
  telemetrySaving: boolean
  importingProvider: boolean
  saving: boolean
  errorMessage: string
  statusMessage: string
  actionBusyKey: string
  activeQueueSlug: string
  paletteOpen: boolean
  paletteQuery: string
  helpOpen: boolean
  providerChoice: string

  // Derived
  allProjects: ProjectRecord[]
  projectAnalytics: ProjectAggregate[]
  featureAnalytics: FeatureAggregate[]
  queueEntries: QueueEntry[]
  filteredEntries: QueueEntry[]
  sortedEntries: QueueEntry[]
  selectedProject: ProjectRecord | null
  selectedAggregate: ProjectAggregate | null

  // Actions
  bootstrap: () => Promise<void>
  refreshPortfolio: (force?: boolean) => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => void
  openProjectBySlug: (slug: string) => void
  returnToOverview: () => void
  loadActionsFor: (slug: string) => Promise<void>
  loadTelemetryConfigFor: (slug: string) => Promise<void>
  triggerAction: (projectSlug: string, actionId: ActionId) => Promise<void>
  saveTelemetrySetup: () => Promise<void>
  updateTelemetryConfig: (mutator: (config: ProjectTelemetryConfig) => void) => void
  importProviderFile: (file: File) => Promise<void>
  recomputeDerived: () => void

  // Group management
  createGroup: (name: string) => void
  renameGroup: (groupId: string, name: string) => void
  deleteGroup: (groupId: string) => void
  moveToGroup: (slug: string, groupId: string | null) => void
  toggleInactive: (groupId: string, slug: string) => void
  toggleHideInactive: (groupId: string) => void
  toggleGroupCollapsed: (groupId: string, altKey?: boolean) => void
  toggleTracked: (slug: string) => void
  setAllTracked: (slugs: string[]) => void
}

const DEFAULT_SETTINGS: AppSettings = {
  activeFilter: 'all',
  searchText: '',
  selectedSlug: '',
  viewMode: 'overview',
  queueSort: 'attention',
  projectTab: 'pulse',
  timeframe: '30d',
  overviewFacet: 'portfolio',
  groups: [],
  trackedSlugs: [],
  layoutMode: 'flat',
  theme: 'dark'
}

function defaultFieldMap(): TelemetryFieldMap {
  return { timestamp: 'timestamp', feature: 'feature', eventName: 'event', costUsd: 'cost_usd', success: 'success', error: 'error', durationMs: 'duration_ms', userId: 'user_id', quantity: 'quantity' }
}

function computeDerived(snapshot: PortfolioSnapshot | null, settings: AppSettings) {
  const allProjects = snapshot?.projects ?? []
  const projectAnalytics = snapshot?.projectAnalytics ?? []
  const featureAnalytics = snapshot?.featureAnalytics ?? []
  const queueEntries = buildQueueEntries(allProjects, projectAnalytics, featureAnalytics)
  const filteredEntries = filterEntries(queueEntries, settings.activeFilter, settings.searchText, settings.timeframe)
  const sortedEntries = sortEntries(filteredEntries, settings.queueSort, settings.timeframe)
  const selectedProject = allProjects.find(p => p.slug === settings.selectedSlug) ?? sortedEntries[0]?.project ?? allProjects[0] ?? null
  const selectedAggregate = projectAnalytics.find(a => a.projectSlug === selectedProject?.slug) ?? null

  return { allProjects, projectAnalytics, featureAnalytics, queueEntries, filteredEntries, sortedEntries, selectedProject, selectedAggregate }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

export const useStore = create<DashboardState>((set, get) => ({
  snapshot: null,
  shellState: null,
  actions: [],
  telemetryConfig: null,
  settings: { ...DEFAULT_SETTINGS },
  loading: true,
  refreshing: false,
  actionsLoading: false,
  telemetryLoading: false,
  telemetrySaving: false,
  importingProvider: false,
  saving: false,
  errorMessage: '',
  statusMessage: 'Loading portfolio state...',
  actionBusyKey: '',
  activeQueueSlug: '',
  paletteOpen: false,
  paletteQuery: '',
  helpOpen: false,
  providerChoice: 'openai',
  ...computeDerived(null, DEFAULT_SETTINGS),

  bootstrap: async () => {
    try {
      const storedSettings = await window.api.dashboard.getSettings().catch(() => DEFAULT_SETTINGS)
      const settings = { ...DEFAULT_SETTINGS, ...storedSettings }
      // Migrate old group shapes: add missing fields, drop removed ones
      settings.groups = (settings.groups ?? []).map(g => {
        const raw = g as unknown as Record<string, unknown>
        return {
          id: String(raw.id ?? ''),
          name: String(raw.name ?? ''),
          projectSlugs: (Array.isArray(raw.projectSlugs) ? raw.projectSlugs : []) as string[],
          inactiveSlugs: (Array.isArray(raw.inactiveSlugs) ? raw.inactiveSlugs : []) as string[],
          collapsed: Boolean(raw.collapsed),
          hideInactive: Boolean(raw.hideInactive)
        }
      })
      const snapshot = await window.api.dashboard.getPortfolioSnapshot(false)
      const shellState = await window.api.dashboard.getShellState()
      const fallback = snapshot.projects[0]
      if (!settings.selectedSlug && fallback) settings.selectedSlug = fallback.slug

      set({
        settings,
        snapshot,
        shellState,
        loading: false,
        statusMessage: `Portfolio snapshot ready. ${snapshot.projects.length} projects ranked.`,
        errorMessage: '',
        activeQueueSlug: settings.selectedSlug || fallback?.slug || '',
        ...computeDerived(snapshot, settings)
      })
    } catch (err) {
      set({ loading: false, errorMessage: String(err), statusMessage: 'Could not load portfolio.' })
    }
  },

  refreshPortfolio: async (force = true) => {
    set({ refreshing: true, statusMessage: force ? 'Refreshing project intelligence...' : 'Reloading portfolio...' })
    try {
      const snapshot = await window.api.dashboard.getPortfolioSnapshot(force)
      const shellState = await window.api.dashboard.getShellState()
      const { settings } = get()
      set({
        snapshot,
        shellState,
        refreshing: false,
        errorMessage: '',
        statusMessage: `Portfolio refreshed. ${snapshot.projects.length} projects.`,
        ...computeDerived(snapshot, settings)
      })
    } catch (err) {
      set({ refreshing: false, errorMessage: String(err), statusMessage: 'Refresh failed.' })
    }
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch }
    const { snapshot } = get()
    set({ settings, ...computeDerived(snapshot, settings) })

    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(async () => {
      set({ saving: true })
      try { await window.api.dashboard.saveSettings(settings) }
      catch (err) { set({ errorMessage: String(err) }) }
      finally { set({ saving: false }) }
    }, 180)
  },

  openProjectBySlug: (slug) => {
    get().updateSettings({ selectedSlug: slug, viewMode: 'project' })
    set({ activeQueueSlug: slug })
  },

  returnToOverview: () => {
    get().updateSettings({ viewMode: 'overview' })
  },

  loadActionsFor: async (slug) => {
    set({ actionsLoading: true, actions: [] })
    try {
      const actions = await window.api.dashboard.getProjectActions(slug)
      set({ actions, actionsLoading: false })
    } catch (err) {
      set({ actionsLoading: false, errorMessage: String(err) })
    }
  },

  loadTelemetryConfigFor: async (slug) => {
    set({ telemetryLoading: true })
    try {
      const config = await window.api.dashboard.getTelemetryConfig(slug)
      set({ telemetryConfig: { projectSlug: slug, eventSources: [], providerImports: [], notes: '', ...config }, telemetryLoading: false })
    } catch (err) {
      set({ telemetryLoading: false, errorMessage: String(err), telemetryConfig: { projectSlug: slug, eventSources: [], providerImports: [], notes: '' } })
    }
  },

  triggerAction: async (projectSlug, actionId) => {
    const busyKey = `${projectSlug}:${actionId}`
    set({ actionBusyKey: busyKey })
    try {
      const msg = await window.api.dashboard.performAction(projectSlug, actionId)
      set({ statusMessage: msg, errorMessage: '', actionBusyKey: '' })
    } catch (err) {
      set({ errorMessage: String(err), actionBusyKey: '' })
    }
  },

  saveTelemetrySetup: async () => {
    const { telemetryConfig } = get()
    if (!telemetryConfig) return
    set({ telemetrySaving: true })
    try {
      const saved = await window.api.dashboard.saveTelemetryConfig(telemetryConfig)
      set({ telemetryConfig: saved, telemetrySaving: false, statusMessage: 'Telemetry setup saved.', errorMessage: '' })
      await get().refreshPortfolio(true)
    } catch (err) {
      set({ telemetrySaving: false, errorMessage: String(err) })
    }
  },

  updateTelemetryConfig: (mutator) => {
    const { telemetryConfig } = get()
    if (!telemetryConfig) return
    const next = structuredClone(telemetryConfig)
    mutator(next)
    set({ telemetryConfig: next })
  },

  importProviderFile: async (file) => {
    const { selectedProject, providerChoice } = get()
    if (!selectedProject) return
    set({ importingProvider: true })
    try {
      const contents = await file.text()
      await window.api.dashboard.importProviderUsage(selectedProject.slug, providerChoice, file.name, contents)
      set({ statusMessage: `${file.name} imported for ${selectedProject.name}.`, errorMessage: '', importingProvider: false })
      await get().refreshPortfolio(true)
      await get().loadTelemetryConfigFor(selectedProject.slug)
    } catch (err) {
      set({ importingProvider: false, errorMessage: String(err) })
    }
  },

  recomputeDerived: () => {
    const { snapshot, settings } = get()
    set(computeDerived(snapshot, settings))
  },

  createGroup: (name) => {
    const id = `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const groups = [...get().settings.groups, { id, name, projectSlugs: [], inactiveSlugs: [], collapsed: false, hideInactive: false }]
    get().updateSettings({ groups })
  },

  renameGroup: (groupId, name) => {
    const groups = get().settings.groups.map(g => g.id === groupId ? { ...g, name } : g)
    get().updateSettings({ groups })
  },

  deleteGroup: (groupId) => {
    const groups = get().settings.groups.filter(g => g.id !== groupId)
    get().updateSettings({ groups })
  },

  moveToGroup: (slug, groupId) => {
    const groups = get().settings.groups.map(g => {
      const without = g.projectSlugs.filter(s => s !== slug)
      if (g.id === groupId) return { ...g, projectSlugs: [...without, slug], inactiveSlugs: g.inactiveSlugs.filter(s => s !== slug) }
      return { ...g, projectSlugs: without, inactiveSlugs: g.inactiveSlugs.filter(s => s !== slug) }
    })
    get().updateSettings({ groups })
  },

  toggleInactive: (groupId, slug) => {
    const groups = get().settings.groups.map(g => {
      if (g.id !== groupId) return g
      const isInactive = g.inactiveSlugs.includes(slug)
      return { ...g, inactiveSlugs: isInactive ? g.inactiveSlugs.filter(s => s !== slug) : [...g.inactiveSlugs, slug] }
    })
    get().updateSettings({ groups })
  },

  toggleHideInactive: (groupId) => {
    const groups = get().settings.groups.map(g => g.id === groupId ? { ...g, hideInactive: !g.hideInactive } : g)
    get().updateSettings({ groups })
  },

  toggleGroupCollapsed: (groupId, altKey) => {
    if (altKey) {
      const target = get().settings.groups.find(g => g.id === groupId)
      if (!target) return
      const newState = !target.collapsed
      const groups = get().settings.groups.map(g => ({ ...g, collapsed: newState }))
      get().updateSettings({ groups })
    } else {
      const groups = get().settings.groups.map(g => g.id === groupId ? { ...g, collapsed: !g.collapsed } : g)
      get().updateSettings({ groups })
    }
  },

  toggleTracked: (slug) => {
    const tracked = get().settings.trackedSlugs
    const next = tracked.includes(slug) ? tracked.filter(s => s !== slug) : [...tracked, slug]
    get().updateSettings({ trackedSlugs: next })
  },

  setAllTracked: (slugs) => {
    get().updateSettings({ trackedSlugs: slugs })
  }
}))
