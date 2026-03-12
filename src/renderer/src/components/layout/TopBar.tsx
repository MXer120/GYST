import { Search } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'

export default function TopBar() {
  const { searchQuery, setSearch, activeView } = useProjectStore()

  const title = {
    all: 'All Projects',
    starred: 'Starred',
    archived: 'Archive',
    kanban: 'Kanban Board',
    resources: 'Resources',
    project: ''
  }[activeView.type]

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 16,
      padding: '0 32px', height: 56, flexShrink: 0,
      borderBottom: '1px solid var(--color-border)',
      background: 'var(--color-background)',
      WebkitAppRegion: 'drag',
    } as React.CSSProperties}>
      {title && (
        <h1 style={{
          fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)',
          WebkitAppRegion: 'no-drag',
        } as React.CSSProperties}>
          {title}
        </h1>
      )}
      <div style={{ marginLeft: 'auto', WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{
            position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
            color: 'var(--color-muted-foreground)',
          }} />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              paddingLeft: 32, paddingRight: 12,
              height: 32, width: 220, fontSize: 13,
              background: 'var(--color-input)',
              border: '1px solid var(--color-border)',
              borderRadius: 8, outline: 'none',
              color: 'var(--color-foreground)',
            }}
          />
        </div>
      </div>
    </div>
  )
}
