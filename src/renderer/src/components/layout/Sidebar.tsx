import { useState, useEffect, useRef } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import {
  LayoutGrid,
  Star,
  Archive,
  Plus,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  BookOpen,
  RefreshCw,
  Home,
  Settings,
  Search,
  Command,
  ListTodo,
  Activity,
  HardDrive,
} from 'lucide-react'
import ProjectForm from '../project/ProjectForm'

interface Props {
  onSearchClick?: () => void
}

export default function Sidebar({ onSearchClick }: Props) {
  const {
    activeView, setView, projects,
    sidebarCollapsed, reorderProjects
  } = useProjectStore()
  const [showForm, setShowForm] = useState(false)
  const [projectsExpanded, setProjectsExpanded] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [appVersion, setAppVersion] = useState('')
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const dragRef = useRef<number | null>(null)

  useEffect(() => {
    window.electronAPI.getVersion().then(setAppVersion)
  }, [])

  const starredCount = projects.filter((p) => p.starred && !p.archived).length
  const recentProjects = projects.filter((p) => !p.archived).slice(0, 15)
  const collapsed = sidebarCollapsed
  const width = collapsed ? 64 : 260

  const btnBase: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
    border: 'none', cursor: 'pointer', borderRadius: 8,
    fontSize: 13, transition: 'background 120ms ease',
    background: 'transparent', color: 'var(--color-muted-foreground)',
    textAlign: 'left',
  }

  const sectionLabel: React.CSSProperties = {
    fontSize: 10, fontWeight: 600, letterSpacing: '0.06em',
    textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
    padding: '8px 12px 4px', userSelect: 'none',
  }

  const essentialItems = [
    { type: 'home' as const, label: 'Home', icon: Home },
    { type: 'all' as const, label: 'All Projects', icon: LayoutGrid },
    { type: 'tasks' as const, label: 'Tasks', icon: ListTodo },
    { type: 'resources' as const, label: 'Resources', icon: BookOpen },
    { type: 'starred' as const, label: 'Starred', icon: Star, count: starredCount || undefined },
    { type: 'files' as const, label: 'Files', icon: HardDrive },
    { type: 'archived' as const, label: 'Archive', icon: Archive },
    { type: 'logs' as const, label: 'Activity Log', icon: Activity },
  ]

  return (
    <>
      <aside style={{
        width, minWidth: width, background: 'var(--color-sidebar)', zIndex: 40,
        border: '1px solid var(--color-sidebar-border)',
        borderRadius: 12,
        margin: 8,
        boxShadow: 'var(--card-glow)',
        display: 'flex', flexDirection: 'column',
        transition: 'width 200ms ease, min-width 200ms ease', overflow: 'hidden',
        userSelect: 'none',
      }}>

        {/* New Project btn */}
        <div style={{ padding: collapsed ? '8px 8px 4px' : '8px 12px 4px' }}>
          <button
            onClick={() => setShowForm(true)}
            style={{
              ...btnBase,
              padding: collapsed ? '8px 0' : '8px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Plus size={16} />
            {!collapsed && <span>New Project</span>}
          </button>
        </div>

        {/* Search bar */}
        {!collapsed && (
          <div style={{ padding: '0 12px 8px' }}>
            <button
              onClick={onSearchClick}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                paddingLeft: 10, paddingRight: 8,
                height: 30, width: '100%', fontSize: 12,
                background: 'var(--color-input)',
                border: '1px solid var(--color-border)',
                borderRadius: 8, cursor: 'pointer',
                color: 'var(--color-muted-foreground)',
                justifyContent: 'space-between',
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Search size={13} />
                Search...
              </span>
              <span style={{
                display: 'flex', alignItems: 'center', gap: 2,
                fontSize: 9, padding: '1px 5px', borderRadius: 4,
                background: 'var(--color-sidebar-accent)',
                color: 'var(--color-muted-foreground)',
              }}>
                <Command size={9} />K
              </span>
            </button>
          </div>
        )}
        {collapsed && (
          <div style={{ padding: '0 8px 4px' }}>
            <button
              onClick={onSearchClick}
              style={{
                ...btnBase,
                padding: '8px 0',
                justifyContent: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <Search size={16} />
            </button>
          </div>
        )}

        {/* Essentials section */}
        {!collapsed && <div style={sectionLabel}>Essentials</div>}
        <nav style={{ padding: collapsed ? '0 8px' : '0 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {essentialItems.map(item => {
            const isActive = activeView.type === item.type
            return (
              <button
                key={item.type}
                onClick={() => setView({ type: item.type })}
                style={{
                  ...btnBase,
                  padding: collapsed ? '8px 0' : '8px 12px',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  background: isActive ? 'var(--color-sidebar-accent)' : 'transparent',
                  color: isActive ? 'var(--color-sidebar-accent-foreground)' : 'var(--color-muted-foreground)',
                  fontWeight: isActive ? 500 : 400,
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
              >
                <item.icon size={16} />
                {!collapsed && (
                  <>
                    <span>{item.label}</span>
                    {item.count && (
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                        {item.count}
                      </span>
                    )}
                  </>
                )}
              </button>
            )
          })}
        </nav>

        {/* Divider */}
        <div style={{ margin: '8px 16px', borderTop: '1px solid var(--color-sidebar-border)' }} />

        {/* Project list */}
        {!collapsed && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px' }}>
            <button
              onClick={() => setProjectsExpanded(!projectsExpanded)}
              style={{
                ...btnBase, padding: '6px 8px', fontSize: 11, fontWeight: 600,
                letterSpacing: '0.05em', textTransform: 'uppercase' as const,
                gap: 4,
              }}
            >
              {projectsExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              Projects
            </button>
            {projectsExpanded && (
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {recentProjects.map((project, index) => {
                  const isActive = activeView.type === 'project' && activeView.projectId === project.id
                  const isDragging = dragIdx === index
                  const isDragOver = dragOverIdx === index && dragIdx !== index
                  return (
                    <button
                      key={project.id}
                      draggable
                      onDragStart={(e) => {
                        dragRef.current = index
                        setDragIdx(index)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        setDragOverIdx(index)
                      }}
                      onDragLeave={() => setDragOverIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragRef.current !== null && dragRef.current !== index) {
                          reorderProjects(dragRef.current, index)
                        }
                        setDragIdx(null)
                        setDragOverIdx(null)
                        dragRef.current = null
                      }}
                      onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); dragRef.current = null }}
                      onClick={() => setView({ type: 'project', projectId: project.id })}
                      style={{
                        ...btnBase,
                        padding: '7px 12px',
                        cursor: 'grab',
                        background: isActive ? 'var(--color-sidebar-accent)' : 'transparent',
                        color: isActive ? 'var(--color-sidebar-accent-foreground)' : 'var(--color-muted-foreground)',
                        opacity: isDragging ? 0.4 : 1,
                        borderTop: isDragOver ? '2px solid var(--color-primary)' : '2px solid transparent',
                        transition: 'background 120ms ease, opacity 100ms ease',
                      }}
                      onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
                      onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
                    >
                      <FolderOpen size={14} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {project.name}
                      </span>
                      {project.starred && (
                        <Star size={11} style={{ flexShrink: 0, marginLeft: 'auto', color: 'var(--star-color)', fill: 'var(--star-color)' }} />
                      )}
                    </button>
                  )
                })}
                {recentProjects.length === 0 && (
                  <p style={{ padding: '12px 12px', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                    No projects yet
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Collapsed project icons */}
        {collapsed && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {recentProjects.slice(0, 6).map(project => (
              <button
                key={project.id}
                onClick={() => setView({ type: 'project', projectId: project.id })}
                title={project.name}
                style={{
                  ...btnBase, padding: '8px 0', justifyContent: 'center',
                  background: activeView.type === 'project' && activeView.projectId === project.id
                    ? 'var(--color-sidebar-accent)' : 'transparent',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                onMouseLeave={e => {
                  if (!(activeView.type === 'project' && activeView.projectId === project.id))
                    e.currentTarget.style.background = 'transparent'
                }}
              >
                <FolderOpen size={14} />
              </button>
            ))}
          </div>
        )}

        {/* Bottom controls */}
        <div style={{
          padding: collapsed ? '8px 8px' : '8px 12px',
          borderTop: '1px solid var(--color-sidebar-border)',
          display: 'flex', flexDirection: 'column', gap: 2,
        }}>
          <button
            onClick={async () => {
              if (updating) return
              setUpdating(true)
              const result = await window.electronAPI.selfUpdate()
              if (!result.success) {
                setUpdating(false)
                if (result.noUpdate) {
                  alert('Already up to date')
                } else {
                  alert('Update failed: ' + result.error)
                }
              }
            }}
            disabled={updating}
            style={{
              ...btnBase,
              padding: collapsed ? '8px 0' : '8px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              opacity: updating ? 0.6 : 1,
            }}
            title={updating ? 'Updating...' : 'Rebuild & update app'}
            onMouseEnter={e => { if (!updating) e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <RefreshCw size={16} style={updating ? { animation: 'spin 1s linear infinite' } : undefined} />
            {!collapsed && (
              <>
                <span>{updating ? 'Updating...' : 'Update'}</span>
                {appVersion && (
                  <span style={{
                    marginLeft: 'auto', fontSize: 10, fontWeight: 600,
                    padding: '1px 6px', borderRadius: 4,
                    background: 'var(--color-secondary)',
                    color: 'var(--color-muted-foreground)',
                  }}>
                    v{appVersion}
                  </span>
                )}
              </>
            )}
          </button>

          <button
            onClick={() => setView({ type: 'settings' })}
            style={{
              ...btnBase,
              padding: collapsed ? '8px 0' : '8px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              background: activeView.type === 'settings' ? 'var(--color-sidebar-accent)' : 'transparent',
              color: activeView.type === 'settings' ? 'var(--color-sidebar-accent-foreground)' : 'var(--color-muted-foreground)',
            }}
            onMouseEnter={e => { if (activeView.type !== 'settings') e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
            onMouseLeave={e => { if (activeView.type !== 'settings') e.currentTarget.style.background = 'transparent' }}
          >
            <Settings size={16} />
            {!collapsed && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {showForm && <ProjectForm onClose={() => setShowForm(false)} />}
    </>
  )
}
