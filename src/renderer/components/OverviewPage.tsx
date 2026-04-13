import { useStore } from '@/state/store'
import {
  FACET_OPTIONS,
  TIMEFRAME_OPTIONS,
  metricForTimeframe,
  metricWhyThisMatters,
  overviewNarrative,
  portfolioHourlyActivity,
  quickActions
} from '@/lib/workbench'
import { formatCompactCount, formatCount, formatCurrency, formatHour, formatTimestamp } from '@/lib/format'
import type { OverviewFacet, ActionId } from '@shared/types'

export default function OverviewPage() {
  const {
    loading, refreshing, snapshot, settings, shellState,
    sortedEntries, activeQueueSlug, actionBusyKey,
    updateSettings, refreshPortfolio, triggerAction
  } = useStore()

  const openProjectBySlug = useStore(s => s.openProjectBySlug)
  const overviewWindow = metricForTimeframe(snapshot?.overview.windows ?? [], settings.timeframe)
  const overviewHours = snapshot ? portfolioHourlyActivity(snapshot) : Array.from({ length: 24 }, () => 0)
  const overviewHoursMax = Math.max(...overviewHours, 1)
  const topEntry = sortedEntries[0] ?? null

  const emptySnapshot = {
    generatedAt: '', projects: [], projectAnalytics: [], featureAnalytics: [],
    overview: { trackedProjects: 0, configuredProjects: 0, totalEvents: 0, totalCostUsd: 0, errorCount: 0, topFeature: '', topProject: '', peakHour: null, windows: [] }
  }

  return (
    <div className="page-stack">
      <section className="content-panel content-panel--dense">
        <div className="section-header section-header--tight">
          <div>
            <h1>Portfolio Overview</h1>
            <p>Usage, cost, timing, reliability, and code health in one operating view.</p>
          </div>
          <div className="facet-tabs">
            {FACET_OPTIONS.map(o => (
              <button key={o.value} className={settings.overviewFacet === o.value ? 'active' : ''} onClick={() => updateSettings({ overviewFacet: o.value as OverviewFacet })}>
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overview-grid overview-grid--metrics">
          <article className="metric-card">
            <span>{TIMEFRAME_OPTIONS.find(o => o.value === settings.timeframe)?.label} usage</span>
            <strong>{formatCompactCount(overviewWindow.totalEvents)}</strong>
            <p>{metricWhyThisMatters('usage')}</p>
          </article>
          <article className="metric-card">
            <span>Tracked spend</span>
            <strong>{formatCurrency(overviewWindow.totalCostUsd)}</strong>
            <p>{metricWhyThisMatters('spend')}</p>
          </article>
          <article className="metric-card">
            <span>Failures</span>
            <strong>{formatCount(overviewWindow.errorCount)}</strong>
            <p>{metricWhyThisMatters('reliability')}</p>
          </article>
          <article className="metric-card">
            <span>Peak portfolio hour</span>
            <strong>{formatHour(snapshot?.overview.peakHour ?? null)}</strong>
            <p>{metricWhyThisMatters('timing')}</p>
          </article>
          <article className="metric-card">
            <span>Telemetry coverage</span>
            <strong>{formatCount(snapshot?.overview.configuredProjects ?? 0)} / {formatCount(snapshot?.overview.trackedProjects ?? 0)}</strong>
            <p>Configured projects with live or ready-to-read telemetry sources.</p>
          </article>
        </div>

        <div className="overview-grid overview-grid--story">
          <article className="insight-card insight-card--wide">
            <div className="section-header section-header--tight">
              <div>
                <h2>{FACET_OPTIONS.find(o => o.value === settings.overviewFacet)?.label} view</h2>
                <p>{overviewNarrative(snapshot ?? emptySnapshot, settings.overviewFacet, settings.timeframe)}</p>
              </div>
              <button className="toolbar__button toolbar__button--primary" onClick={() => refreshPortfolio(true)} disabled={refreshing}>
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
            <div className="insight-callouts">
              <div className="insight-callout">
                <span>Top project right now</span>
                <strong>{topEntry?.project.name ?? 'None yet'}</strong>
              </div>
              <div className="insight-callout">
                <span>Top feature signal</span>
                <strong>{snapshot?.featureAnalytics[0]?.featureName || 'No feature data yet'}</strong>
              </div>
              <div className="insight-callout">
                <span>Launch-ready lead</span>
                <strong>{topEntry?.project.name ?? 'No project'}</strong>
              </div>
            </div>
          </article>

          <article className="insight-card">
            <div className="section-header section-header--tight">
              <div>
                <h2>Time of day</h2>
                <p>{metricWhyThisMatters('timing')}</p>
              </div>
            </div>
            <div className="hourly-chart">
              {overviewHours.map((value, i) => (
                <div key={i} className="hourly-chart__bar">
                  <span
                    title={`${formatHour(i)}: ${formatCount(value)} events`}
                    style={{ height: `${Math.max((value / overviewHoursMax) * 100, value > 0 ? 10 : 4)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="hourly-chart__axis">
              <span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>11p</span>
            </div>
          </article>
        </div>
      </section>

      <section className="content-panel content-panel--dense">
        <div className="section-header">
          <div>
            <h2>Ranked Queue</h2>
            <p>One list to triage at a glance, then dive deeper only when a project earns it.</p>
          </div>
          <span>{sortedEntries.length}</span>
        </div>

        {loading && !snapshot ? (
          <div className="queue-stack">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="queue-skeleton" />)}
          </div>
        ) : sortedEntries.length === 0 ? (
          <section className="empty-state">
            <h2>No matching projects</h2>
            <p>Clear the current search or filter to get back to the ranked portfolio queue.</p>
            <button className="toolbar__button toolbar__button--primary" onClick={() => updateSettings({ activeFilter: 'all', searchText: '' })}>
              Reset filters
            </button>
          </section>
        ) : (
          <div className="queue-stack">
            {sortedEntries.map(entry => {
              const qa = quickActions(entry.project, shellState?.capabilityStatus)
              const isActive = entry.project.slug === activeQueueSlug
              return (
                <div
                  key={entry.project.slug}
                  className={`queue-row ${isActive ? 'queue-row--active' : ''}`}
                  onClick={() => openProjectBySlug(entry.project.slug)}
                >
                  <div className="queue-row__info">
                    <div className="queue-row__name">{entry.project.name}</div>
                    <div className="queue-row__meta">
                      <span className={`status-chip status-chip--${entry.project.status}`}>{entry.project.status}</span>
                      <span>{entry.project.category}</span>
                      <span>{entry.project.git.commitAgo || 'No commits'}</span>
                      {entry.project.git.dirtyFiles > 0 && <span>{entry.project.git.dirtyFiles} dirty</span>}
                      {entry.project.tech.slice(0, 3).map(t => <span key={t}>{t}</span>)}
                    </div>
                  </div>
                  <div className="queue-row__actions">
                    {qa.map(a => (
                      <button
                        key={a.actionId}
                        className={a.primary ? 'primary' : ''}
                        disabled={Boolean(actionBusyKey)}
                        onClick={e => { e.stopPropagation(); triggerAction(entry.project.slug, a.actionId) }}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
