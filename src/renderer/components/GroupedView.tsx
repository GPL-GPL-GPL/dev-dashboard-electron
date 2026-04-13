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
  const setMaster = useStore(s => s.setMaster)
  const toggleGroupCollapsed = useStore(s => s.toggleGroupCollapsed)
  const toggleTracked = useStore(s => s.toggleTracked)

  const [dragSlug, setDragSlug] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [newGroupName, setNewGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const editRef = useRef<HTMLInputElement>(null)

  const groups = settings.groups
  const trackedSet = new Set(settings.trackedSlugs)

  // Slugs already placed in a group
  const groupedSlugs = new Set(groups.flatMap(g => g.projectSlugs))

  // Entries by slug for quick lookup
  const entryBySlug = new Map(entries.map(e => [e.project.slug, e]))

  // Ungrouped entries = not in any group
  const ungrouped = entries.filter(e => !groupedSlugs.has(e.project.slug))

  // Drag handlers
  const onDragStart = useCallback((slug: string) => {
    setDragSlug(slug)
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

  const onDragLeave = useCallback(() => {
    setDropTarget(null)
  }, [])

  const onDrop = useCallback((e: React.DragEvent, groupId: string | null) => {
    e.preventDefault()
    if (dragSlug) {
      moveToGroup(dragSlug, groupId)
    }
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
    const isMaster = inGroup?.masterSlug === p.slug
    const isDragging = dragSlug === p.slug

    return (
      <div
        key={p.slug}
        className={`card ${hasWarnings ? 'has-warnings' : ''} ${isDragging ? 'card--dragging' : ''} ${isMaster ? 'card--master' : ''} ${!isTracked && trackedSet.size > 0 ? 'card--untracked' : ''}`}
        draggable
        onDragStart={() => onDragStart(p.slug)}
        onDragEnd={onDragEnd}
        onClick={() => openProjectBySlug(p.slug)}
      >
        {/* Tracking + master controls */}
        <div className="card-controls" onClick={e => e.stopPropagation()}>
          <button
            className={`control-btn ${isTracked ? 'control-btn--active' : ''}`}
            data-tip={isTracked
              ? 'TRACKED: This project is marked for active tracking. It will always be visible and prioritized in your dashboard. Click to untrack.'
              : 'UNTRACKED: This project is not being actively tracked. Click to mark it as tracked -- tracked projects stay visible and get priority in your workflow.'}
            onClick={() => toggleTracked(p.slug)}
          >
            {isTracked ? 'Tracked' : 'Track'}
          </button>
          {inGroup && (
            <button
              className={`control-btn ${isMaster ? 'control-btn--master' : ''}`}
              data-tip={isMaster
                ? 'MASTER PROJECT: This is the current/canonical version within this group. Other projects in this group are older versions or variants. Click to unset as master.'
                : 'Click to designate this as the MASTER project for this group. The master is the current, canonical version -- other projects in the group are treated as older versions or variants of this one.'}
              onClick={() => setMaster(inGroup.id, isMaster ? null : p.slug)}
            >
              {isMaster ? 'Master' : 'Set master'}
            </button>
          )}
          <span className="drag-handle" data-tip="Drag this card to move it into a group, out of a group, or between groups. Drop it on a group header or on the 'Ungrouped' section.">
            &#x2630;
          </span>
        </div>

        <div className="card-head">
          <div className="card-title">
            <span className={`status-dot ${p.status}`} data-tip={TIPS.statusDot(p.status)} />
            {isMaster && <span className="master-badge" data-tip="This is the master (canonical) version within its group.">M</span>}
            {p.name}
          </div>
          <div className="card-badges">
            {isTracked && <span className="tracked-badge" data-tip="This project is actively tracked. It will always appear in your dashboard and gets auto-updated during refresh.">tracked</span>}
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
            <span className="analytics-chip analytics-chip--accent" data-tip={TIPS.analyticsEvents(formatCompactCount(w.totalEvents), settings.timeframe)}>
              {formatCompactCount(w.totalEvents)} events
            </span>
            {w.totalCostUsd > 0 && (
              <span className="analytics-chip analytics-chip--blue" data-tip={TIPS.analyticsSpend(formatCurrency(w.totalCostUsd), settings.timeframe)}>
                {formatCurrency(w.totalCostUsd)}
              </span>
            )}
            {w.errorCount > 0 && (
              <span className="analytics-chip analytics-chip--red" data-tip={TIPS.analyticsFailures(formatCount(w.errorCount), settings.timeframe)}>
                {formatCount(w.errorCount)} failures
              </span>
            )}
          </div>
        )}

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
        <input
          className="group-name-input"
          type="text"
          placeholder="New group name..."
          value={newGroupName}
          data-tip="Type a name and click 'Create Group' to make a new group. Groups let you organize related projects together -- for example, all versions of the same app, or all projects for a client. You can then drag project cards into the group."
          data-tip-below=""
          data-tip-left=""
          onChange={e => setNewGroupName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleCreateGroup() }}
        />
        <button
          className="act-btn primary"
          data-tip="Creates a new empty group with the name you typed. After creating it, drag project cards into the group to organize them. You can rename or delete groups later."
          disabled={!newGroupName.trim()}
          onClick={handleCreateGroup}
        >
          Create Group
        </button>
      </div>

      {/* Groups */}
      {groups.map(group => {
        const groupEntries = group.projectSlugs
          .map(s => entryBySlug.get(s))
          .filter((e): e is QueueEntry => e != null)
        const masterEntry = group.masterSlug ? entryBySlug.get(group.masterSlug) : null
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
                  data-tip={group.collapsed ? 'Click to expand this group and show all its project cards.' : 'Click to collapse this group and hide the project cards. The group header stays visible.'}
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
                  <h2
                    className="group-name"
                    data-tip={`Group: "${group.name}"\n\nDrag project cards here to add them to this group. Groups help you organize related projects -- for example, multiple versions of the same app, or projects that share a codebase.\n\n${masterEntry ? `Master project: ${masterEntry.project.name}` : 'No master project set. Click "Set master" on a card to designate the canonical version.'}\n\n${groupEntries.length} project${groupEntries.length === 1 ? '' : 's'} in this group.`}
                    onDoubleClick={() => setEditingGroupId(group.id)}
                  >
                    {group.name}
                  </h2>
                )}
                <span className="group-count" data-tip={`This group contains ${groupEntries.length} project${groupEntries.length === 1 ? '' : 's'}. ${masterEntry ? `The master project is "${masterEntry.project.name}".` : 'No master project has been designated yet.'}`}>
                  {groupEntries.length} project{groupEntries.length === 1 ? '' : 's'}
                  {masterEntry && <> -- master: <strong>{masterEntry.project.name}</strong></>}
                </span>
              </div>
              <div className="group-header__right">
                <button
                  className="act-btn"
                  data-tip="Rename this group. Double-click the group name to rename it inline."
                  onClick={() => setEditingGroupId(group.id)}
                >
                  Rename
                </button>
                <button
                  className="act-btn"
                  data-tip="Delete this group. The projects inside will return to the 'Ungrouped' section below. No project data is lost -- only the grouping is removed."
                  onClick={() => deleteGroup(group.id)}
                >
                  Delete
                </button>
              </div>
            </div>

            {!group.collapsed && (
              <div className="grid">
                {groupEntries.length === 0 ? (
                  <div className="group-empty" data-tip="This group is empty. Drag project cards from the 'Ungrouped' section or from other groups to add them here.">
                    Drag projects here
                  </div>
                ) : (
                  groupEntries.map(entry => renderCard(entry, group))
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
            <h2
              className="group-name"
              data-tip="Projects that have not been placed into any group appear here. Drag them into a group above to organize them. You can also leave them here -- ungrouped projects still show up in the dashboard and can be tracked independently."
            >
              Ungrouped
            </h2>
            <span className="group-count">{ungrouped.length} project{ungrouped.length === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div className="grid">
          {ungrouped.map(entry => renderCard(entry, null))}
        </div>
      </div>
    </div>
  )
}
