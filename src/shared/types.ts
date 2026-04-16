// Types shared between main, preload, and renderer.
// Nothing here should import from `electron`.

export type ActionId =
  | 'open_code'
  | 'open_terminal'
  | 'open_folder'
  | 'run_dev'
  | 'open_local'
  | 'open_live'
  | 'open_origin'

export type ViewMode = 'overview' | 'project'
export type QueueSort = 'attention' | 'usage' | 'spend' | 'reliability' | 'recent' | 'code_health' | 'name'
export type ProjectTab = 'pulse' | 'features' | 'reliability' | 'codeHealth' | 'details'
export type Timeframe = '7d' | '30d' | '90d' | 'all'
export type OverviewFacet = 'portfolio' | 'usage' | 'reliability' | 'spend' | 'health'

export interface DeployInfo {
  platform: string
  url: string
}

export interface GitInfo {
  isGit: boolean
  branch: string
  branches: string[]
  commitHash: string
  commitMsg: string
  commitAgo: string
  commitDate: string
  dirtyFiles: number
  commitCount: number
  originUrl: string
}

export interface ProjectStats {
  exists: boolean
  totalFiles: number
  topExtensions: [string, number][]
  hasSqlite: boolean
}

export interface ProjectRecord {
  name: string
  slug: string
  path: string
  description: string
  category: string
  status: string
  tech: string[]
  deploy: DeployInfo | null
  devCommand: string | null
  devActionId: string | null
  localUrl: string | null
  notes: string
  source: string
  git: GitInfo
  stats: ProjectStats
  warnings: string[]
  attention: number
}

export interface ActionDescriptor {
  actionId: ActionId
  label: string
  accent: boolean
  enabled: boolean
  note: string
}

export interface DashboardSnapshot {
  generatedAt: string
  projects: ProjectRecord[]
}

export interface CapabilityStatus {
  editorAvailable: boolean
  terminalAvailable: boolean
}

export interface ShellState {
  lastScanAt: string | null
  appDataDir: string
  installMode: string
  capabilityStatus: CapabilityStatus
}

export interface ProjectGroup {
  id: string
  name: string
  projectSlugs: string[]
  inactiveSlugs: string[]
  collapsed: boolean
  hideInactive: boolean
}

export type Theme = 'dark' | 'light' | 'midnight'

export interface AppSettings {
  activeFilter: string
  searchText: string
  selectedSlug: string
  viewMode: ViewMode
  queueSort: QueueSort
  projectTab: ProjectTab
  timeframe: Timeframe
  overviewFacet: OverviewFacet
  groups: ProjectGroup[]
  trackedSlugs: string[]
  layoutMode: 'flat' | 'grouped'
  theme: Theme
}

export interface TelemetryFieldMap {
  timestamp: string
  feature: string
  eventName: string
  costUsd: string
  success: string
  error: string
  durationMs: string
  userId: string
  quantity: string
}

export interface TelemetrySourceConfig {
  id: string
  label: string
  adapter: string
  path: string
  enabled: boolean
  description: string
  fieldMap: TelemetryFieldMap
}

export interface ProviderImportRecord {
  id: string
  provider: string
  label: string
  fileName: string
  storedPath: string
  importedAt: string
  format: string
  totalRows: number
}

export interface ProjectTelemetryConfig {
  projectSlug: string
  eventSources: TelemetrySourceConfig[]
  providerImports: ProviderImportRecord[]
  notes: string
}

export interface MetricWindow {
  key: Timeframe
  totalEvents: number
  totalCostUsd: number
  errorCount: number
  uniqueFeatures: number
  activeDays: number
}

export interface NamedCount {
  name: string
  count: number
}

export interface FeatureAggregate {
  projectSlug: string
  featureName: string
  dominantEvent: string
  totalEvents: number
  recentEvents: number
  totalCostUsd: number
  errorCount: number
  lastSeenAt: string
  peakHour: number | null
  peakDayPart: string
  windows: MetricWindow[]
  topEvents: NamedCount[]
}

export interface ProjectAggregate {
  projectSlug: string
  telemetryState: 'active' | 'configured' | 'not_instrumented' | string
  totalEvents: number
  recentEvents: number
  totalCostUsd: number
  errorCount: number
  lastSeenAt: string
  topFeature: string
  topEvent: string
  featureCount: number
  peakHour: number | null
  peakDayPart: string
  windows: MetricWindow[]
  hourlyActivity: number[]
  usageScore: number
  spendScore: number
  reliabilityScore: number
  codeHealthScore: number
  compositeScore: number
}

export interface PortfolioOverview {
  trackedProjects: number
  configuredProjects: number
  totalEvents: number
  totalCostUsd: number
  errorCount: number
  topFeature: string
  topProject: string
  peakHour: number | null
  windows: MetricWindow[]
}

export interface PortfolioSnapshot {
  generatedAt: string
  projects: ProjectRecord[]
  projectAnalytics: ProjectAggregate[]
  featureAnalytics: FeatureAggregate[]
  overview: PortfolioOverview
}

export interface Api {
  dashboard: {
    getPortfolioSnapshot: (force: boolean) => Promise<PortfolioSnapshot>
    getShellState: () => Promise<ShellState>
    getProjectActions: (projectSlug: string) => Promise<ActionDescriptor[]>
    performAction: (projectSlug: string, actionId: ActionId) => Promise<string>
    getSettings: () => Promise<AppSettings>
    saveSettings: (settings: AppSettings) => Promise<AppSettings>
    getTelemetryConfig: (projectSlug: string) => Promise<ProjectTelemetryConfig>
    saveTelemetryConfig: (config: ProjectTelemetryConfig) => Promise<ProjectTelemetryConfig>
    importProviderUsage: (projectSlug: string, provider: string, fileName: string, contents: string) => Promise<ProviderImportRecord>
    openAppDataDir: () => Promise<void>
  }
  log: {
    error: (msg: string, meta?: Record<string, unknown>) => void
    info: (msg: string, meta?: Record<string, unknown>) => void
  }
}

declare global {
  interface Window {
    api: Api
  }
}
