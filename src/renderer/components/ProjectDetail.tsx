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
  const w = metricForTimeframe(agg?.windows ?? [], settings.timeframe)
  const features = featureAnalytics
    .filter(f => f.projectSlug === p.slug)
    .sort((a, b) => b.recentEvents - a.recentEvents || b.totalCostUsd - a.totalCostUsd)
  const extensionMax = Math.max(...(p.stats.topExtensions.map(([, c]) => c) ?? [1]))

  return (
    <div className="detail-view">
      <button className="back-btn" onClick={returnToOverview}>Back to projects</button>

      {/* Hero */}
      <div className="detail-hero">
        <div className="detail-hero__head">
          <div>
            <h1>
              <span className={`status-dot ${p.status}`} />
              {p.name}
            </h1>
            <p className="sub">{p.description || 'No description discovered.'}</p>
            <div className="detail-chips">
              <span className={`status-chip status-chip--${p.status}`}>{p.status}</span>
              <span className="card-category cat-${p.category.toLowerCase().replace(/\s+/g, '-')}">{p.category}</span>
              <span className="tech-tag">{telemetryLabel(agg)}</span>
              {p.tech.slice(0, 5).map(t => <span key={t} className="tech-tag">{t}</span>)}
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="detail-stats">
          <div className="stat-block"><span className="sub">Usage ({settings.timeframe})</span><strong>{formatCompactCount(w.totalEvents)}</strong></div>
          <div className="stat-block"><span className="sub">Spend ({settings.timeframe})</span><strong>{formatCurrency(w.totalCostUsd)}</strong></div>
          <div className="stat-block"><span className="sub">Failures ({settings.timeframe})</span><strong>{formatCount(w.errorCount)}</strong></div>
          <div className="stat-block"><span className="sub">Reliability</span><strong>{formatPercent(reliabilityRate(agg, settings.timeframe))}</strong></div>
          <div className="stat-block"><span className="sub">Peak</span><strong>{peakUsageLabel(agg)}</strong></div>
          <div className="stat-block"><span className="sub">Dirty files</span><strong>{formatCount(p.git.dirtyFiles)}</strong></div>
          <div className="stat-block"><span className="sub">Last commit</span><strong>{commitSummary(p)}</strong></div>
          <div className="stat-block"><span className="sub">Commits</span><strong>{formatCount(p.git.commitCount)}</strong></div>
        </div>

        {/* Git detail */}
        {g.isGit && (
          <div className="git-row">
            <span className="git-branch">{g.branch}</span>
            <span className="git-commit mono">{g.commitHash}</span>
            <span className="git-ago">{g.commitAgo}</span>
            {g.dirtyFiles > 0 && <span className="git-dirty">{g.dirtyFiles} dirty</span>}
            {g.originUrl && <span className="git-ago">{g.originUrl}</span>}
          </div>
        )}

        {/* Actions */}
        <div className="actions" style={{ marginTop: '12px' }}>
          {actions.map(action => (
            <button
              key={action.actionId}
              className={`act-btn ${action.accent ? 'primary' : ''}`}
              disabled={!action.enabled || Boolean(actionBusyKey)}
              onClick={() => triggerAction(p.slug, action.actionId)}
            >
              {actionBusyKey === `${p.slug}:${action.actionId}` ? 'Working...' : action.label}
            </button>
          ))}
          {actionsLoading && <span className="sub">Loading actions...</span>}
        </div>
      </div>

      {/* Warnings */}
      {p.warnings.length > 0 && (
        <div className="detail-section">
          <h2>Warnings</h2>
          <div className="warnings-row">
            {p.warnings.map(w => <span key={w} className="warning-tag">{w}</span>)}
          </div>
        </div>
      )}

      {/* Usage windows */}
      {agg && agg.windows.length > 0 && (
        <div className="detail-section">
          <h2>Usage Windows</h2>
          <div className="window-row">
            {agg.windows.map(win => (
              <div key={win.key} className="window-chip">
                <span className="sub">{win.key}</span>
                <strong>{formatCompactCount(win.totalEvents)}</strong>
                <span className="sub">{formatCurrency(win.totalCostUsd)} -- {formatCount(win.errorCount)} fail</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Features */}
      {features.length > 0 && (
        <div className="detail-section">
          <h2>Features ({features.length})</h2>
          <div className="feature-grid">
            {features.map(f => {
              const fw = metricForTimeframe(f.windows, settings.timeframe)
              return (
                <div key={f.featureName} className="feature-chip">
                  <div className="feature-chip__head">
                    <strong>{f.featureName}</strong>
                    <span className="sub">{formatCompactCount(fw.totalEvents)} in {settings.timeframe}</span>
                  </div>
                  <div className="feature-chip__stats">
                    <span>Spend: {formatCurrency(fw.totalCostUsd)}</span>
                    <span>Errors: {formatCount(fw.errorCount)}</span>
                    <span>Peak: {formatHour(f.peakHour)}</span>
                    <span>Last: {formatShortDateTime(f.lastSeenAt)}</span>
                  </div>
                  {f.topEvents.length > 0 && (
                    <div className="tech-row" style={{ marginTop: '6px' }}>
                      {f.topEvents.slice(0, 4).map(ev => (
                        <span key={ev.name} className="tech-tag">{ev.name}: {ev.count}</span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Code health: extensions */}
      <div className="detail-section">
        <h2>File Mix</h2>
        <div className="extension-list">
          {p.stats.topExtensions.map(([ext, count]) => (
            <div key={ext} className="extension-row">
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

      {/* Telemetry setup */}
      <div className="detail-section">
        <div className="detail-section__head">
          <h2>Telemetry Setup</h2>
          <div className="actions">
            {SOURCE_ADAPTER_OPTIONS.map(opt => (
              <button key={opt.value} className="act-btn" onClick={() => {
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
              }}>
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
                  <button className="act-btn" onClick={() => updateTelemetryConfig(c => { c.eventSources.splice(idx, 1) })}>Remove</button>
                </div>
                <div className="form-row">
                  <label className="field"><span className="sub">Label</span><input value={source.label} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].label = e.target.value })} /></label>
                  <label className="field"><span className="sub">File path</span><input value={source.path} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].path = e.target.value })} /></label>
                </div>
                <div className="mapping-row">
                  {(Object.keys(source.fieldMap) as (keyof TelemetryFieldMap)[]).map(key => (
                    <label key={key} className="field"><span className="sub">{key}</span><input value={source.fieldMap[key]} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].fieldMap[key] = e.target.value })} /></label>
                  ))}
                </div>
                <label className="toggle">
                  <input type="checkbox" checked={source.enabled} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].enabled = e.target.checked })} />
                  <span>Enabled</span>
                </label>
              </div>
            ))}

            {/* Provider import */}
            <div className="form-row" style={{ marginTop: '12px' }}>
              <label className="field">
                <span className="sub">Provider import</span>
                <select value={providerChoice} onChange={e => useStore.setState({ providerChoice: e.target.value })}>
                  {PROVIDER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
              <label className="act-btn" style={{ alignSelf: 'end', cursor: 'pointer' }}>
                {importingProvider ? 'Importing...' : 'Choose file'}
                <input type="file" accept=".jsonl,.json,.csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) importProviderFile(f); e.target.value = '' }} />
              </label>
            </div>

            {(telemetryConfig?.providerImports ?? []).length > 0 && (
              <div style={{ marginTop: '8px' }}>
                {telemetryConfig!.providerImports.map(imp => (
                  <div key={imp.id} className="stat-chip" style={{ marginBottom: '4px' }}>
                    <strong>{imp.label}</strong> -- {imp.fileName} ({formatCount(imp.totalRows)} rows)
                  </div>
                ))}
              </div>
            )}

            <label className="field" style={{ marginTop: '12px' }}>
              <span className="sub">Notes</span>
              <textarea rows={3} value={telemetryConfig?.notes ?? ''} onChange={e => updateTelemetryConfig(c => { c.notes = e.target.value })} />
            </label>

            <div className="actions" style={{ marginTop: '12px' }}>
              <button className="act-btn primary" onClick={saveTelemetrySetup} disabled={telemetrySaving}>
                {telemetrySaving ? 'Saving...' : 'Save telemetry setup'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
