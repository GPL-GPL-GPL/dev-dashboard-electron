import { useState, useCallback, useRef } from 'react'
import { useStore } from '@/state/store'
import { metricForTimeframe } from '@/lib/workbench'
import { formatCompactCount, formatCurrency, formatCount } from '@/lib/format'
import { TIPS } from '@/lib/tips'
import type { QueueEntry } from '@/lib/workbench'
import type { ProjectGroup } from '@shared/types'

interface Props {
  entries: QueueEntry[]
}

export default function GroupedView({ entries }: Props) {
  const { settings, actionBusyKey, triggerAction } = useStore()
  const openProjectBySlug = useStore(s => s.openProjectBySlug)
  const shellState = useStore(s => s.shellState)
  const createGroup = useStore(s => s.createGroup)
  const renameGroup = useStore(s => s.renameGroup)
  const deleteGroup = useStore(s => s.deleteGroup)
  const moveToGroup = useStore(s => s.moveToGroup)
  const toggleInactive = useStore(s => s.toggleInactive)
  const toggleHideInactive = useStore(s => s.toggleHideInactive)
  const toggleGroupCollapsed = useStore(s => s.toggleGroupCollapsed)
  const toggleTracked = useStore(s => s.toggleTracked)

  const [dragSlug, setDragSlug] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [newGroupName, setNewGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const editRef = useRef<HTMLInputElement>(null)

  const groups = settings.groups
  const trackedSet = new Set(settings.trackedSlugs)
  const groupedSlugs = new Set(groups.flatMap(g => g.projectSlugs))
  const entryBySlug = new Map(entries.map(e => [e.project.slug, e]))
  const ungrouped = entries.filter(e => !groupedSlugs.has(e.project.slug))

  const onDragStart = useCallback((e: React.DragEvent, slug: string) => {
    setDragSlug(slug)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', slug)
  }, [])

  const onDragEnd = useCallback(() => {
    setDragSlug(null)
    setDropTarget(null)
  }, [])

  const onDragOver = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDropTarget(targetId)
  }, [])

  const onDragLeave = useCallback((e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    setDropTarget(null)
  }, [])

  const onDrop = useCallback((e: React.DragEvent, groupId: string | null) => {
    e.preventDefault()
    const slug = dragSlug || e.dataTransfer.getData('text/plain')
    if (slug) moveToGroup(slug, groupId)
    setDragSlug(null)
    setDropTarget(null)
  }, [dragSlug, moveToGroup])

  const handleCreateGroup = useCallback(() => {
    const name = newGroupName.trim()
    if (!name) return
    createGroup(name)
    setNewGroupName('')
  }, [newGroupName, createGroup])

  const renderCard = (entry: QueueEntry, inGroup: ProjectGroup | null) => {
    const { project: p, aggregate: agg } = entry
    const g = p.git
    const hasWarnings = p.warnings.length > 0
    const w = metricForTimeframe(agg?.windows ?? [], settings.timeframe)
    const hasAnalytics = agg && agg.telemetryState === 'active'
    const isTracked = trackedSet.has(p.slug)
    const isInactive = inGroup?.inactiveSlugs?.includes(p.slug) ?? false
    const isDragging = dragSlug === p.slug

    return (
      <div
        key={p.slug}
        className={`card ${hasWarnings ? 'has-warnings' : ''} ${isDragging ? 'card--dragging' : ''} ${isInactive ? 'card--inactive' : ''} ${!isTracked && trackedSet.size > 0 ? 'card--untracked' : ''}`}
        draggable
        onDragStart={e => onDragStart(e, p.slug)}
        onDragEnd={onDragEnd}
      >
        {/* Role bar -- big, clear, always visible */}
        <div className="card-role-bar" onClick={e => e.stopPropagation()}>
          <div className="card-role-bar__left">
            <button
              className={`role-toggle ${isTracked ? 'role-toggle--tracked' : 'role-toggle--untracked'}`}
              data-tip={isTracked
                ? 'ACTIVELY TRACKED -- this project gets priority visibility. Click to stop tracking.'
                : 'NOT TRACKED -- click to start tracking this project. Tracked projects stay visible and untracked ones fade out.'}
              onClick={() => toggleTracked(p.slug)}
            >
              <span className="role-toggle__dot" />
              {isTracked ? 'Tracked' : 'Not tracked'}
            </button>
            {inGroup && (
              <button
                className={`role-toggle ${isInactive ? 'role-toggle--inactive' : 'role-toggle--active'}`}
                data-tip={isInactive
                  ? 'INACTIVE -- this is a deprecated or archived version. Click to mark as active.'
                  : 'ACTIVE -- this project is current. Click to mark as inactive/deprecated.'}
                onClick={() => toggleInactive(inGroup.id, p.slug)}
              >
                <span className="role-toggle__dot" />
                {isInactive ? 'Inactive' : 'Active'}
              </button>
            )}
          </div>
          <span
            className="drag-handle"
            data-tip="Grab here and drag this card into a group, between groups, or back to Ungrouped."
          >
            &#x2630; drag
          </span>
        </div>

        {/* Card content -- clickable to open detail */}
        <div className="card-body" onClick={() => openProjectBySlug(p.slug)}>
          <div className="card-head">
            <div className="card-title">
              <span className={`status-dot ${p.status}`} data-tip={TIPS.statusDot(p.status)} />
              {isInactive && <span className="inactive-badge" data-tip="Deprecated or archived version in this group.">INACTIVE</span>}
              {p.name}
            </div>
            <div className="card-badges">
              {isTracked && <span className="tracked-badge">tracked</span>}
              <span className={`card-category cat-${p.category.toLowerCase().replace(/\s+/g, '-')}`} data-tip={TIPS.categoryBadge(p.category)} data-tip-right="">
                {p.category}
              </span>
            </div>
          </div>

          {p.description && <div className="card-desc">{p.description}</div>}

          {p.tech.length > 0 && (
            <div className="tech-row">
              {p.tech.slice(0, 5).map(t => (
                <span key={t} className="tech-tag" data-tip={TIPS.techTag(t)}>{t}</span>
              ))}
              {p.tech.length > 5 && <span className="tech-tag">+{p.tech.length - 5}</span>}
            </div>
          )}

          {g.isGit ? (
            <div className="git-row">
              <span className="git-branch" data-tip={TIPS.gitBranch(g.branch)}>{g.branch}</span>
              <span className="git-ago" data-tip={TIPS.gitCommitAgo(g.commitAgo)}>{g.commitAgo}</span>
              {g.dirtyFiles > 0 && <span className="git-dirty" data-tip={TIPS.gitDirty(g.dirtyFiles)}>{g.dirtyFiles} dirty</span>}
            </div>
          ) : (
            <div className="no-git" data-tip={TIPS.noGit}>No git repository</div>
          )}

          {hasAnalytics && (w.totalEvents > 0 || w.totalCostUsd > 0) && (
            <div className="analytics-row">
              <span className="analytics-chip analytics-chip--accent">{formatCompactCount(w.totalEvents)} events</span>
              {w.totalCostUsd > 0 && <span className="analytics-chip analytics-chip--blue">{formatCurrency(w.totalCostUsd)}</span>}
              {w.errorCount > 0 && <span className="analytics-chip analytics-chip--red">{formatCount(w.errorCount)} failures</span>}
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="actions" onClick={e => e.stopPropagation()}>
          {p.stats.exists !== false && shellState?.capabilityStatus?.editorAvailable && (
            <button className="act-btn primary" data-tip={TIPS.actionCode} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_code')}>Code</button>
          )}
          {p.stats.exists !== false && (
            <button className="act-btn" data-tip={TIPS.actionTerminal} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'open_terminal')}>Terminal</button>
          )}
          {p.devCommand && (
            <button className="act-btn" data-tip={TIPS.actionDev} disabled={Boolean(actionBusyKey)} onClick={() => triggerAction(p.slug, 'run_dev')}>Dev</button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="grouped-view">
      {/* Create group bar */}
      <div className="group-toolbar">
        <div className="group-toolbar__input-wrap">
          <input
            className="group-name-input"
            type="text"
            placeholder="Type a group name (e.g. 'Travel App Versions', 'Client Work')..."
            value={newGroupName}
            data-tip="Type a name for your new group, then press Enter or click the button. Groups let you organize related projects -- old versions alongside the current one, or projects that belong to the same product."
            data-tip-below=""
            data-tip-left=""
            onChange={e => setNewGroupName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleCreateGroup() }}
          />
          {!newGroupName.trim() && (
            <span className="group-toolbar__hint">Type a name above to create a new group</span>
          )}
        </div>
        <button
          className={`group-create-btn ${newGroupName.trim() ? 'group-create-btn--ready' : ''}`}
          data-tip={newGroupName.trim()
            ? `Click to create a group named "${newGroupName.trim()}". You can then drag project cards into it.`
            : 'Type a group name in the input field first. The button activates once you have a name.'}
          disabled={!newGroupName.trim()}
          onClick={handleCreateGroup}
        >
          {newGroupName.trim() ? `Create "${newGroupName.trim()}"` : 'Create Group'}
        </button>
      </div>

      {groups.length === 0 && (
        <div className="group-onboarding">
          <h3>No groups yet</h3>
          <p>Type a group name above and press Enter. Then drag project cards from below into your groups.</p>
          <p>Use groups to organize families of related projects. Mark deprecated versions as "Inactive" and toggle them hidden when you want a clean view.</p>
        </div>
      )}

      {/* Groups */}
      {groups.map(group => {
        const allGroupEntries = group.projectSlugs
          .map(s => entryBySlug.get(s))
          .filter((e): e is QueueEntry => e != null)
        const inactiveSet = new Set(group.inactiveSlugs ?? [])
        const inactiveCount = allGroupEntries.filter(e => inactiveSet.has(e.project.slug)).length
        const activeCount = allGroupEntries.length - inactiveCount
        const visibleEntries = group.hideInactive
          ? allGroupEntries.filter(e => !inactiveSet.has(e.project.slug))
          : allGroupEntries
        const isDropping = dropTarget === group.id

        return (
          <div
            key={group.id}
            className={`group-container ${isDropping ? 'group-container--drop-target' : ''}`}
            onDragOver={e => onDragOver(e, group.id)}
            onDragLeave={onDragLeave}
            onDrop={e => onDrop(e, group.id)}
          >
            <div className="group-header">
              <div className="group-header__left">
                <button
                  className="group-collapse-btn"
                  data-tip={group.collapsed ? 'Expand this group' : 'Collapse this group'}
                  onClick={() => toggleGroupCollapsed(group.id)}
                >
                  {group.collapsed ? '+' : '-'}
                </button>
                {editingGroupId === group.id ? (
                  <input
                    ref={editRef}
                    className="group-name-edit"
                    defaultValue={group.name}
                    autoFocus
                    onBlur={e => { renameGroup(group.id, e.target.value.trim() || group.name); setEditingGroupId(null) }}
                    onKeyDown={e => { if (e.key === 'Enter') { renameGroup(group.id, (e.target as HTMLInputElement).value.trim() || group.name); setEditingGroupId(null) } if (e.key === 'Escape') setEditingGroupId(null) }}
                  />
                ) : (
                  <h2 className="group-name" onDoubleClick={() => setEditingGroupId(group.id)}>
                    {group.name}
                  </h2>
                )}
                <span className="group-count">
                  {activeCount} active{inactiveCount > 0 ? `, ${inactiveCount} inactive` : ''}{' '}
                  ({allGroupEntries.length} total)
                </span>
                {inactiveCount > 0 && (
                  <button
                    className={`role-toggle role-toggle--hide-inactive ${group.hideInactive ? 'role-toggle--hiding' : ''}`}
                    data-tip={group.hideInactive
                      ? `${inactiveCount} inactive project${inactiveCount === 1 ? '' : 's'} hidden. Click to show them.`
                      : `Click to hide ${inactiveCount} inactive project${inactiveCount === 1 ? '' : 's'} in this group.`}
                    onClick={() => toggleHideInactive(group.id)}
                  >
                    <span className="role-toggle__dot" />
                    {group.hideInactive ? `Show ${inactiveCount} hidden` : 'Hide inactive'}
                  </button>
                )}
              </div>
              <div className="group-header__right">
                <button className="act-btn" onClick={() => setEditingGroupId(group.id)}>Rename</button>
                <button className="act-btn" data-tip="Delete this group. Projects return to Ungrouped -- nothing is lost." onClick={() => deleteGroup(group.id)}>Delete</button>
              </div>
            </div>

            {!group.collapsed && (
              <div className="grid">
                {visibleEntries.length === 0 ? (
                  <div className="group-empty">
                    {allGroupEntries.length === 0 ? (
                      <>
                        <strong>Empty group</strong>
                        <p>Drag project cards here from below to add them.</p>
                      </>
                    ) : (
                      <>
                        <strong>All projects hidden</strong>
                        <p>All {inactiveCount} project{inactiveCount === 1 ? '' : 's'} in this group {inactiveCount === 1 ? 'is' : 'are'} inactive and hidden.</p>
                      </>
                    )}
                  </div>
                ) : (
                  visibleEntries.map(entry => renderCard(entry, group))
                )}
              </div>
            )}
          </div>
        )
      })}

      {/* Ungrouped */}
      <div
        className={`group-container group-container--ungrouped ${dropTarget === '__ungrouped' ? 'group-container--drop-target' : ''}`}
        onDragOver={e => onDragOver(e, '__ungrouped')}
        onDragLeave={onDragLeave}
        onDrop={e => onDrop(e, null)}
      >
        <div className="group-header">
          <div className="group-header__left">
            <h2 className="group-name">Ungrouped</h2>
            <span className="group-count">{ungrouped.length} project{ungrouped.length === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div className="grid">
          {ungrouped.length === 0 ? (
            <div className="group-empty">
              <strong>All projects are in groups</strong>
              <p>Drag a card here to remove it from its group.</p>
            </div>
          ) : (
            ungrouped.map(entry => renderCard(entry, null))
          )}
        </div>
      </div>
    </div>
  )
}
