import { useStore } from '@/state/store'
import {
  TIMEFRAME_OPTIONS,
  SOURCE_ADAPTER_OPTIONS,
  PROVIDER_OPTIONS,
  metricForTimeframe,
  reliabilityRate,
  telemetryLabel,
  peakUsageLabel,
  commitSummary
} from '@/lib/workbench'
import {
  formatCompactCount,
  formatCount,
  formatCurrency,
  formatDate,
  formatHour,
  formatPercent,
  formatShortDateTime
} from '@/lib/format'
import { TIPS, fieldMapTip } from '@/lib/tips'
import type { TelemetryFieldMap } from '@shared/types'

export default function ProjectDetail() {
  const {
    selectedProject, selectedAggregate, settings, actions, actionsLoading,
    actionBusyKey, telemetryConfig, telemetryLoading, telemetrySaving,
    importingProvider, providerChoice,
    returnToOverview, triggerAction, updateTelemetryConfig,
    saveTelemetrySetup, importProviderFile
  } = useStore()

  const featureAnalytics = useStore(s => s.featureAnalytics)

  if (!selectedProject) return null

  const p = selectedProject
  const g = p.git
  const agg = selectedAggregate
  const telLabel = telemetryLabel(agg)
  const w = metricForTimeframe(agg?.windows ?? [], settings.timeframe)
  const features = featureAnalytics
    .filter(f => f.projectSlug === p.slug)
    .sort((a, b) => b.recentEvents - a.recentEvents || b.totalCostUsd - a.totalCostUsd)
  const extensionMax = Math.max(...(p.stats.topExtensions.map(([, c]) => c) ?? [1]))

  const actionTips: Record<string, string> = {
    open_code: TIPS.actionCode,
    open_terminal: TIPS.actionTerminal,
    open_folder: TIPS.actionExplorer,
    run_dev: TIPS.actionDev,
    open_live: TIPS.actionLive,
    open_local: TIPS.actionLocal,
    open_origin: 'Opens this project\'s remote git origin URL in your browser. The origin is where the repository is hosted (GitHub, GitLab, Bitbucket, etc.). Use this to view pull requests, issues, CI/CD pipelines, and collaborate with others.',
  }

  return (
    <div className="detail-view">
      <button className="back-btn" data-tip={TIPS.backBtn} data-tip-below="" data-tip-left="" onClick={returnToOverview}>Back to projects</button>

      <div className="detail-hero">
        <div className="detail-hero__head">
          <div>
            <h1>
              <span className={`status-dot ${p.status}`} data-tip={TIPS.statusDot(p.status)} />
              {p.name}
            </h1>
            <p className="sub">{p.description || 'No description discovered.'}</p>
            <div className="detail-chips">
              <span className={`status-chip status-chip--${p.status}`} data-tip={TIPS.statusDot(p.status)}>{p.status}</span>
              <span className={`card-category cat-${p.category.toLowerCase().replace(/\s+/g, '-')}`} data-tip={TIPS.categoryBadge(p.category)}>{p.category}</span>
              <span className="tech-tag" data-tip={TIPS.detailTelemetryChip(telLabel)}>{telLabel}</span>
              {p.tech.slice(0, 5).map(t => <span key={t} className="tech-tag" data-tip={TIPS.techTag(t)}>{t}</span>)}
            </div>
          </div>
        </div>

        <div className="detail-stats">
          <div className="stat-block" data-tip={TIPS.detailUsage(settings.timeframe)}>
            <span className="sub">Usage ({settings.timeframe})</span>
            <strong>{formatCompactCount(w.totalEvents)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailSpend(settings.timeframe)}>
            <span className="sub">Spend ({settings.timeframe})</span>
            <strong>{formatCurrency(w.totalCostUsd)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailFailures(settings.timeframe)}>
            <span className="sub">Failures ({settings.timeframe})</span>
            <strong>{formatCount(w.errorCount)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailReliability}>
            <span className="sub">Reliability</span>
            <strong>{formatPercent(reliabilityRate(agg, settings.timeframe))}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailPeak}>
            <span className="sub">Peak</span>
            <strong>{peakUsageLabel(agg)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailDirty}>
            <span className="sub">Dirty files</span>
            <strong>{formatCount(p.git.dirtyFiles)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailLastCommit}>
            <span className="sub">Last commit</span>
            <strong>{commitSummary(p)}</strong>
          </div>
          <div className="stat-block" data-tip={TIPS.detailCommitCount}>
            <span className="sub">Commits</span>
            <strong>{formatCount(p.git.commitCount)}</strong>
          </div>
        </div>

        {g.isGit && (
          <div className="git-row">
            <span className="git-branch" data-tip={TIPS.gitBranch(g.branch)}>{g.branch}</span>
            <span className="git-commit mono" data-tip={TIPS.gitCommitHash(g.commitHash)}>{g.commitHash}</span>
            <span className="git-ago" data-tip={TIPS.gitCommitAgo(g.commitAgo)}>{g.commitAgo}</span>
            {g.dirtyFiles > 0 && <span className="git-dirty" data-tip={TIPS.gitDirty(g.dirtyFiles)}>{g.dirtyFiles} dirty</span>}
            {g.originUrl && <span className="git-ago" data-tip={TIPS.detailOrigin(g.originUrl)}>{g.originUrl}</span>}
          </div>
        )}

        <div className="actions" style={{ marginTop: '12px' }}>
          {actions.map(action => (
            <button
              key={action.actionId}
              className={`act-btn ${action.accent ? 'primary' : ''}`}
              data-tip={actionTips[action.actionId] || `Runs the "${action.label}" action for this project. ${action.note || ''}`}
              disabled={!action.enabled || Boolean(actionBusyKey)}
              onClick={() => triggerAction(p.slug, action.actionId)}
            >
              {actionBusyKey === `${p.slug}:${action.actionId}` ? 'Working...' : action.label}
            </button>
          ))}
          {actionsLoading && <span className="sub">Loading actions...</span>}
        </div>
      </div>

      {p.warnings.length > 0 && (
        <div className="detail-section">
          <h2 data-tip={TIPS.sectionWarnings} data-tip-below="" data-tip-left="">Warnings</h2>
          <div className="warnings-row">
            {p.warnings.map(wn => <span key={wn} className="warning-tag" data-tip={TIPS.warningTag(wn)}>{wn}</span>)}
          </div>
        </div>
      )}

      {agg && agg.windows.length > 0 && (
        <div className="detail-section">
          <h2 data-tip={TIPS.sectionUsageWindows} data-tip-below="" data-tip-left="">Usage Windows</h2>
          <div className="window-row">
            {agg.windows.map(win => (
              <div key={win.key} className="window-chip" data-tip={TIPS.windowChip(win.key)}>
                <span className="sub">{win.key}</span>
                <strong>{formatCompactCount(win.totalEvents)}</strong>
                <span className="sub">{formatCurrency(win.totalCostUsd)} -- {formatCount(win.errorCount)} fail</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {features.length > 0 && (
        <div className="detail-section">
          <h2 data-tip={TIPS.sectionFeatures} data-tip-below="" data-tip-left="">Features ({features.length})</h2>
          <div className="feature-grid">
            {features.map(f => {
              const fw = metricForTimeframe(f.windows, settings.timeframe)
              return (
                <div key={f.featureName} className="feature-chip" data-tip={TIPS.featureName(f.featureName)}>
                  <div className="feature-chip__head">
                    <strong>{f.featureName}</strong>
                    <span className="sub">{formatCompactCount(fw.totalEvents)} in {settings.timeframe}</span>
                  </div>
                  <div className="feature-chip__stats">
                    <span data-tip={TIPS.featureSpend}>Spend: {formatCurrency(fw.totalCostUsd)}</span>
                    <span data-tip={TIPS.featureErrors}>Errors: {formatCount(fw.errorCount)}</span>
                    <span data-tip={TIPS.featurePeak}>Peak: {formatHour(f.peakHour)}</span>
                    <span data-tip={TIPS.featureLastSeen}>Last: {formatShortDateTime(f.lastSeenAt)}</span>
                  </div>
                  {f.topEvents.length > 0 && (
                    <div className="tech-row" style={{ marginTop: '6px' }}>
                      {f.topEvents.slice(0, 4).map(ev => (
                        <span key={ev.name} className="tech-tag" data-tip={TIPS.featureTopEvent(ev.name, ev.count)}>{ev.name}: {ev.count}</span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="detail-section">
        <h2 data-tip={TIPS.sectionFileMix} data-tip-below="" data-tip-left="">File Mix</h2>
        <div className="extension-list">
          {p.stats.topExtensions.map(([ext, count]) => (
            <div key={ext} className="extension-row" data-tip={TIPS.extensionBar(ext, count)}>
              <div className="extension-row__copy">
                <strong className="mono">{ext || '(none)'}</strong>
                <span>{formatCount(count)} files</span>
              </div>
              <div className="extension-row__bar">
                <span style={{ width: `${Math.max((count / extensionMax) * 100, 8)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="detail-section">
        <div className="detail-section__head">
          <h2 data-tip={TIPS.sectionTelemetrySetup} data-tip-below="" data-tip-left="">Telemetry Setup</h2>
          <div className="actions">
            {SOURCE_ADAPTER_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className="act-btn"
                data-tip={opt.value === 'generic_jsonl' ? TIPS.addGenericJsonl : TIPS.addApiUsage}
                onClick={() => {
                  updateTelemetryConfig(c => {
                    const idx = c.eventSources.length + 1
                    c.eventSources.push({
                      id: `${p.slug}-source-${idx}`,
                      label: `Source ${idx}`,
                      adapter: opt.value,
                      path: '',
                      enabled: true,
                      description: '',
                      fieldMap: { timestamp: 'timestamp', feature: 'feature', eventName: 'event', costUsd: 'cost_usd', success: 'success', error: 'error', durationMs: 'duration_ms', userId: 'user_id', quantity: 'quantity' }
                    })
                  })
                }}
              >
                + {opt.label}
              </button>
            ))}
          </div>
        </div>

        {telemetryLoading ? <p className="sub">Loading configuration...</p> : (
          <>
            {telemetryConfig?.eventSources.map((source, idx) => (
              <div key={source.id} className="source-block">
                <div className="source-block__head">
                  <strong>{source.label} <span className="sub">({source.adapter})</span></strong>
                  <button className="act-btn" data-tip={TIPS.sourceRemove} onClick={() => updateTelemetryConfig(c => { c.eventSources.splice(idx, 1) })}>Remove</button>
                </div>
                <div className="form-row">
                  <label className="field">
                    <span className="sub" data-tip={TIPS.sourceLabel} data-tip-below="" data-tip-left="">Label</span>
                    <input value={source.label} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].label = e.target.value })} />
                  </label>
                  <label className="field">
                    <span className="sub" data-tip={TIPS.sourcePath} data-tip-below="">File path</span>
                    <input value={source.path} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].path = e.target.value })} />
                  </label>
                </div>
                <div className="form-row" style={{ marginTop: '8px' }}>
                  <label className="field" style={{ gridColumn: '1 / -1' }}>
                    <span className="sub" data-tip={TIPS.sourceDescription} data-tip-below="" data-tip-left="">Description</span>
                    <input value={source.description} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].description = e.target.value })} />
                  </label>
                </div>
                <div className="mapping-row">
                  {(Object.keys(source.fieldMap) as (keyof TelemetryFieldMap)[]).map(key => (
                    <label key={key} className="field">
                      <span className="sub" data-tip={fieldMapTip(key)} data-tip-below="">{key}</span>
                      <input value={source.fieldMap[key]} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].fieldMap[key] = e.target.value })} />
                    </label>
                  ))}
                </div>
                <label className="toggle" data-tip={TIPS.sourceEnabled}>
                  <input type="checkbox" checked={source.enabled} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].enabled = e.target.checked })} />
                  <span>Enabled</span>
                </label>
              </div>
            ))}

            <div className="form-row" style={{ marginTop: '12px' }}>
              <label className="field">
                <span className="sub" data-tip={TIPS.providerImportSelect} data-tip-below="" data-tip-left="">Provider import</span>
                <select value={providerChoice} onChange={e => useStore.setState({ providerChoice: e.target.value })}>
                  {PROVIDER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
              <label className="act-btn" data-tip={TIPS.providerImportBtn} style={{ alignSelf: 'end', cursor: 'pointer' }}>
                {importingProvider ? 'Importing...' : 'Choose file'}
                <input type="file" accept=".jsonl,.json,.csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) importProviderFile(f); e.target.value = '' }} />
              </label>
            </div>

            {(telemetryConfig?.providerImports ?? []).length > 0 && (
              <div style={{ marginTop: '8px' }}>
                {telemetryConfig!.providerImports.map(imp => (
                  <div key={imp.id} className="stat-chip" data-tip={TIPS.providerImportRecord(imp.label, imp.fileName, imp.totalRows)} style={{ marginBottom: '4px' }}>
                    <strong>{imp.label}</strong> -- {imp.fileName} ({formatCount(imp.totalRows)} rows)
                  </div>
                ))}
              </div>
            )}

            <label className="field" style={{ marginTop: '12px' }}>
              <span className="sub" data-tip={TIPS.telemetryNotes} data-tip-below="" data-tip-left="">Notes</span>
              <textarea rows={3} value={telemetryConfig?.notes ?? ''} onChange={e => updateTelemetryConfig(c => { c.notes = e.target.value })} />
            </label>

            <div className="actions" style={{ marginTop: '12px' }}>
              <button className="act-btn primary" data-tip={TIPS.saveTelemetryBtn} onClick={saveTelemetrySetup} disabled={telemetrySaving}>
                {telemetrySaving ? 'Saving...' : 'Save telemetry setup'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
