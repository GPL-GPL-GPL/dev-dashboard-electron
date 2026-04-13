import type {
  ActionId,
  CapabilityStatus,
  FeatureAggregate,
  MetricWindow,
  OverviewFacet,
  PortfolioSnapshot,
  ProjectAggregate,
  ProjectRecord,
  QueueSort,
  Timeframe
} from '@shared/types'
import { formatCompactCount, formatCount, formatCurrency, formatDate } from './format'

export interface QueueQuickAction {
  actionId: ActionId
  label: string
  primary?: boolean
  disabled?: boolean
}

export interface QueueEntry {
  project: ProjectRecord
  aggregate: ProjectAggregate | null
  topFeature: FeatureAggregate | null
}

export interface Choice<T extends string> {
  value: T
  label: string
  note?: string
}

export interface HelpSection {
  title: string
  body: string
}

export const FILTER_OPTIONS: Choice<string>[] = [
  { value: 'all', label: 'All projects' },
  { value: 'attention', label: 'Needs attention' },
  { value: 'usage', label: 'Usage heavy' },
  { value: 'reliability', label: 'Reliability' },
  { value: 'spend', label: 'Spend' },
  { value: 'launchable', label: 'Launch ready' },
  { value: 'not_instrumented', label: 'Not instrumented' }
]

export const TIMEFRAME_OPTIONS: Choice<Timeframe>[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'all', label: 'All time' }
]

export const FACET_OPTIONS: Choice<OverviewFacet>[] = [
  { value: 'portfolio', label: 'Portfolio' },
  { value: 'usage', label: 'Usage' },
  { value: 'reliability', label: 'Reliability' },
  { value: 'spend', label: 'Spend' },
  { value: 'health', label: 'Code health' }
]

export const PROJECT_TABS = [
  { value: 'pulse' as const, label: 'Pulse' },
  { value: 'features' as const, label: 'Features' },
  { value: 'reliability' as const, label: 'Reliability' },
  { value: 'codeHealth' as const, label: 'Code Health' },
  { value: 'details' as const, label: 'Details' }
]

export const HELP_SECTIONS: HelpSection[] = [
  { title: 'Why this dashboard exists', body: 'This workbench helps you feel the business pulse of each project, not just the code state. Usage, cost, reliability, and timing tell you where a repo is alive, risky, or worth doubling down on.' },
  { title: 'How ranking works', body: 'Attention / opportunity blends recent usage, spend significance, reliability risk, recent repo change, and code-health signals. Uninstrumented projects stay visible, but telemetry-backed projects rise when real user behavior or spend is changing.' },
  { title: 'What telemetry means here', body: 'Telemetry comes from local event logs and imported provider usage files. Nothing runs as a background collector. You point the app at logs you already own, then refresh when you want a new portfolio snapshot.' },
  { title: 'How to instrument quickly', body: 'Start with a generic JSONL file. Each line should capture timestamp, feature, event name, quantity, and optional cost or error data. That is enough for usage, time-of-day, reliability, and spend rollups.' }
]

export const SOURCE_ADAPTER_OPTIONS: Choice<string>[] = [
  { value: 'generic_jsonl', label: 'Generic JSONL', note: 'One structured JSON object per line.' },
  { value: 'api_usage_v1', label: 'API usage log', note: 'Good for request, model, and cost events.' }
]

export const PROVIDER_OPTIONS: Choice<string>[] = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google' },
  { value: 'other', label: 'Other' }
]

// --- Metric helpers ---

function findWindow(windows: MetricWindow[], timeframe: Timeframe): MetricWindow | undefined {
  return windows.find(w => w.key === timeframe)
}

function emptyWindow(timeframe: Timeframe): MetricWindow {
  return { key: timeframe, totalEvents: 0, totalCostUsd: 0, errorCount: 0, uniqueFeatures: 0, activeDays: 0 }
}

export function metricForTimeframe(windows: MetricWindow[], timeframe: Timeframe): MetricWindow {
  return findWindow(windows, timeframe) ?? emptyWindow(timeframe)
}

