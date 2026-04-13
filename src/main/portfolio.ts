import { existsSync, readFileSync } from 'node:fs'
import type {
  DashboardSnapshot,
  PortfolioSnapshot,
  PortfolioOverview,
  ProjectAggregate,
  FeatureAggregate,
  MetricWindow,
  Timeframe
} from '@shared/types'
import { loadTelemetryConfig } from './config'
import { loadOrScanProjects } from './scanner'
import { getLogger } from './logger'

interface RawEvent {
  occurredAt: string
  featureName: string
  eventName: string
  quantity: number
  costUsd: number
  successCount: number
  errorCount: number
  durationMs: number | null
  provider: string
}

function parseEventsFromSources(projectSlug: string): RawEvent[] {
  const config = loadTelemetryConfig(projectSlug)
  const events: RawEvent[] = []

  for (const source of config.eventSources) {
    if (!source.enabled || !source.path || !existsSync(source.path)) continue
    try {
      const content = readFileSync(source.path, 'utf-8')
      for (const line of content.split('\n')) {
        if (!line.trim()) continue
        try {
          const raw = JSON.parse(line) as Record<string, unknown>
          const fm = source.fieldMap
          events.push({
            occurredAt: String(raw[fm.timestamp] ?? ''),
            featureName: String(raw[fm.feature] ?? 'unknown'),
            eventName: String(raw[fm.eventName] ?? 'event'),
            quantity: Number(raw[fm.quantity] ?? 1),
            costUsd: Number(raw[fm.costUsd] ?? 0),
            successCount: raw[fm.success] === true || raw[fm.success] === 'true' ? 1 : 0,
            errorCount: raw[fm.error] === true || raw[fm.error] === 'true' ? 1 : (Number(raw[fm.error]) || 0),
            durationMs: raw[fm.durationMs] != null ? Number(raw[fm.durationMs]) : null,
            provider: ''
          })
        } catch { /* skip malformed line */ }
      }
    } catch { /* skip unreadable source */ }
  }

  // Also parse provider imports
  for (const imp of config.providerImports) {
    if (!imp.storedPath || !existsSync(imp.storedPath)) continue
    try {
      const content = readFileSync(imp.storedPath, 'utf-8')
      for (const line of content.split('\n')) {
        if (!line.trim()) continue
        try {
          const raw = JSON.parse(line) as Record<string, unknown>
          events.push({
            occurredAt: String(raw.timestamp ?? raw.created_at ?? raw.date ?? ''),
            featureName: String(raw.feature ?? raw.model ?? 'api'),
            eventName: String(raw.event ?? raw.type ?? 'request'),
            quantity: Number(raw.quantity ?? raw.requests ?? 1),
            costUsd: Number(raw.cost_usd ?? raw.cost ?? raw.total_cost ?? 0),
            successCount: 1,
            errorCount: raw.error ? 1 : 0,
            durationMs: raw.duration_ms != null ? Number(raw.duration_ms) : null,
            provider: imp.provider
          })
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }

  return events
}

function daysBetween(d1: Date, d2: Date): number {
  return Math.floor(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24))
}

function isWithinDays(dateStr: string, days: number): boolean {
  try {
    const dt = new Date(dateStr)
    return daysBetween(dt, new Date()) <= days
  } catch {
    return false
  }
}

function timeframeDays(tf: Timeframe): number {
  switch (tf) {
    case '7d': return 7
    case '30d': return 30
    case '90d': return 90
    case 'all': return 999999
  }
}

function buildWindows(events: RawEvent[]): MetricWindow[] {
  const timeframes: Timeframe[] = ['7d', '30d', '90d', 'all']
  return timeframes.map(tf => {
    const days = timeframeDays(tf)
    const filtered = events.filter(e => isWithinDays(e.occurredAt, days))
    const uniqueDays = new Set(filtered.map(e => {
      try { return new Date(e.occurredAt).toISOString().slice(0, 10) } catch { return '' }
    }).filter(Boolean))
    const uniqueFeatures = new Set(filtered.map(e => e.featureName))

    return {
      key: tf,
      totalEvents: filtered.reduce((s, e) => s + e.quantity, 0),
      totalCostUsd: filtered.reduce((s, e) => s + e.costUsd, 0),
      errorCount: filtered.reduce((s, e) => s + e.errorCount, 0),
      uniqueFeatures: uniqueFeatures.size,
      activeDays: uniqueDays.size
    }
  })
}

function buildProjectAggregate(projectSlug: string, events: RawEvent[]): ProjectAggregate {
  const config = loadTelemetryConfig(projectSlug)
  const hasConfig = config.eventSources.length > 0 || config.providerImports.length > 0
  const telemetryState = events.length > 0 ? 'active' : hasConfig ? 'configured' : 'not_instrumented'

  const windows = buildWindows(events)

  // Feature counts
  const featureCounter: Record<string, number> = {}
  const eventCounter: Record<string, number> = {}
  const hourlyActivity = Array.from({ length: 24 }, () => 0)

  for (const e of events) {
    featureCounter[e.featureName] = (featureCounter[e.featureName] ?? 0) + e.quantity
    eventCounter[e.eventName] = (eventCounter[e.eventName] ?? 0) + e.quantity
    try {
      const hour = new Date(e.occurredAt).getHours()
      hourlyActivity[hour] += e.quantity
    } catch { /* skip */ }
  }

  const topFeatureEntry = Object.entries(featureCounter).sort((a, b) => b[1] - a[1])[0]
  const topEventEntry = Object.entries(eventCounter).sort((a, b) => b[1] - a[1])[0]

  const peakHour = hourlyActivity.indexOf(Math.max(...hourlyActivity))
  const peakDayPart = peakHour < 6 ? 'night' : peakHour < 12 ? 'morning' : peakHour < 18 ? 'afternoon' : 'evening'

  const sortedDates = events.map(e => e.occurredAt).filter(Boolean).sort()
  const lastSeenAt = sortedDates[sortedDates.length - 1] ?? ''

  const w30 = windows.find(w => w.key === '30d')!
  const totalEvents = events.reduce((s, e) => s + e.quantity, 0)
  const totalCostUsd = events.reduce((s, e) => s + e.costUsd, 0)
  const errorCount = events.reduce((s, e) => s + e.errorCount, 0)

  const usageScore = Math.min(w30.totalEvents / 100, 10)
  const spendScore = Math.min(w30.totalCostUsd * 10, 10)
  const reliabilityScore = w30.totalEvents > 0 ? Math.min((w30.errorCount / w30.totalEvents) * 100, 10) : 0
  const codeHealthScore = 0 // filled in later

  return {
    projectSlug,
    telemetryState,
    totalEvents,
    recentEvents: w30.totalEvents,
    totalCostUsd,
    errorCount,
    lastSeenAt,
    topFeature: topFeatureEntry?.[0] ?? '',
    topEvent: topEventEntry?.[0] ?? '',
    featureCount: Object.keys(featureCounter).length,
    peakHour: events.length > 0 ? peakHour : null,
    peakDayPart,
    windows,
    hourlyActivity,
    usageScore,
    spendScore,
    reliabilityScore,
    codeHealthScore,
    compositeScore: usageScore + spendScore + reliabilityScore
  }
}

function buildFeatureAggregates(projectSlug: string, events: RawEvent[]): FeatureAggregate[] {
  const byFeature: Record<string, RawEvent[]> = {}
  for (const e of events) {
    const key = e.featureName || 'unknown'
    if (!byFeature[key]) byFeature[key] = []
    byFeature[key].push(e)
  }

  return Object.entries(byFeature).map(([featureName, fEvents]) => {
    const windows = buildWindows(fEvents)
    const eventCounter: Record<string, number> = {}
    const hourlyBuckets = Array.from({ length: 24 }, () => 0)

    for (const e of fEvents) {
      eventCounter[e.eventName] = (eventCounter[e.eventName] ?? 0) + e.quantity
      try { hourlyBuckets[new Date(e.occurredAt).getHours()] += e.quantity } catch { /* skip */ }
    }

    const topEvents = Object.entries(eventCounter)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }))

    const dominantEvent = topEvents[0]?.name ?? ''
    const peakHour = hourlyBuckets.indexOf(Math.max(...hourlyBuckets))
    const peakDayPart = peakHour < 6 ? 'night' : peakHour < 12 ? 'morning' : peakHour < 18 ? 'afternoon' : 'evening'

    const sortedDates = fEvents.map(e => e.occurredAt).filter(Boolean).sort()
    const w30 = windows.find(w => w.key === '30d')!

    return {
      projectSlug,
      featureName,
      dominantEvent,
      totalEvents: fEvents.reduce((s, e) => s + e.quantity, 0),
      recentEvents: w30.totalEvents,
      totalCostUsd: fEvents.reduce((s, e) => s + e.costUsd, 0),
      errorCount: fEvents.reduce((s, e) => s + e.errorCount, 0),
      lastSeenAt: sortedDates[sortedDates.length - 1] ?? '',
      peakHour: fEvents.length > 0 ? peakHour : null,
      peakDayPart,
      windows,
      topEvents
    }
  }).sort((a, b) => b.recentEvents - a.recentEvents || b.totalCostUsd - a.totalCostUsd)
}

