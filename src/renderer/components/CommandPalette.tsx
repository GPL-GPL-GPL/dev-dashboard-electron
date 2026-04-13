import { useEffect, useRef, useCallback, useState } from 'react'
import { useStore } from '@/state/store'
import { buildQueueEntries, filterEntries, sortEntries } from '@/lib/workbench'
import { TIPS } from '@/lib/tips'

export default function CommandPalette() {
  const {
    allProjects, projectAnalytics, featureAnalytics, settings,
    openProjectBySlug
  } = useStore()

  const [query, setQuery] = useState('')
  const [activeSlug, setActiveSlug] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const entries = buildQueueEntries(allProjects, projectAnalytics, featureAnalytics)
  const filtered = filterEntries(entries, 'all', query, settings.timeframe)
  const sorted = sortEntries(filtered, 'name', settings.timeframe)
  const results = sorted.map(e => e.project).slice(0, 12)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (results.length > 0 && !results.some(p => p.slug === activeSlug)) {
      setActiveSlug(results[0].slug)
    }
  }, [results, activeSlug])

  const close = useCallback(() => {
    useStore.setState({ paletteOpen: false })
  }, [])

  const select = useCallback((slug: string) => {
    close()
    openProjectBySlug(slug)
  }, [close, openProjectBySlug])

  const handleKeydown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { close(); return }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const idx = Math.max(0, results.findIndex(p => p.slug === activeSlug))
      setActiveSlug(results[(idx + 1) % results.length]?.slug ?? '')
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const idx = Math.max(0, results.findIndex(p => p.slug === activeSlug))
      setActiveSlug(results[(idx - 1 + results.length) % results.length]?.slug ?? '')
    }
    if (e.key === 'Enter') {
      const p = results.find(p => p.slug === activeSlug)
      if (p) select(p.slug)
    }
  }, [results, activeSlug, close, select])

  return (
    <div className="palette-overlay" onClick={close}>
      <div className="palette" data-tip={TIPS.commandPalette} data-tip-below="" onClick={e => e.stopPropagation()} onKeyDown={handleKeydown}>
        <input
          ref={inputRef}
          type="text"
          placeholder="Type a project name to jump to it... (arrow keys to navigate, Enter to open)"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <div className="palette__list">
          {results.map(p => (
            <div
              key={p.slug}
              className={`palette__item ${p.slug === activeSlug ? 'palette__item--active' : ''}`}
              onClick={() => select(p.slug)}
              onMouseEnter={() => setActiveSlug(p.slug)}
            >
              <strong>{p.name}</strong>
              <span>{p.category} -- {p.tech.slice(0, 3).join(', ') || 'No tech detected'}</span>
            </div>
          ))}
          {results.length === 0 && <div className="palette__item"><span>No matching projects</span></div>}
        </div>
      </div>
    </div>
  )
}
