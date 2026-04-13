import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { PROJECTS_DIR, loadOverrides, loadCache, saveCache } from './config'
import { getLogger, logError } from './logger'
import type { ProjectRecord, GitInfo, ProjectStats, DashboardSnapshot } from '@shared/types'

const CACHE_VERSION = 1

const ACRONYMS = new Set(['ml', 'ai', 'ui', 'api', 'cli', 'css', 'db', 'vst', 'ux'])

const TECH_SIGNATURES: Record<string, string | null> = {
  'package.json': null,
  'requirements.txt': 'Python',
  'setup.py': 'Python',
  'pyproject.toml': 'Python',
  'Cargo.toml': 'Rust',
  'go.mod': 'Go',
  'Gemfile': 'Ruby',
  'pom.xml': 'Java',
  'build.gradle': 'Java',
  'composer.json': 'PHP',
  'Makefile': 'Make',
  'Dockerfile': 'Docker',
  'docker-compose.yml': 'Docker',
  'docker-compose.yaml': 'Docker',
  '.flaskenv': 'Flask',
  'tray.py': 'pystray',
  'manage.py': 'Django'
}

const PACKAGE_JSON_DEPS: Record<string, string> = {
  react: 'React',
  'react-native': 'React Native',
  next: 'Next.js',
  vue: 'Vue',
  svelte: 'Svelte',
  express: 'Express',
  fastify: 'Fastify',
  expo: 'Expo',
  typescript: 'TypeScript',
  tailwindcss: 'Tailwind CSS',
  vite: 'Vite',
  zustand: 'Zustand',
  prisma: 'Prisma',
  electron: 'Electron'
}

const PYTHON_DEPS: Record<string, string> = {
  fastapi: 'FastAPI',
  flask: 'Flask',
  django: 'Django',
  celery: 'Celery',
  pandas: 'pandas',
  openpyxl: 'openpyxl',
  mlflow: 'MLflow',
  sqlalchemy: 'SQLAlchemy',
  anthropic: 'Claude AI',
  pystray: 'pystray'
}

const SKIP_DIRS = new Set(['.icons', '_archive', 'dev-dashboard', 'dev-dashboard-desktop', 'dev-dashboard-tauri', 'dev-dashboard-electron'])
const SKIP_WALK = new Set(['.git', 'node_modules', 'venv', '__pycache__', '.venv', 'env', '.next', 'dist', 'build', 'target', 'out'])

