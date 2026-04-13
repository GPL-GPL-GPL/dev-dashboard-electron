import { useStore } from '@/state/store'
import type { HelpSection } from '@/lib/workbench'

interface Props {
  sections: HelpSection[]
}

export default function HelpDrawer({ sections }: Props) {
  return (
    <div className="help-overlay" onClick={() => useStore.setState({ helpOpen: false })}>
      <div className="help-drawer" onClick={e => e.stopPropagation()}>
        <h2>Dev Dashboard</h2>
        {sections.map(s => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </section>
        ))}
        <section>
          <h3>Keyboard shortcuts</h3>
          <p>Ctrl+K -- Command palette</p>
          <p>Ctrl+R -- Refresh portfolio</p>
          <p>/ -- Focus search</p>
          <p>Escape -- Close panel or return to overview</p>
        </section>
      </div>
    </div>
  )
}