export function buildPortfolioSnapshot(force: boolean): PortfolioSnapshot {
  const log = getLogger()
  const start = Date.now()

  const snapshot: DashboardSnapshot = loadOrScanProjects(force)
  const { projects } = snapshot

  const allProjectAggregates: ProjectAggregate[] = []
  const allFeatureAggregates: FeatureAggregate[] = []

  for (const project of projects) {
    const events = parseEventsFromSources(project.slug)
    const aggregate = buildProjectAggregate(project.slug, events)

    // Inject code health score from scanner
    aggregate.codeHealthScore = Math.min(project.attention / 10, 10)
    aggregate.compositeScore += aggregate.codeHealthScore

    allProjectAggregates.push(aggregate)
    allFeatureAggregates.push(...buildFeatureAggregates(project.slug, events))
  }

  // Sort aggregates by composite score descending
  allProjectAggregates.sort((a, b) => b.compositeScore - a.compositeScore)

  // Build overview
  const overviewEvents = allProjectAggregates.reduce((s, a) => s + a.totalEvents, 0)
  const overviewCost = allProjectAggregates.reduce((s, a) => s + a.totalCostUsd, 0)
  const overviewErrors = allProjectAggregates.reduce((s, a) => s + a.errorCount, 0)
  const configuredProjects = allProjectAggregates.filter(a => a.telemetryState !== 'not_instrumented').length

  const overviewHourly = Array.from({ length: 24 }, () => 0)
  for (const a of allProjectAggregates) {
    a.hourlyActivity.forEach((v, i) => { overviewHourly[i] += v })
  }
  const peakHour = overviewEvents > 0 ? overviewHourly.indexOf(Math.max(...overviewHourly)) : null

  // Build overview windows by merging
  const timeframes: Timeframe[] = ['7d', '30d', '90d', 'all']
  const overviewWindows: MetricWindow[] = timeframes.map(tf => {
    const merged: MetricWindow = { key: tf, totalEvents: 0, totalCostUsd: 0, errorCount: 0, uniqueFeatures: 0, activeDays: 0 }
    for (const a of allProjectAggregates) {
      const w = a.windows.find(w => w.key === tf)
      if (w) {
        merged.totalEvents += w.totalEvents
        merged.totalCostUsd += w.totalCostUsd
        merged.errorCount += w.errorCount
        merged.uniqueFeatures += w.uniqueFeatures
        merged.activeDays = Math.max(merged.activeDays, w.activeDays)
      }
    }
    return merged
  })

  const overview: PortfolioOverview = {
    trackedProjects: projects.length,
    configuredProjects,
    totalEvents: overviewEvents,
    totalCostUsd: overviewCost,
    errorCount: overviewErrors,
    topFeature: allFeatureAggregates[0]?.featureName ?? '',
    topProject: allProjectAggregates[0]?.projectSlug ?? '',
    peakHour,
    windows: overviewWindows
  }

  log.info({ elapsed: Date.now() - start, projects: projects.length }, 'portfolio snapshot built')

  return {
    generatedAt: snapshot.generatedAt,
    projects,
    projectAnalytics: allProjectAggregates,
    featureAnalytics: allFeatureAggregates,
    overview
  }
}