function formatName(slug: string): string {
  return slug
    .replace(/-/g, ' ')
    .split(' ')
    .map(w => (ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

function git(repoPath: string, ...args: string[]): string {
  try {
    return execFileSync('git', ['-C', repoPath, ...args], {
      encoding: 'utf-8',
      timeout: 5000,
      windowsHide: true
    }).trim()
  } catch {
    return ''
  }
}

function gitInfo(repoPath: string): GitInfo {
  const branch = git(repoPath, 'rev-parse', '--abbrev-ref', 'HEAD')
  if (!branch) {
    return {
      isGit: false, branch: '', branches: [], commitHash: '', commitMsg: '',
      commitAgo: '', commitDate: '', dirtyFiles: 0, commitCount: 0, originUrl: ''
    }
  }

  const lastLog = git(repoPath, 'log', '-1', '--format=%H|%s|%cr|%cI')
  const parts = lastLog ? lastLog.split('|', 4) : ['', '', '', '']
  const statusRaw = git(repoPath, 'status', '--porcelain')
  const dirtyFiles = statusRaw.split('\n').filter(l => l.trim()).length
  const branchesRaw = git(repoPath, 'branch', '--format=%(refname:short)')
  const branches = branchesRaw.split('\n').map(b => b.trim()).filter(Boolean)
  const commitCountStr = git(repoPath, 'rev-list', '--count', 'HEAD')
  const commitCount = /^\d+$/.test(commitCountStr) ? parseInt(commitCountStr, 10) : 0

  let originUrl = ''
  const remotes = git(repoPath, 'remote', '-v')
  for (const line of remotes.split('\n')) {
    if (line.startsWith('origin') && line.includes('(fetch)')) {
      const remoteParts = line.split(/\s+/)
      if (remoteParts.length >= 2) originUrl = remoteParts[1]
      break
    }
  }

  return {
    isGit: true,
    branch,
    branches,
    commitHash: parts[0]?.slice(0, 8) ?? '',
    commitMsg: parts[1] ?? '',
    commitAgo: parts[2] ?? '',
    commitDate: parts[3] ?? '',
    dirtyFiles,
    commitCount,
    originUrl
  }
}

function dirStats(projectPath: string): ProjectStats {
  if (!existsSync(projectPath)) return { exists: false, totalFiles: 0, topExtensions: [], hasSqlite: false }

  const extensions: Record<string, number> = {}
  let totalFiles = 0
  let hasSqlite = false

  function walk(dir: string): void {
    let entries: string[]
    try {
      entries = readdirSync(dir)
    } catch {
      return
    }
    for (const entry of entries) {
      if (SKIP_WALK.has(entry)) continue
      const full = join(dir, entry)
      let stat
      try {
        stat = statSync(full)
      } catch {
        continue
      }
      if (stat.isDirectory()) {
        walk(full)
      } else {
        totalFiles++
        const ext = extname(entry).toLowerCase()
        if (ext) extensions[ext] = (extensions[ext] ?? 0) + 1
        if (ext === '.db') hasSqlite = true
      }
    }
  }

  walk(projectPath)

  const topExtensions = Object.entries(extensions)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8) as [string, number][]

  return { exists: true, totalFiles, topExtensions, hasSqlite }
}

function detectTech(projectPath: string, stats: ProjectStats): string[] {
  const techs = new Set<string>()

  for (const [filename, tech] of Object.entries(TECH_SIGNATURES)) {
    if (existsSync(join(projectPath, filename)) && tech) techs.add(tech)
  }

  const pkgPath = join(projectPath, 'package.json')
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
      const allDeps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies }
      for (const [dep, techName] of Object.entries(PACKAGE_JSON_DEPS)) {
        if (dep in allDeps) techs.add(techName)
      }
      if (!['React', 'Vue', 'Svelte', 'React Native'].some(t => techs.has(t))) {
        techs.add('Node.js')
      }
    } catch {
      techs.add('Node.js')
    }
  }

  const reqPath = join(projectPath, 'requirements.txt')
  if (existsSync(reqPath)) {
    try {
      const content = readFileSync(reqPath, 'utf-8').toLowerCase()
      for (const [dep, techName] of Object.entries(PYTHON_DEPS)) {
        if (content.includes(dep)) techs.add(techName)
      }
    } catch { /* skip */ }
  }

  const pyprojectPath = join(projectPath, 'pyproject.toml')
  if (existsSync(pyprojectPath)) {
    try {
      const content = readFileSync(pyprojectPath, 'utf-8').toLowerCase()
      for (const [dep, techName] of Object.entries(PYTHON_DEPS)) {
        if (content.includes(dep)) techs.add(techName)
      }
    } catch { /* skip */ }
  }

  if (stats.hasSqlite) techs.add('SQLite')

  return [...techs].sort()
}

function detectCategory(techs: string[]): string {
  const s = new Set(techs.map(t => t.toLowerCase()))
  if (s.has('react native') || s.has('expo')) return 'Mobile App'
  if (s.has('docker') || s.has('celery') || s.has('mlflow') || s.has('prisma')) return 'Platform'
  return 'Work Tool'
}

function detectStatus(gi: GitInfo): string {
  if (!gi.isGit) return 'scaffold'
  if (gi.commitDate) {
    try {
      const commitDt = new Date(gi.commitDate)
      const daysSince = (Date.now() - commitDt.getTime()) / (1000 * 60 * 60 * 24)
      if (daysSince > 90) return 'stale'
    } catch { /* skip */ }
  }
  return 'active'
}

type DevCommandResult = { command: string | null; actionId: string | null }

