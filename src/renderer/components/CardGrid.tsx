import { useStore } from '@/state/store'
import { metricForTimeframe } from '@/lib/workbench'
import { formatCompactCount, formatCurrency, formatCount } from '@/lib/format'
import { TIPS } from '@/lib/tips'
import type { QueueEntry } from '@/lib/workbench'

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
            data-tip={TIPS.cardClick}
            data-tip-below=""
            onClick={() => openProjectBySlug(p.slug)}
          >
            <div className="card-head">
              <div className="card-title">
                <span
                  className={`status-dot ${p.status}`}
                  data-tip={TIPS.statusDot(p.status)}
                />
                {p.name}
              </div>
              <div className="card-badges">
                <span
                  className={`source-badge ${sourceClass}`}
                  data-tip={TIPS.sourceBadge(p.source)}
                >
                  {sourceLabel}
                </span>
                <span
                  className={`card-category cat-${p.category.toLowerCase().replace(/\s+/g, '-')}`}
                  data-tip={TIPS.categoryBadge(p.category)}
                  data-tip-right=""
                >
                  {p.category}
                </span>
              </div>
            </div>

            {hasWarnings && (
              <div className="warnings-row">
                {p.warnings.map(wn => (
                  <span key={wn} className="warning-tag" data-tip={TIPS.warningTag(wn)}>{wn}</span>
                ))}
              </div>
            )}

            {p.description && <div className="card-desc">{p.description}</div>}

            {p.tech.length > 0 && (
              <div className="tech-row">
                {p.tech.map(t => (
                  <span key={t} className="tech-tag" data-tip={TIPS.techTag(t)}>{t}</span>
                ))}
              </div>
            )}

            {p.deploy && (
              <div className="deploy-link" data-tip={TIPS.deployLink(p.deploy.platform, p.deploy.url)}>
                {p.deploy.platform} -- {p.deploy.url.replace('https://', '')}
              </div>
            )}

            {g.isGit ? (
              <div className="git-row">
                <span className="git-branch" data-tip={TIPS.gitBranch(g.branch)}>{g.branch}</span>
                <span className="git-commit mono" data-tip={TIPS.gitCommitHash(g.commitHash)}>{g.commitHash}</span>
                <span className="git-ago" data-tip={TIPS.gitCommitAgo(g.commitAgo)}>{g.commitAgo}</span>
                {g.dirtyFiles > 0 && <span className="git-dirty" data-tip={TIPS.gitDirty(g.dirtyFiles)}>{g.dirtyFiles} dirty</span>}
                <span className="git-commits-count" data-tip={TIPS.gitCommitCount(g.commitCount)}>{g.commitCount} commits</span>
              </div>
            ) : (
              <div className="no-git" data-tip={TIPS.noGit}>No git repository</div>
            )}

            {hasAnalytics && (w.totalEvents > 0 || w.totalCostUsd > 0) && (
              <div className="analytics-row">
                <span
                  className="analytics-chip analytics-chip--accent"
                  data-tip={TIPS.analyticsEvents(formatCompactCount(w.totalEvents), settings.timeframe)}
                >
                  {formatCompactCount(w.totalEvents)} events
                </span>
                {w.totalCostUsd > 0 && (
                  <span
                    className="analytics-chip analytics-chip--blue"
                    data-tip={TIPS.analyticsSpend(formatCurrency(w.totalCostUsd), settings.timeframe)}
                  >
                    {formatCurrency(w.totalCostUsd)}
                  </span>
                )}
                {w.errorCount > 0 && (
                  <span
                    className="analytics-chip analytics-chip--red"
                    data-tip={TIPS.analyticsFailures(formatCount(w.errorCount), settings.timeframe)}
                  >
                    {formatCount(w.errorCount)} failures
                  </span>
                )}
                {agg.topFeature && (
                  <span
                    className="analytics-chip"
                    data-tip={TIPS.analyticsTopFeature(agg.topFeature)}
                  >
                    {agg.topFeature}
                  </span>
                )}
              </div>
            )}

            <div className="actions" onClick={e => e.stopPropagation()}>
              {p.stats.exists !== false && shellState?.capabilityStatus?.editorAvailable && (
                <button className="act-btn primary" data-tip={TIPS.actionCode} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_code')}>
                  Code
                </button>
              )}
              {p.stats.exists !== false && (
                <>
                  <button className="act-btn" data-tip={TIPS.actionTerminal} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_terminal')}>
                    Terminal
                  </button>
                  <button className="act-btn" data-tip={TIPS.actionExplorer} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_folder')}>
                    Explorer
                  </button>
                </>
              )}
              {p.devCommand && (
                <button className="act-btn" data-tip={TIPS.actionDev} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'run_dev')}>
                  Dev
                </button>
              )}
              {p.deploy?.url && (
                <button className="act-btn" data-tip={TIPS.actionLive} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_live')}>
                  Live
                </button>
              )}
              {p.localUrl && (
                <button className="act-btn" data-tip={TIPS.actionLocal} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_local')}>
                  Local
                </button>
              )}
            </div>

            {p.notes && <div className="card-notes" data-tip={TIPS.cardNotes}>{p.notes}</div>}
          </div>
        )
      })}
    </div>
  )
}
