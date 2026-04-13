import { useStore } from '@/state/store'
import {
  PROJECT_TABS,
  TIMEFRAME_OPTIONS,
  SOURCE_ADAPTER_OPTIONS,
  PROVIDER_OPTIONS,
  metricForTimeframe,
  metricWhyThisMatters,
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
import type { ProjectTab, TelemetryFieldMap } from '@shared/types'

export default function ProjectWorkspace() {
  const {
    selectedProject, selectedAggregate, settings, actions, actionsLoading,
    actionBusyKey, telemetryConfig, telemetryLoading, telemetrySaving,
    importingProvider, providerChoice,
    returnToOverview, updateSettings, triggerAction, updateTelemetryConfig,
    saveTelemetrySetup, importProviderFile
  } = useStore()

  const featureAnalytics = useStore(s => s.featureAnalytics)

  if (!selectedProject) return null

  const selectedFeatures = featureAnalytics.filter(f => f.projectSlug === selectedProject.slug)
    .sort((a, b) => b.recentEvents - a.recentEvents || b.totalCostUsd - a.totalCostUsd)
  const selectedWindow = metricForTimeframe(selectedAggregate?.windows ?? [], settings.timeframe)
  const selectedReliabilityHotspots = selectedFeatures
    .filter(f => metricForTimeframe(f.windows, settings.timeframe).errorCount > 0)
    .sort((a, b) => metricForTimeframe(b.windows, settings.timeframe).errorCount - metricForTimeframe(a.windows, settings.timeframe).errorCount)
  const extensionMax = Math.max(...(selectedProject.stats.topExtensions.map(([, c]) => c) ?? [1]))

  return (
    <div className="page-stack">
      <button className="back-link" onClick={returnToOverview}>Back to Portfolio</button>

      {/* Hero */}
      <section className="content-panel project-hero">
        <div className="section-header">
          <div>
            <h1>{selectedProject.name}</h1>
            <p>{selectedProject.description || 'No description was discovered for this project yet.'}</p>
            <div className="project-hero__chips">
              <span className={`status-chip status-chip--${selectedProject.status}`}>{selectedProject.status}</span>
              <span className="status-chip">{telemetryLabel(selectedAggregate)}</span>
              <span className="status-chip">{selectedProject.attention > 0 ? `${selectedProject.attention} signals` : 'Code health calm'}</span>
              <span className="status-chip">{selectedAggregate?.featureCount ?? 0} features</span>
            </div>
          </div>
          <div className="hero-note">
            <span>Why this matters</span>
            <p>{selectedAggregate?.telemetryState === 'active'
              ? 'This project is being ranked with real usage, reliability, and spend signals.'
              : selectedAggregate?.telemetryState === 'configured'
                ? 'A source is configured, but the dashboard has not parsed usable events yet.'
                : 'This project is still relying mostly on scanner and code-health signals.'}</p>
          </div>
        </div>

        <div className="summary-grid">
          <article className="summary-card"><span>{TIMEFRAME_OPTIONS.find(o => o.value === settings.timeframe)?.label} usage</span><strong>{formatCompactCount(selectedWindow.totalEvents)}</strong></article>
          <article className="summary-card"><span>{TIMEFRAME_OPTIONS.find(o => o.value === settings.timeframe)?.label} spend</span><strong>{formatCurrency(selectedWindow.totalCostUsd)}</strong></article>
          <article className="summary-card"><span>Reliability rate</span><strong>{formatPercent(reliabilityRate(selectedAggregate, settings.timeframe))}</strong></article>
          <article className="summary-card"><span>Peak usage</span><strong>{peakUsageLabel(selectedAggregate)}</strong></article>
          <article className="summary-card"><span>Dirty files</span><strong>{formatCount(selectedProject.git.dirtyFiles)}</strong></article>
          <article className="summary-card"><span>Last commit</span><strong>{commitSummary(selectedProject)}</strong></article>
        </div>

        <section className="hero-actions">
          <div className="section-header section-header--tight">
            <div><h2>Next Actions</h2><p>Explicit local actions only.</p></div>
            <span>{actionsLoading ? 'Loading...' : actions.length}</span>
          </div>
          <div className="action-grid">
            {actions.map(action => (
              <button
                key={action.actionId}
                className={`action-button ${action.accent ? 'action-button--primary' : ''}`}
                disabled={!action.enabled || Boolean(actionBusyKey)}
                onClick={() => triggerAction(selectedProject.slug, action.actionId)}
              >
                <strong>{actionBusyKey === `${selectedProject.slug}:${action.actionId}` ? 'Working...' : action.label}</strong>
                <span>{action.note || 'Ready from the local action registry.'}</span>
              </button>
            ))}
          </div>
        </section>
      </section>

      {/* Tabs */}
      <div className="tab-bar">
        {PROJECT_TABS.map(tab => (
          <button key={tab.value} className={settings.projectTab === tab.value ? 'active' : ''} onClick={() => updateSettings({ projectTab: tab.value as ProjectTab })}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {settings.projectTab === 'pulse' && (
        <>
          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Project Pulse</h2><p>Product behavior first, code health second.</p></div></div>
            <div className="detail-grid">
              <article className="detail-card"><span>Top feature</span><strong>{selectedFeatures[0]?.featureName || selectedAggregate?.topFeature || 'No feature data yet'}</strong></article>
              <article className="detail-card"><span>Top event</span><strong>{selectedAggregate?.topEvent || 'No event data yet'}</strong></article>
              <article className="detail-card"><span>Last seen</span><strong>{formatShortDateTime(selectedAggregate?.lastSeenAt || null)}</strong></article>
              <article className="detail-card"><span>Tracked activity days</span><strong>{formatCount(selectedWindow.activeDays)}</strong></article>
            </div>
          </section>

          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Usage Windows</h2><p>Read scale, spread, and error pressure together.</p></div></div>
            <div className="window-grid">
              {(selectedAggregate?.windows ?? []).map(w => (
                <article key={w.key} className="window-card">
                  <span>{w.key}</span>
                  <strong>{formatCompactCount(w.totalEvents)} events</strong>
                  <p>{formatCurrency(w.totalCostUsd)} spend</p>
                  <p>{formatCount(w.errorCount)} failures</p>
                </article>
              ))}
            </div>
          </section>

          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Operating Context</h2></div></div>
            <div className="detail-grid">
              {selectedProject.localUrl && <article className="detail-card"><span>Local URL</span><strong>{selectedProject.localUrl}</strong></article>}
              {selectedProject.deploy && <article className="detail-card"><span>Live URL</span><strong>{selectedProject.deploy.url}</strong></article>}
              {selectedProject.git.originUrl && <article className="detail-card"><span>Origin</span><strong>{selectedProject.git.originUrl}</strong></article>}
              <article className="detail-card"><span>Branch</span><strong>{selectedProject.git.branch || 'Unavailable'}</strong></article>
            </div>
            {selectedProject.notes && <article className="detail-card detail-card--wide"><span>Notes</span><strong>{selectedProject.notes}</strong></article>}
          </section>
        </>
      )}

      {settings.projectTab === 'features' && (
        <section className="content-panel content-panel--dense">
          <div className="section-header"><div><h2>Feature Usage</h2><p>Feature-first analytics: what is actually getting used.</p></div></div>
          {selectedFeatures.length > 0 ? (
            <div className="feature-stack">
              {selectedFeatures.map(f => {
                const fw = metricForTimeframe(f.windows, settings.timeframe)
                return (
                  <article key={f.featureName} className="feature-card">
                    <div className="feature-card__header">
                      <div><h3>{f.featureName}</h3><p>{f.dominantEvent || 'No dominant event recorded'}</p></div>
                      <span>{formatCompactCount(fw.totalEvents)} in {settings.timeframe}</span>
                    </div>
                    <div className="feature-card__metrics">
                      <span><strong>Spend</strong> {formatCurrency(fw.totalCostUsd)}</span>
                      <span><strong>Errors</strong> {formatCount(fw.errorCount)}</span>
                      <span><strong>Peak</strong> {formatHour(f.peakHour)}</span>
                      <span><strong>Last seen</strong> {formatShortDateTime(f.lastSeenAt)}</span>
                    </div>
                    <div className="tag-list">{f.topEvents.map(ev => <span key={ev.name}>{ev.name}: {formatCount(ev.count)}</span>)}</div>
                  </article>
                )
              })}
            </div>
          ) : (
            <section className="empty-state"><h2>No feature telemetry yet</h2><p>Add a JSONL source in Details and refresh.</p></section>
          )}
        </section>
      )}

      {settings.projectTab === 'reliability' && (
        <>
          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Reliability</h2><p>{metricWhyThisMatters('reliability')}</p></div></div>
            <div className="detail-grid">
              <article className="detail-card"><span>Failures</span><strong>{formatCount(selectedWindow.errorCount)}</strong></article>
              <article className="detail-card"><span>Error rate</span><strong>{formatPercent(reliabilityRate(selectedAggregate, settings.timeframe))}</strong></article>
              <article className="detail-card"><span>Hotspot features</span><strong>{formatCount(selectedReliabilityHotspots.length)}</strong></article>
              <article className="detail-card"><span>Telemetry state</span><strong>{telemetryLabel(selectedAggregate)}</strong></article>
            </div>
          </section>
          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Failure Hotspots</h2><p>Where this project is most likely to erode trust.</p></div></div>
            {selectedReliabilityHotspots.length > 0 ? (
              <div className="feature-stack">
                {selectedReliabilityHotspots.map(f => {
                  const fw = metricForTimeframe(f.windows, settings.timeframe)
                  return (
                    <article key={f.featureName} className="feature-card">
                      <div className="feature-card__header">
                        <div><h3>{f.featureName}</h3><p>{f.dominantEvent}</p></div>
                        <span>{formatCount(fw.errorCount)} failures</span>
                      </div>
                      <div className="feature-card__metrics">
                        <span><strong>Usage</strong> {formatCompactCount(fw.totalEvents)}</span>
                        <span><strong>Spend</strong> {formatCurrency(fw.totalCostUsd)}</span>
                        <span><strong>Peak</strong> {formatHour(f.peakHour)}</span>
                        <span><strong>Last seen</strong> {formatShortDateTime(f.lastSeenAt)}</span>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <section className="empty-state"><h2>No failure hotspots in this window</h2></section>
            )}
          </section>
        </>
      )}

      {settings.projectTab === 'codeHealth' && (
        <>
          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Code Health</h2><p>{metricWhyThisMatters('health')}</p></div></div>
            {selectedProject.warnings.length > 0 ? (
              <ul className="warning-list">{selectedProject.warnings.map(w => <li key={w}>{w}</li>)}</ul>
            ) : (
              <p className="empty-copy">No active scanner warnings were generated for this repository.</p>
            )}
            <div className="detail-grid">
              <article className="detail-card"><span>Commit message</span><strong>{selectedProject.git.commitMsg || 'No commit message captured'}</strong></article>
              <article className="detail-card"><span>Last commit date</span><strong>{formatDate(selectedProject.git.commitDate) || 'No commit history'}</strong></article>
              <article className="detail-card"><span>Branch context</span><strong>{selectedProject.git.branch || 'No branch reported'}</strong></article>
              <article className="detail-card"><span>Repo source</span><strong>{selectedProject.source}</strong></article>
              <article className="detail-card"><span>Total files</span><strong>{formatCount(selectedProject.stats.totalFiles)}</strong></article>
              <article className="detail-card"><span>Commit count</span><strong>{formatCount(selectedProject.git.commitCount)}</strong></article>
            </div>
          </section>
          <section className="content-panel content-panel--dense">
            <div className="section-header"><div><h2>Tech and File Mix</h2></div></div>
            <div className="tag-list">{selectedProject.tech.map(t => <span key={t}>{t}</span>)}</div>
            <div className="extension-list" style={{ marginTop: '0.8rem' }}>
              {selectedProject.stats.topExtensions.map(([ext, count]) => (
                <div key={ext} className="extension-row">
                  <div className="extension-row__copy"><strong>{ext || 'none'}</strong><span>{formatCount(count)} files</span></div>
                  <div className="extension-row__bar"><span style={{ width: `${Math.max((count / extensionMax) * 100, 8)}%` }} /></div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {settings.projectTab === 'details' && (
        <section className="content-panel content-panel--dense">
          <div className="section-header"><div><h2>Telemetry Setup</h2><p>Point the dashboard at local JSONL logs or import provider usage files.</p></div></div>

          {telemetryLoading ? <p className="empty-copy">Loading telemetry configuration...</p> : (
            <>
              {/* Event Sources */}
              <div className="section-header section-header--tight" style={{ marginTop: '0.8rem' }}>
                <div><h3>Event Sources</h3></div>
                <div className="source-toolbar">
                  {SOURCE_ADAPTER_OPTIONS.map(opt => (
                    <button key={opt.value} className="toolbar__button" onClick={() => {
                      updateTelemetryConfig(c => {
                        const idx = c.eventSources.length + 1
                        c.eventSources.push({
                          id: `${selectedProject.slug}-source-${idx}`,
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

              {telemetryConfig?.eventSources.map((source, idx) => (
                <div key={source.id} className="source-card" style={{ marginBottom: '0.75rem' }}>
                  <div className="source-card__header">
                    <div><h3>{source.label}</h3><p>{source.adapter}</p></div>
                    <button className="toolbar__button" onClick={() => updateTelemetryConfig(c => { c.eventSources.splice(idx, 1) })}>Remove</button>
                  </div>
                  <div className="form-grid">
                    <label className="field-block"><span>Label</span><input value={source.label} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].label = e.target.value })} /></label>
                    <label className="field-block"><span>File path</span><input value={source.path} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].path = e.target.value })} /></label>
                    <label className="field-block field-block--wide"><span>Description</span><input value={source.description} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].description = e.target.value })} /></label>
                  </div>
                  <div className="mapping-grid">
                    {(Object.keys(source.fieldMap) as (keyof TelemetryFieldMap)[]).map(key => (
                      <label key={key} className="field-block"><span>{key}</span><input value={source.fieldMap[key]} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].fieldMap[key] = e.target.value })} /></label>
                    ))}
                  </div>
                  <div className="toggle-row">
                    <input type="checkbox" checked={source.enabled} onChange={e => updateTelemetryConfig(c => { c.eventSources[idx].enabled = e.target.checked })} />
                    <span>Enabled</span>
                  </div>
                </div>
              ))}

              {/* Provider Import */}
              <div className="section-header section-header--tight" style={{ marginTop: '1rem' }}>
                <div><h3>Provider Import</h3><p>Drop in a usage export from a model provider.</p></div>
              </div>
              <div className="provider-toolbar">
                <label className="field-block">
                  <span>Provider</span>
                  <select value={providerChoice} onChange={e => useStore.setState({ providerChoice: e.target.value })}>
                    {PROVIDER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>
                <label className="toolbar__button">
                  {importingProvider ? 'Importing...' : 'Choose file'}
                  <input type="file" accept=".jsonl,.json,.csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) importProviderFile(f); e.target.value = '' }} />
                </label>
              </div>

              {(telemetryConfig?.providerImports ?? []).length > 0 && (
                <div className="source-stack" style={{ marginTop: '0.75rem' }}>
                  {telemetryConfig!.providerImports.map(imp => (
                    <div key={imp.id} className="source-card">
                      <div className="source-card__header"><div><h3>{imp.label}</h3><p>{imp.fileName} ({formatCount(imp.totalRows)} rows)</p></div></div>
                    </div>
                  ))}
                </div>
              )}

              {/* Notes */}
              <label className="field-block" style={{ marginTop: '0.75rem' }}>
                <span>Telemetry notes</span>
                <textarea rows={3} value={telemetryConfig?.notes ?? ''} onChange={e => updateTelemetryConfig(c => { c.notes = e.target.value })} />
              </label>

              <div className="save-row" style={{ marginTop: '0.75rem' }}>
                <button className="toolbar__button toolbar__button--primary" onClick={saveTelemetrySetup} disabled={telemetrySaving}>
                  {telemetrySaving ? 'Saving...' : 'Save telemetry setup'}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}