function detectDevCommand(projectPath: string, techs: string[]): DevCommandResult {
  const pkgPath = join(projectPath, 'package.json')
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
      const scripts = pkg.scripts ?? {}
      if ('dev' in scripts) return { command: 'npm run dev', actionId: 'npm_dev' }
      if ('start' in scripts) return { command: 'npm start', actionId: 'npm_start' }
    } catch { /* skip */ }
  }

  const s = new Set(techs.map(t => t.toLowerCase()))
  if (s.has('expo')) return { command: 'npx expo start', actionId: 'expo_start' }
  if (existsSync(join(projectPath, 'tray.py'))) return { command: 'python tray.py', actionId: 'python_tray' }
  if (existsSync(join(projectPath, 'app.py')) && s.has('flask')) return { command: 'python app.py', actionId: 'python_app' }
  if (existsSync(join(projectPath, 'api.py')) && s.has('fastapi')) return { command: 'uvicorn api:app --reload --port 8000', actionId: 'uvicorn_api' }
  if (existsSync(join(projectPath, 'manage.py'))) return { command: 'python manage.py runserver', actionId: 'django_runserver' }
  if (existsSync(join(projectPath, 'Makefile')) && s.has('docker')) return { command: 'make up', actionId: 'make_up' }

  return { command: null, actionId: null }
}

function detectLocalUrl(techs: string[], devCommand: string | null): string | null {
  if (!devCommand) return null
  if (devCommand.includes('expo')) return null
  const tokens = devCommand.split(/\s+/)
  const portIdx = tokens.indexOf('--port')
  if (portIdx >= 0 && portIdx + 1 < tokens.length) return `http://localhost:${tokens[portIdx + 1]}`
  const s = new Set(techs.map(t => t.toLowerCase()))
  if (s.has('vite')) return 'http://localhost:5173'
  if (s.has('next.js')) return 'http://localhost:3000'
  return null
}

