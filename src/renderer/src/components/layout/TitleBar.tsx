import { useState, useRef, useEffect } from 'react'
import { Plus, X, PanelLeft, PanelLeftClose } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'

function getTabLabel(view: { type: string; projectId?: string }, projects: { id: string; name: string }[]): string {
  switch (view.type) {
    case 'home': return 'Home'
    case 'all': return 'All Projects'
    case 'starred': return 'Starred'
    case 'archived': return 'Archive'
    case 'kanban': return 'Kanban Board'
    case 'tasks': return 'Tasks'
    case 'resources': return 'Resources'
    case 'settings': return 'Settings'
    case 'files': return 'Files'
    case 'logs': return 'Activity Log'
    case 'project': {
      const p = projects.find((pr) => pr.id === (view as { projectId: string }).projectId)
      return p ? p.name : 'Project'
    }
    default: return 'Tab'
  }
}

// macOS-style traffic light buttons
function TrafficLights() {
  const [hovered, setHovered] = useState(false)
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    window.electronAPI.windowIsMaximized().then(setMaximized)
    window.electronAPI.onMaximizedChange(setMaximized)
  }, [])

  const dotStyle = (color: string): React.CSSProperties => ({
    width: 12, height: 12, borderRadius: '50%', border: 'none', padding: 0,
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: hovered ? color : 'var(--color-muted)',
    transition: 'background 120ms ease',
    color: hovered ? 'rgba(0,0,0,0.55)' : 'transparent',
  })

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', gap: 7, alignItems: 'center', padding: '0 10px 0 12px',
        height: '100%', flexShrink: 0,
        WebkitAppRegion: 'no-drag',
      } as React.CSSProperties}
    >
      {/* Close */}
      <button onClick={() => window.electronAPI.windowClose()} style={dotStyle('#ff5f57')}>
        <svg width="7" height="7" viewBox="0 0 7 7">
          <line x1="1" y1="1" x2="6" y2="6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="6" y1="1" x2="1" y2="6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </button>
      {/* Minimize */}
      <button onClick={() => window.electronAPI.windowMinimize()} style={dotStyle('#ffbd2e')}>
        <svg width="7" height="7" viewBox="0 0 7 7">
          <line x1="1" y1="3.5" x2="6" y2="3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </button>
      {/* Maximize / Restore */}
      <button onClick={() => window.electronAPI.windowMaximize()} style={dotStyle('#28c840')}>
        {maximized ? (
          <svg width="7" height="7" viewBox="0 0 7 7">
            <polyline points="4.5,1 4.5,2.5 6,2.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="2.5,6 2.5,4.5 1,4.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="7" height="7" viewBox="0 0 7 7">
            <polyline points="1,4 1,1 4,1" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="6,3 6,6 3,6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </div>
  )
}

export default function TitleBar() {
  const {
    tabs, activeTabId, addTab, closeTab, setActiveTab, reorderTabs,
    sidebarCollapsed, toggleSidebar, projects
  } = useProjectStore()

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const dragRef = useRef<number | null>(null)

  const barHeight = 36

  return (
    <div style={{
      height: barHeight,
      display: 'flex',
      alignItems: 'center',
      background: 'var(--color-sidebar)',
      borderBottom: '1px solid var(--color-sidebar-border)',
      WebkitAppRegion: 'drag',
      position: 'relative',
      zIndex: 50,
      userSelect: 'none',
      flexShrink: 0,
    } as React.CSSProperties}>

      {/* Traffic light window controls */}
      <TrafficLights />

      {/* Divider */}
      <div style={{ width: 1, height: 16, background: 'var(--color-sidebar-border)', flexShrink: 0 }} />

      {/* Sidebar toggle + Logo */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 8px 0 8px',
        height: '100%',
        flexShrink: 0,
        WebkitAppRegion: 'no-drag',
      } as React.CSSProperties}>
        <button
          onClick={toggleSidebar}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 24, height: 24, border: 'none', cursor: 'pointer',
            borderRadius: 4, background: 'transparent',
            color: 'var(--color-muted-foreground)',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          {sidebarCollapsed ? <PanelLeft size={14} /> : <PanelLeftClose size={14} />}
        </button>
        <div style={{
          width: 20, height: 20, borderRadius: 4,
          background: 'var(--color-primary)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <span style={{ color: 'var(--color-primary-foreground)', fontSize: 10, fontWeight: 700 }}>G</span>
        </div>
        {!sidebarCollapsed && (
          <span style={{
            fontSize: 12, fontWeight: 600,
            color: 'var(--color-sidebar-foreground)',
            letterSpacing: '-0.01em',
            marginRight: 4,
          }}>
            GYST
          </span>
        )}
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 16, background: 'var(--color-sidebar-border)', flexShrink: 0 }} />

      {/* Tabs area — tabs are no-drag, empty space remains drag */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        flex: 1,
        overflow: 'hidden',
        height: '100%',
        padding: '0 4px',
        gap: 1,
      } as React.CSSProperties}>
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId
          const label = getTabLabel(tab.view, projects)
          const isDragging = dragIndex === index
          const isDragOver = dragOverIndex === index && dragIndex !== index
          return (
            <div
              key={tab.id}
              draggable
              onDragStart={(e) => {
                dragRef.current = index
                setDragIndex(index)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                setDragOverIndex(index)
              }}
              onDragLeave={() => {
                setDragOverIndex(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (dragRef.current !== null && dragRef.current !== index) {
                  reorderTabs(dragRef.current, index)
                }
                setDragIndex(null)
                setDragOverIndex(null)
                dragRef.current = null
              }}
              onDragEnd={() => {
                setDragIndex(null)
                setDragOverIndex(null)
                dragRef.current = null
              }}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                height: 26,
                padding: '0 8px 0 10px',
                borderRadius: 5,
                cursor: 'grab',
                fontSize: 11,
                fontWeight: isActive ? 500 : 400,
                color: isActive ? 'var(--color-sidebar-foreground)' : 'var(--color-muted-foreground)',
                background: isActive ? 'var(--color-sidebar-accent)' : 'transparent',
                maxWidth: 160,
                minWidth: 0,
                flexShrink: 1,
                transition: 'background 100ms ease, opacity 100ms ease, border-color 100ms ease',
                opacity: isDragging ? 0.4 : 1,
                borderLeft: isDragOver ? '2px solid var(--color-primary)' : '2px solid transparent',
                WebkitAppRegion: 'no-drag',
              } as React.CSSProperties}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
            >
              <span style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}>
                {label}
              </span>
              {tabs.length > 1 && (
                <span
                  onClick={(e) => { e.stopPropagation(); closeTab(tab.id) }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 14, height: 14, borderRadius: 3,
                    flexShrink: 0, cursor: 'pointer',
                    color: 'var(--color-muted-foreground)',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--color-border)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <X size={10} />
                </span>
              )}
            </div>
          )
        })}

        {/* New tab button */}
        <button
          onClick={addTab}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 22, height: 22, border: 'none', cursor: 'pointer',
            borderRadius: 4, background: 'transparent',
            color: 'var(--color-muted-foreground)',
            flexShrink: 0,
            WebkitAppRegion: 'no-drag',
          } as React.CSSProperties}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <Plus size={12} />
        </button>
      </div>

      {/* Small right padding */}
      <div style={{ width: 8, flexShrink: 0 }} />
    </div>
  )
}
