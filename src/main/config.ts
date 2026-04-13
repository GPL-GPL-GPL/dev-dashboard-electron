import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import type { AppSettings } from '@shared/types'

const HOME = homedir()
export const PROJECTS_DIR = join(HOME, 'projects')

export function getAppDataDir(): string {
  const dir = join(app.getPath('userData'))
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function readJson<T>(path: string, fallback: T): T {
  if (!existsSync(path)) return fallback
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as T
  } catch {
    return fallback
  }
}

function writeJson(path: string, data: unknown): void {
  const dir = getAppDataDir()
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(path, JSON.stringify(data, null, 2), 'utf-8')
}

// --- Settings ---

const DEFAULT_SETTINGS: AppSettings = {
  activeFilter: 'all',
  searchText: '',
  selectedSlug: '',
  viewMode: 'overview',
  queueSort: 'attention',
  projectTab: 'pulse',
  timeframe: '30d',
  overviewFacet: 'portfolio'
}

function settingsPath(): string {
  return join(getAppDataDir(), 'settings.json')
}

export function loadSettings(): AppSettings {
  const stored = readJson<Partial<AppSettings>>(settingsPath(), {})
  return { ...DEFAULT_SETTINGS, ...stored }
}

export function saveSettings(settings: AppSettings): AppSettings {
  const merged = { ...DEFAULT_SETTINGS, ...settings }
  writeJson(settingsPath(), merged)
  return merged
}

// --- Overrides ---

export interface ProjectOverride {
  slug: string
  [key: string]: unknown
}

export function loadOverrides(): Record<string, ProjectOverride> {
  // Check app data dir first, then legacy location
  const appDataPath = join(getAppDataDir(), 'overrides.json')
  const legacyPath = join(PROJECTS_DIR, 'dev-dashboard', 'overrides.json')

  let raw: unknown
  if (existsSync(appDataPath)) {
    raw = readJson<unknown>(appDataPath, [])
  } else if (existsSync(legacyPath)) {
    raw = readJson<unknown>(legacyPath, [])
  } else {
    return {}
  }

  if (Array.isArray(raw)) {
    const result: Record<string, ProjectOverride> = {}
    for (const item of raw) {
      if (item && typeof item === 'object' && 'slug' in item && typeof item.slug === 'string') {
        result[item.slug] = item as ProjectOverride
      }
    }
    return result
  }

  if (raw && typeof raw === 'object') {
    const result: Record<string, ProjectOverride> = {}
    for (const [key, value] of Object.entries(raw)) {
      if (value && typeof value === 'object') {
        result[key] = value as ProjectOverride
      }
    }
    return result
  }

  return {}
}

// --- Cache ---

export function loadCache(): Record<string, unknown> {
  const raw = readJson<unknown>(join(getAppDataDir(), 'projects-cache.json'), {})
  return (raw && typeof raw === 'object' && !Array.isArray(raw))
    ? raw as Record<string, unknown>
    : {}
}

export function saveCache(data: Record<string, unknown>): void {
  writeJson(join(getAppDataDir(), 'projects-cache.json'), data)
}

// --- Telemetry Config ---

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

function telemetryDir(): string {
  const dir = join(getAppDataDir(), 'telemetry')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function telemetryConfigPath(slug: string): string {
  return join(telemetryDir(), `${slug}.json`)
}

export function loadTelemetryConfig(slug: string): ProjectTelemetryConfig {
  const fallback: ProjectTelemetryConfig = {
    projectSlug: slug,
    eventSources: [],
    providerImports: [],
    notes: ''
  }
  return readJson(telemetryConfigPath(slug), fallback)
}

export function saveTelemetryConfig(config: ProjectTelemetryConfig): void {
  writeJson(telemetryConfigPath(config.projectSlug), config)
}

// --- Provider Import ---

function providerImportsDir(slug: string): string {
  const dir = join(telemetryDir(), 'imports', slug)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export function importProviderUsage(
  projectSlug: string,
  provider: string,
  fileName: string,
  contents: string
): ProviderImportRecord {
  const id = `${projectSlug}-${provider}-${Date.now()}`
  const storedPath = join(providerImportsDir(projectSlug), `${id}.jsonl`)
  writeFileSync(storedPath, contents, 'utf-8')

  const totalRows = contents.split('\n').filter(line => line.trim()).length

  const record: ProviderImportRecord = {
    id,
    provider,
    label: `${provider} import`,
    fileName,
    storedPath,
    importedAt: new Date().toISOString(),
    format: 'jsonl',
    totalRows
  }

  // Add to project telemetry config
  const config = loadTelemetryConfig(projectSlug)
  config.providerImports.push(record)
  saveTelemetryConfig(config)

  return record
}
