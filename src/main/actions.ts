import { shell } from 'electron'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import type { ActionDescriptor, ActionId, ProjectRecord, CapabilityStatus, ShellState } from '@shared/types'
import { getAppDataDir } from './config'
import { getLogger, logError } from './logger'

const DEV_ACTIONS: Record<string, string[]> = {
  npm_start: ['npm', 'start'],
  npm_dev: ['npm', 'run', 'dev'],
  expo_start: ['npx', 'expo', 'start'],
  python_tray: ['python', 'tray.py'],
  python_app: ['python', 'app.py'],
  uvicorn_api: ['uvicorn', 'api:app', '--reload', '--port', '8000'],
  django_runserver: ['python', 'manage.py', 'runserver'],
  make_up: ['make', 'up']
}

function which(name: string): string | null {
  const ext = process.platform === 'win32' ? ['.cmd', '.exe', ''] : ['']
  const dirs = (process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':')
  for (const dir of dirs) {
    for (const e of ext) {
      const full = join(dir, name + e)
      if (existsSync(full)) return full
    }
  }
  return null
}

function normalizeOriginUrl(url: string): string | null {
  if (!url) return null
  const cleaned = url.trim()
  if (cleaned.startsWith('git@') && cleaned.includes(':')) {
    const [hostPart, repoPart] = cleaned.split(':', 2)
    const host = hostPart.split('@')[1]
    return `https://${host}/${repoPart.replace(/\.git$/, '')}`
  }
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return cleaned.replace(/\.git$/, '')
  }
  return null
}

export class ActionRegistry {
  private editorCmd: string | null
  private terminalCmd: string | null

  constructor() {
    this.editorCmd = which('code') ?? which('code.cmd')
    this.terminalCmd = which('wt') ?? which('powershell') ?? which('pwsh') ?? which('cmd')
  }

  get capabilityStatus(): CapabilityStatus {
    return {
      editorAvailable: Boolean(this.editorCmd),
      terminalAvailable: Boolean(this.terminalCmd)
    }
  }

  shellState(lastScanAt: string | null): ShellState {
    return {
      lastScanAt,
      appDataDir: getAppDataDir(),
      installMode: 'electron',
      capabilityStatus: this.capabilityStatus
    }
  }

  actionsFor(project: ProjectRecord): ActionDescriptor[] {
    const actions: ActionDescriptor[] = [
      {
        actionId: 'open_code',
        label: 'Open Code',
        accent: true,
        enabled: Boolean(this.editorCmd),
        note: this.editorCmd ? '' : 'VS Code was not found on PATH.'
      },
      {
        actionId: 'open_terminal',
        label: 'Open Terminal',
        accent: false,
        enabled: Boolean(this.terminalCmd),
        note: this.terminalCmd ? '' : 'No supported terminal executable was found.'
      },
      {
        actionId: 'open_folder',
        label: 'Open Folder',
        accent: false,
        enabled: true,
        note: ''
      }
    ]

    if (project.devCommand) {
      const enabled = Boolean(project.devActionId && project.devActionId in DEV_ACTIONS)
      actions.push({
        actionId: 'run_dev',
        label: 'Run Dev Command',
        accent: true,
        enabled,
        note: enabled ? '' : 'Dev actions only run from the desktop allowlist.'
      })
    }

    if (project.localUrl) {
      actions.push({ actionId: 'open_local', label: 'Open Local URL', accent: false, enabled: true, note: '' })
    }

    if (project.deploy?.url) {
      actions.push({ actionId: 'open_live', label: 'Open Live URL', accent: false, enabled: true, note: '' })
    }

    const origin = normalizeOriginUrl(project.git.originUrl)
    if (origin) {
      actions.push({ actionId: 'open_origin', label: 'Open Origin', accent: false, enabled: true, note: '' })
    }

    return actions
  }

  async perform(actionId: ActionId, project: ProjectRecord): Promise<string> {
    const log = getLogger()
    log.info({ action: actionId, project: project.slug }, 'performing action')

    switch (actionId) {
      case 'open_code': {
        if (!this.editorCmd) throw new Error('VS Code was not found on PATH.')
        this.spawn(this.editorCmd, [project.path], project.path)
        return `Opened ${project.name} in VS Code.`
      }

      case 'open_terminal': {
        if (!this.terminalCmd) throw new Error('No supported terminal was found.')
        this.openTerminal(project.path)
        return `Opened a terminal for ${project.name}.`
      }

      case 'open_folder': {
        shell.openPath(project.path)
        return `Opened ${project.name} in Explorer.`
      }

      case 'run_dev': {
        if (!project.devActionId) throw new Error('No allowlisted dev action.')
        const args = DEV_ACTIONS[project.devActionId]
        if (!args) throw new Error('No allowlisted dev action.')
        this.spawn(args[0], args.slice(1), project.path)
        return `Started the dev workflow for ${project.name}.`
      }

      case 'open_local': {
        if (project.localUrl) shell.openExternal(project.localUrl)
        return `Opened the local URL for ${project.name}.`
      }

      case 'open_live': {
        if (project.deploy?.url) shell.openExternal(project.deploy.url)
        return `Opened the live URL for ${project.name}.`
      }

      case 'open_origin': {
        const origin = normalizeOriginUrl(project.git.originUrl)
        if (!origin) throw new Error('No browser-safe origin URL.')
        shell.openExternal(origin)
        return `Opened the git origin for ${project.name}.`
      }

      default:
        throw new Error(`Unknown action: ${actionId}`)
    }
  }

  private spawn(cmd: string, args: string[], cwd: string): void {
    try {
      const child = execFile(cmd, args, {
        cwd,
        windowsHide: true,
        detached: true,
        stdio: 'ignore'
      })
      child.unref()
    } catch (err) {
      logError('spawn failed', err, { cmd, args: args.join(' '), cwd })
      throw err
    }
  }

  private openTerminal(cwd: string): void {
    if (!this.terminalCmd) throw new Error('No terminal available.')
    const name = this.terminalCmd.split(/[\\/]/).pop()?.toLowerCase() ?? ''
    if (name.includes('wt')) {
      this.spawn(this.terminalCmd, ['-d', cwd], cwd)
    } else if (name.includes('powershell') || name.includes('pwsh')) {
      this.spawn(this.terminalCmd, ['-NoExit'], cwd)
    } else {
      this.spawn(this.terminalCmd, ['/k'], cwd)
    }
  }
}
