import { contextBridge, ipcRenderer } from 'electron'
import type {
  Api,
  ActionId,
  AppSettings,
  PortfolioSnapshot,
  ShellState,
  ActionDescriptor,
  ProjectTelemetryConfig,
  ProviderImportRecord
} from '@shared/types'

const api: Api = {
  dashboard: {
    getPortfolioSnapshot: (force: boolean): Promise<PortfolioSnapshot> =>
      ipcRenderer.invoke('get_portfolio_snapshot', force),
    getShellState: (): Promise<ShellState> =>
      ipcRenderer.invoke('get_shell_state'),
    getProjectActions: (projectSlug: string): Promise<ActionDescriptor[]> =>
      ipcRenderer.invoke('get_project_actions', projectSlug),
    performAction: (projectSlug: string, actionId: ActionId): Promise<string> =>
      ipcRenderer.invoke('perform_action', projectSlug, actionId),
    getSettings: (): Promise<AppSettings> =>
      ipcRenderer.invoke('get_settings'),
    saveSettings: (settings: AppSettings): Promise<AppSettings> =>
      ipcRenderer.invoke('save_settings_command', settings),
    getTelemetryConfig: (projectSlug: string): Promise<ProjectTelemetryConfig> =>
      ipcRenderer.invoke('get_project_telemetry_config', projectSlug),
    saveTelemetryConfig: (config: ProjectTelemetryConfig): Promise<ProjectTelemetryConfig> =>
      ipcRenderer.invoke('save_project_telemetry_config_command', config),
    importProviderUsage: (projectSlug: string, provider: string, fileName: string, contents: string): Promise<ProviderImportRecord> =>
      ipcRenderer.invoke('import_provider_usage_command', projectSlug, provider, fileName, contents),
    openAppDataDir: (): Promise<void> =>
      ipcRenderer.invoke('open_app_data_dir')
  },
  log: {
    error: (msg: string, meta?: Record<string, unknown>): void => {
      ipcRenderer.send('log:error', msg, meta)
    },
    info: (msg: string, meta?: Record<string, unknown>): void => {
      ipcRenderer.send('log:info', msg, meta)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
