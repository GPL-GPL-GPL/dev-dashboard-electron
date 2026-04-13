import { useStore } from '@/state/store'
import { metricForTimeframe } from '@/lib/workbench'
import { formatCompactCount, formatCurrency, formatCount } from '@/lib/format'
import type { QueueEntry } from '@/lib/workbench'
import type { ActionId } from '@shared/types'

interface Props {
  entries: QueueEntry[]
}

export default function CardGrid({ entries }: Props) {
  const { settings, actionBusyKey, triggerAction } = useStore()
  const openProjectBySlug = useStore(s => s.openProjectBySlug)
  const shellState = useStore(s => s.shellState)

  return (
    <div className="grid">
      {entries.map(({ project: p, aggregate: agg }) => {
        const g = p.git
        const hasWarnings = p.warnings.length > 0
        const w = metricForTimeframe(agg?.windows ?? [], settings.timeframe)
        const hasAnalytics = agg && agg.telemetryState === 'active'
        const sourceLabel = p.source === 'auto-scan+override' ? 'auto + override'
          : p.source === 'override-only' ? 'override only' : 'auto'
        const sourceClass = p.source?.includes('override') ? 'overridden' : ''

        return (
          <div
            key={p.slug}
            className={`card ${hasWarnings ? 'has-warnings' : ''}`}
            onClick={() => openProjectBySlug(p.slug)}
          >
            <div className="card-head">
              <div className="card-title">
                <span className={`status-dot ${p.status}`} />
                {p.name}
              </div>
              <div className="card-badges">
                <span className={`source-badge ${sourceClass}`}>{sourceLabel}</span>
                <span className={`card-category cat-${p.category.toLowerCase().replace(/\s+/g, '-')}`}>
                  {p.category}
                </span>
              </div>
            </div>

            {hasWarnings && (
              <div className="warnings-row">
                {p.warnings.map(w => <span key={w} className="warning-tag">{w}</span>)}
              </div>
            )}

            {p.description && <div className="card-desc">{p.description}</div>}

            {p.tech.length > 0 && (
              <div className="tech-row">
                {p.tech.map(t => <span key={t} className="tech-tag">{t}</span>)}
              </div>
            )}

            {p.deploy && (
              <div className="deploy-link">{p.deploy.platform} -- {p.deploy.url.replace('https://', '')}</div>
            )}

            {/* Git info */}
            {g.isGit ? (
              <div className="git-row">
                <span className="git-branch">{g.branch}</span>
                <span className="git-commit mono">{g.commitHash}</span>
                <span className="git-ago">{g.commitAgo}</span>
                {g.dirtyFiles > 0 && <span className="git-dirty">{g.dirtyFiles} dirty</span>}
                <span className="git-commits-count">{g.commitCount} commits</span>
              </div>
            ) : (
              <div className="no-git">No git repository</div>
            )}

            {/* Analytics row -- shows usage/spend/errors if instrumented */}
            {hasAnalytics && (w.totalEvents > 0 || w.totalCostUsd > 0) && (
              <div className="analytics-row">
                <span className="analytics-chip analytics-chip--accent">
                  {formatCompactCount(w.totalEvents)} events
                </span>
                {w.totalCostUsd > 0 && (
                  <span className="analytics-chip analytics-chip--blue">
                    {formatCurrency(w.totalCostUsd)}
                  </span>
                )}
                {w.errorCount > 0 && (
                  <span className="analytics-chip analytics-chip--red">
                    {formatCount(w.errorCount)} failures
                  </span>
                )}
                {agg.topFeature && (
                  <span className="analytics-chip">
                    {agg.topFeature}
                  </span>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="actions" onClick={e => e.stopPropagation()}>
              {p.stats.exists !== false && shellState?.capabilityStatus?.editorAvailable && (
                <button className="act-btn primary" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_code')}>
                  Code
                </button>
              )}
              {p.stats.exists !== false && (
                <>
                  <button className="act-btn" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_terminal')}>
                    Terminal
                  </button>
                  <button className="act-btn" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_folder')}>
                    Explorer
                  </button>
                </>
              )}
              {p.devCommand && (
                <button className="act-btn" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'run_dev')}>
                  Dev
                </button>
              )}
              {p.deploy?.url && (
                <button className="act-btn" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_live')}>
                  Live
                </button>
              )}
              {p.localUrl && (
                <button className="act-btn" disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_local')}>
                  Local
                </button>
              )}
            </div>

            {p.notes && <div className="card-notes">{p.notes}</div>}
          </div>
        )
      })}
    </div>
  )
}