function detectDescription(projectPath: string): string {
  const pkgPath = join(projectPath, 'package.json')
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
      if (typeof pkg.description === 'string' && pkg.description.trim()) return pkg.description.trim()
    } catch { /* skip */ }
  }

  for (const name of ['README.md', 'readme.md', 'README.rst', 'README']) {
    const rPath = join(projectPath, name)
    if (!existsSync(rPath)) continue
    try {
      const lines = readFileSync(rPath, 'utf-8').split('\n')
      const content = lines
        .map(l => l.trim().replace(/^#+\s*/, '').trim())
        .filter(l => l && !l.startsWith('!') && !l.startsWith('[') && !l.startsWith('---'))
      if (content.length >= 2) return content[1].slice(0, 220)
      if (content.length >= 1) return content[0].slice(0, 220)
    } catch { /* skip */ }
  }

  return ''
}

function attentionScore(project: ProjectRecord): number {
  let score = 0
  if (project.status === 'stale') score += 30
  if (!project.git.isGit) score += 24
  score += Math.min(project.git.dirtyFiles, 12)
  score += project.warnings.length * 6
  if (!project.devCommand) score += 2
  return score
}

function buildWarnings(project: ProjectRecord): string[] {
  const warnings: string[] = []
  if (!project.git.isGit) warnings.push('Not a git repository')
  else if (project.git.dirtyFiles > 10) warnings.push(`${project.git.dirtyFiles} uncommitted changes`)
  if (!project.tech.length) warnings.push('No tech stack detected')
  if (project.stats.totalFiles === 0) warnings.push('Empty project directory')
  if (project.devCommand && !project.devActionId) warnings.push('Dev command not allowlisted')
  return warnings
}

function buildProject(entryPath: string, slug: string, override: Record<string, unknown>): ProjectRecord {
  const stats = dirStats(entryPath)
  const gi = gitInfo(entryPath)
  const techs = detectTech(entryPath, stats)
  const { command, actionId } = detectDevCommand(entryPath, techs)

  const project: ProjectRecord = {
    name: formatName(slug),
    slug,
    path: entryPath,
    description: detectDescription(entryPath),
    category: detectCategory(techs),
    status: detectStatus(gi),
    tech: techs,
    deploy: null,
    devCommand: command,
    devActionId: actionId,
    localUrl: detectLocalUrl(techs, command),
    notes: '',
    source: 'auto-scan',
    git: gi,
    stats,
    warnings: [],
    attention: 0
  }

  // Apply overrides
  if (Object.keys(override).length > 0) {
    for (const [key, value] of Object.entries(override)) {
      if (key === 'slug' || value === '' || value == null) continue
      if (key === 'tech' && typeof value === 'string') {
        project.tech = [value]
      } else if (key === 'tech' && Array.isArray(value)) {
        project.tech = value.map(String)
      } else if (key in project) {
        (project as Record<string, unknown>)[key] = value
      }
    }
    project.source = 'auto-scan+override'
    // Re-resolve dev action after override
    if (project.devCommand) {
      const COMMAND_TO_ACTION: Record<string, string> = {
        'npm start': 'npm_start',
        'npm run dev': 'npm_dev',
        'npx expo start': 'expo_start',
        'python tray.py': 'python_tray',
        'python app.py': 'python_app',
        'uvicorn api:app --reload --port 8000': 'uvicorn_api',
        'python manage.py runserver': 'django_runserver',
        'make up': 'make_up'
      }
      project.devActionId = COMMAND_TO_ACTION[project.devCommand.trim()] ?? null
    }
  }

  project.warnings = buildWarnings(project)
  project.attention = attentionScore(project)
  return project
}

function sortProjects(projects: ProjectRecord[]): ProjectRecord[] {
  const statusRank: Record<string, number> = { active: 0, stale: 1, scaffold: 2 }
  return projects.sort((a, b) => {
    const ra = statusRank[a.status] ?? 3
    const rb = statusRank[b.status] ?? 3
    if (ra !== rb) return ra - rb
    const da = a.git.commitDate ? new Date(a.git.commitDate).getTime() : 0
    const db = b.git.commitDate ? new Date(b.git.commitDate).getTime() : 0
    if (da !== db) return db - da
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
  })
}

export function scanProjects(): DashboardSnapshot {
  const log = getLogger()
  const start = Date.now()

  if (!existsSync(PROJECTS_DIR)) {
    return { generatedAt: new Date().toISOString(), projects: [] }
  }

  const overrides = loadOverrides()
  const projects: ProjectRecord[] = []

  let entries: string[]
  try {
    entries = readdirSync(PROJECTS_DIR)
  } catch (err) {
    logError('failed to read projects directory', err)
    return { generatedAt: new Date().toISOString(), projects: [] }
  }

  entries.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))

  for (const entry of entries) {
    if (entry.startsWith('.') || SKIP_DIRS.has(entry)) continue
    const fullPath = join(PROJECTS_DIR, entry)
    try {
      if (!statSync(fullPath).isDirectory()) continue
    } catch {
      continue
    }
    // Skip underscore-prefixed dirs without .git
    if (entry.startsWith('_') && !existsSync(join(fullPath, '.git'))) continue

    try {
      projects.push(buildProject(fullPath, entry, overrides[entry] ?? {}))
    } catch (err) {
      logError(`failed to scan project: ${entry}`, err)
    }
  }

  sortProjects(projects)
  const generatedAt = new Date().toISOString()

  // Save cache
  saveCache({ version: CACHE_VERSION, generatedAt, projects })

  log.info({ elapsed: Date.now() - start, count: projects.length }, 'scan complete')
  return { generatedAt, projects }
}

export function loadSnapshot(): DashboardSnapshot | null {
  const raw = loadCache()
  if (raw.version !== CACHE_VERSION) return null
  const projects = (raw.projects as ProjectRecord[]) ?? []
  return { generatedAt: (raw.generatedAt as string) ?? '', projects }
}

export function loadOrScanProjects(force: boolean): DashboardSnapshot {
  if (!force) {
    const cached = loadSnapshot()
    if (cached && cached.projects.length > 0) return cached
  }
  return scanProjects()
}