export function reliabilityRate(aggregate: ProjectAggregate | null, timeframe: Timeframe): number {
  const w = metricForTimeframe(aggregate?.windows ?? [], timeframe)
  return w.totalEvents > 0 ? (w.errorCount / w.totalEvents) * 100 : 0
}

export function telemetryLabel(aggregate: ProjectAggregate | null): string {
  switch (aggregate?.telemetryState) {
    case 'active': return 'Telemetry active'
    case 'configured': return 'Configured, waiting for data'
    default: return 'Not instrumented'
  }
}

export function peakUsageLabel(aggregate: ProjectAggregate | null): string {
  if (!aggregate || aggregate.peakHour == null) return 'No timing data'
  const suffix = aggregate.peakHour >= 12 ? 'PM' : 'AM'
  const h = aggregate.peakHour % 12 || 12
  return `${h}:00 ${suffix} (${aggregate.peakDayPart})`
}

export function commitSummary(project: ProjectRecord): string {
  return project.git.commitAgo || formatDate(project.git.commitDate) || 'No commit history'
}

function isLaunchReady(project: ProjectRecord): boolean {
  return Boolean(project.devActionId || project.localUrl || project.deploy || project.git.originUrl)
}

// --- Queue building ---

export function buildQueueEntries(
  projects: ProjectRecord[],
  analytics: ProjectAggregate[],
  features: FeatureAggregate[]
): QueueEntry[] {
  const bySlug = new Map(analytics.map(a => [a.projectSlug, a]))
  const topFeatureBySlug = new Map<string, FeatureAggregate>()
  for (const f of features) {
    if (!topFeatureBySlug.has(f.projectSlug)) topFeatureBySlug.set(f.projectSlug, f)
  }
  return projects.map(p => ({ project: p, aggregate: bySlug.get(p.slug) ?? null, topFeature: topFeatureBySlug.get(p.slug) ?? null }))
}

export function filterEntries(entries: QueueEntry[], filter: string, searchText: string, timeframe: Timeframe): QueueEntry[] {
  const query = searchText.trim().toLowerCase()
  return entries.filter(({ project, aggregate, topFeature }) => {
    if (query) {
      const haystack = [project.name, project.slug, project.description, ...project.tech, project.category, project.git.branch, aggregate?.topFeature, aggregate?.topEvent, topFeature?.featureName].filter(Boolean).join(' ').toLowerCase()
      if (!haystack.includes(query)) return false
    }
    const w = findWindow(aggregate?.windows ?? [], timeframe)
    switch (filter) {
      case 'attention': return project.attention > 0 || (w?.errorCount ?? 0) > 0 || (aggregate?.totalCostUsd ?? 0) > 0
      case 'usage': return (w?.totalEvents ?? 0) > 0
      case 'reliability': return (w?.errorCount ?? 0) > 0
      case 'spend': return (w?.totalCostUsd ?? 0) > 0
      case 'launchable': return isLaunchReady(project)
      case 'not_instrumented': return aggregate?.telemetryState === 'not_instrumented' || !aggregate
      case 'active': return project.status === 'active'
      default:
        if (filter.startsWith('status:')) return project.status === filter.split(':')[1]
        // Treat as category filter
        if (filter !== 'all') return project.category === filter
        return true
    }
  })
}

function byAttention(a: QueueEntry, b: QueueEntry): number {
  return (b.aggregate?.compositeScore ?? 0) - (a.aggregate?.compositeScore ?? 0) ||
    b.project.attention - a.project.attention ||
    b.project.git.dirtyFiles - a.project.git.dirtyFiles ||
    dateVal(b.project.git.commitDate) - dateVal(a.project.git.commitDate) ||
    a.project.name.localeCompare(b.project.name)
}

function dateVal(s: string): number { return Date.parse(s || '') || 0 }

