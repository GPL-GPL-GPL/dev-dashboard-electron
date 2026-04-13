import { ipcMain, shell } from 'electron'
import type {
  ActionId,
  AppSettings,
  DashboardSnapshot,
  PortfolioSnapshot,
  ShellState,
  ActionDescriptor
} from '@shared/types'
import type { ProjectTelemetryConfig, ProviderImportRecord } from './config'
import {
  loadSettings,
  saveSettings,
  loadTelemetryConfig,
  saveTelemetryConfig,
  importProviderUsage,
  getAppDataDir
} from './config'
import { loadOrScanProjects, loadSnapshot } from './scanner'
import { ActionRegistry } from './actions'
import { buildPortfolioSnapshot } from './portfolio'
import { getLogger, logError } from './logger'

let cachedSnapshot: DashboardSnapshot | null = null
let cachedPortfolio: PortfolioSnapshot | null = null
let registry: ActionRegistry | null = null

function getRegistry(): ActionRegistry {
  if (!registry) registry = new ActionRegistry()
  return registry
}

function ensureSnapshot(force: boolean): DashboardSnapshot {
  if (force || !cachedSnapshot) {
    cachedSnapshot = loadOrScanProjects(force)
  }
  return cachedSnapshot
}

export function registerIpc(): void {
  const log = getLogger()

  // Load cached snapshot on startup
  cachedSnapshot = loadSnapshot()

  ipcMain.handle('scan_projects', (_e, force: boolean): DashboardSnapshot => {
    return ensureSnapshot(force)
  })

  ipcMain.handle('get_portfolio_snapshot', (_e, force: boolean): PortfolioSnapshot => {
    if (!force && cachedPortfolio) return cachedPortfolio
    cachedPortfolio = buildPortfolioSnapshot(force)
    cachedSnapshot = {
      generatedAt: cachedPortfolio.generatedAt,
      projects: cachedPortfolio.projects
    }
    return cachedPortfolio
  })

  ipcMain.handle('get_shell_state', (): ShellState => {
    return getRegistry().shellState(cachedSnapshot?.generatedAt ?? null)
  })

  ipcMain.handle('get_project_actions', (_e, projectSlug: string): ActionDescriptor[] => {
    const snapshot = ensureSnapshot(false)
    const project = snapshot.projects.find(p => p.slug === projectSlug)
    if (!project) throw new Error('project not found')
    return getRegistry().actionsFor(project)
  })

  ipcMain.handle('perform_action', async (_e, projectSlug: string, actionId: ActionId): Promise<string> => {
    const snapshot = ensureSnapshot(false)
    const project = snapshot.projects.find(p => p.slug === projectSlug)
    if (!project) throw new Error('project not found')
    return getRegistry().perform(actionId, project)
  })

  ipcMain.handle('get_settings', (): AppSettings => {
    return loadSettings()
  })

  ipcMain.handle('save_settings_command', (_e, settings: AppSettings): AppSettings => {
    return saveSettings(settings)
  })

  ipcMain.handle('get_project_telemetry_config', (_e, projectSlug: string): ProjectTelemetryConfig => {
    return loadTelemetryConfig(projectSlug)
  })

  ipcMain.handle('save_project_telemetry_config_command', (_e, config: ProjectTelemetryConfig): ProjectTelemetryConfig => {
    saveTelemetryConfig(config)
    return config
  })

  ipcMain.handle('import_provider_usage_command', (
    _e,
    projectSlug: string,
    provider: string,
    fileName: string,
    contents: string
  ): ProviderImportRecord => {
    const record = importProviderUsage(projectSlug, provider, fileName, contents)
    // Invalidate portfolio cache
    cachedPortfolio = null
    return record
  })

  ipcMain.handle('open_app_data_dir', async (): Promise<void> => {
    await shell.openPath(getAppDataDir())
  })

  ipcMain.on('log:error', (_e, msg: string, meta?: Record<string, unknown>) => {
    log.error({ ...(meta ?? {}), source: 'renderer' }, msg)
  })
  ipcMain.on('log:info', (_e, msg: string, meta?: Record<string, unknown>) => {
    log.info({ ...(meta ?? {}), source: 'renderer' }, msg)
  })

  log.info('ipc: handlers registered')
}