function metricSort(a: ProjectAggregate | null, b: ProjectAggregate | null, tf: Timeframe, key: 'totalEvents' | 'totalCostUsd' | 'errorCount'): number {
  return (metricForTimeframe(b?.windows ?? [], tf)[key]) - (metricForTimeframe(a?.windows ?? [], tf)[key])
}

export function sortEntries(entries: QueueEntry[], sort: QueueSort, timeframe: Timeframe): QueueEntry[] {
  const next = [...entries]
  switch (sort) {
    case 'usage': return next.sort((a, b) => metricSort(a.aggregate, b.aggregate, timeframe, 'totalEvents') || byAttention(a, b))
    case 'spend': return next.sort((a, b) => metricSort(a.aggregate, b.aggregate, timeframe, 'totalCostUsd') || byAttention(a, b))
    case 'reliability': return next.sort((a, b) => metricSort(a.aggregate, b.aggregate, timeframe, 'errorCount') || byAttention(a, b))
    case 'recent': return next.sort((a, b) => dateVal(b.project.git.commitDate) - dateVal(a.project.git.commitDate) || byAttention(a, b))
    case 'code_health': return next.sort((a, b) => b.project.attention - a.project.attention || b.project.git.dirtyFiles - a.project.git.dirtyFiles)
    case 'name': return next.sort((a, b) => a.project.name.localeCompare(b.project.name))
    default: return next.sort(byAttention)
  }
}

export function quickActions(project: ProjectRecord, caps?: CapabilityStatus | null): QueueQuickAction[] {
  const actions: QueueQuickAction[] = []
  if (caps?.editorAvailable) actions.push({ actionId: 'open_code', label: 'Code' })
  if (project.devActionId) actions.push({ actionId: 'run_dev', label: 'Dev', primary: true })
  else if (project.localUrl) actions.push({ actionId: 'open_local', label: 'Local', primary: true })
  else if (project.deploy) actions.push({ actionId: 'open_live', label: 'Live', primary: true })
  return actions.slice(0, 2)
}

export function portfolioHourlyActivity(snapshot: PortfolioSnapshot): number[] {
  const hours = Array.from({ length: 24 }, () => 0)
  for (const a of snapshot.projectAnalytics) {
    a.hourlyActivity.forEach((v, i) => { hours[i] += v })
  }
  return hours
}

export function metricWhyThisMatters(kind: 'usage' | 'reliability' | 'spend' | 'timing' | 'health'): string {
  switch (kind) {
    case 'usage': return 'Usage shows where a project is earning attention from real behavior, not just where code changed last.'
    case 'reliability': return 'Reliability tells you where user trust is leaking.'
    case 'spend': return 'Spend matters most when paired with usage.'
    case 'timing': return 'Time-of-day helps you understand when a workflow matters.'
    default: return 'Code health keeps you honest before you ship or resume work.'
  }
}

export function overviewNarrative(snapshot: PortfolioSnapshot, facet: OverviewFacet, timeframe: Timeframe): string {
  const w = metricForTimeframe(snapshot.overview.windows, timeframe)
  switch (facet) {
    case 'usage':
      return w.totalEvents ? `${formatCompactCount(w.totalEvents)} tracked events. ${snapshot.overview.topProject || 'No project'} is leading the current pulse.` : 'No usage events imported yet. Connect one log source to begin.'
    case 'reliability':
      return w.errorCount ? `${formatCount(w.errorCount)} failures landed. Start with the ranked queue to triage.` : 'No failures captured in this window.'
    case 'spend':
      return w.totalCostUsd ? `${formatCurrency(w.totalCostUsd)} of tracked spend. Cost becomes more useful alongside usage and error pressure.` : 'No provider spend imported yet.'
    case 'health':
      return 'Code health stays in the loop, but plays supporting context. Use dirty files, warnings, and branch state to decide how safe it is to jump back in.'
    default:
      return 'Where is the portfolio alive right now? Usage, timing, reliability, spend, and repo health are blended so you can decide what deserves your next hour.'
  }
}
