import { useState } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import type { Project } from '../../types'
import {
  Star,
  Play,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Circle,
  Folder,
  Terminal,

} from 'lucide-react'

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; color: string }> = {
    'in-progress': { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6' },
    planned: { bg: 'rgba(234,179,8,0.15)', color: '#eab308' },
    backlog: { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
    done: { bg: 'rgba(34,197,94,0.15)', color: '#22c55e' },
  }
  const c = colors[status] || colors.backlog
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4,
      background: c.bg, color: c.color, textTransform: 'uppercase',
    }}>
      {status}
    </span>
  )
}

function ProjectRow({ project }: { project: Project }) {
  const { setView, updateProject } = useProjectStore()
  const [expanded, setExpanded] = useState(false)
  const [settingPath, setSettingPath] = useState(false)

  const todosDone = project.todos.filter(t => t.done).length
  const todosTotal = project.todos.length
  const featuresDone = project.features.filter(f => f.status === 'done').length
  const featuresTotal = project.features.length

  const handleStart = async () => {
    if (!project.localPath) {
      setSettingPath(true)
      return
    }
    const steps = await window.electronAPI.getStartSteps()
    for (const step of steps) {
      const result = await window.electronAPI.startProject(project.localPath, step.id)
      if (!result.success) {
        alert('Failed to start ' + step.label + ': ' + result.error)
        break
      }
    }
  }

  const handlePickFolder = async () => {
    const folder = await window.electronAPI.pickFolder()
    if (folder) {
      updateProject(project.id, { localPath: folder })
      setSettingPath(false)
    }
  }

  return (
    <div style={{
      background: 'var(--color-card)',
      border: '1px solid var(--color-border)',
      borderRadius: 10,
      overflow: 'hidden',
      boxShadow: 'var(--card-glow)',
    }}>
      {/* Main row */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 16px',
        cursor: 'pointer',
      }}
        onClick={() => setExpanded(!expanded)}
      >
        <div style={{ color: 'var(--color-muted-foreground)' }}>
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </div>

        {project.starred && (
          <Star size={13} style={{ color: 'var(--star-color)', fill: 'var(--star-color)', flexShrink: 0 }} />
        )}

        <span
          style={{
            fontSize: 14, fontWeight: 500, color: 'var(--color-foreground)',
            cursor: 'pointer', flex: 1,
          }}
          onClick={(e) => { e.stopPropagation(); setView({ type: 'project', projectId: project.id }) }}
          onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
          onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
        >
          {project.name}
        </span>

        <StatusBadge status={project.status} />

        {todosTotal > 0 && (
          <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', flexShrink: 0 }}>
            {todosDone}/{todosTotal} todos
          </span>
        )}
        {featuresTotal > 0 && (
          <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', flexShrink: 0 }}>
            {featuresDone}/{featuresTotal} features
          </span>
        )}

        {/* Local path indicator */}
        {project.localPath && (
          <Folder size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} title={project.localPath} />
        )}

        {/* Start button */}
        <button
          onClick={(e) => { e.stopPropagation(); handleStart() }}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 12px', borderRadius: 6,
            border: 'none', cursor: 'pointer',
            fontSize: 11, fontWeight: 600,
            background: project.localPath ? 'rgba(34,197,94,0.15)' : 'var(--color-secondary)',
            color: project.localPath ? '#22c55e' : 'var(--color-muted-foreground)',
          }}
          onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
          onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          title={project.localPath ? `Open IDE + Claude CLI: ${project.localPath}` : 'Set project folder first'}
        >
          {project.localPath ? <Play size={12} /> : <FolderOpen size={12} />}
          {project.localPath ? 'Start' : 'Set Path'}
        </button>
      </div>

      {/* Set path prompt */}
      {settingPath && (
        <div style={{
          padding: '8px 16px 12px 44px',
          display: 'flex', alignItems: 'center', gap: 8,
          borderTop: '1px solid var(--color-border)',
          background: 'var(--color-secondary)',
        }}>
          <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
            Select the project folder on your PC:
          </span>
          <button
            onClick={handlePickFolder}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '4px 10px', borderRadius: 5,
              border: '1px solid var(--color-border)', cursor: 'pointer',
              fontSize: 11, background: 'var(--color-card)', color: 'var(--color-foreground)',
            }}
          >
            <FolderOpen size={12} /> Browse...
          </button>
          <button
            onClick={() => setSettingPath(false)}
            style={{
              padding: '4px 8px', borderRadius: 5, border: 'none',
              cursor: 'pointer', fontSize: 11,
              background: 'transparent', color: 'var(--color-muted-foreground)',
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Expanded: todos + features */}
      {expanded && (
        <div style={{
          borderTop: '1px solid var(--color-border)',
          padding: '12px 16px 12px 44px',
          display: 'flex', flexDirection: 'column', gap: 6,
        }}>
          {/* Local path editor */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Terminal size={12} style={{ color: 'var(--color-muted-foreground)' }} />
            <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>Path:</span>
            <span style={{
              fontSize: 11, color: project.localPath ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
              fontFamily: 'monospace',
            }}>
              {project.localPath || 'Not set'}
            </span>
            <button
              onClick={handlePickFolder}
              style={{
                padding: '2px 6px', borderRadius: 4, border: '1px solid var(--color-border)',
                cursor: 'pointer', fontSize: 10, background: 'var(--color-card)',
                color: 'var(--color-muted-foreground)',
              }}
            >
              {project.localPath ? 'Change' : 'Set'}
            </button>
          </div>

          {/* Todos */}
          {project.todos.length > 0 && (
            <div>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Todos
              </span>
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {project.todos.slice(0, 8).map(todo => (
                  <div key={todo.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {todo.done
                      ? <CheckCircle2 size={13} style={{ color: '#22c55e', flexShrink: 0 }} />
                      : <Circle size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                    }
                    <span style={{
                      fontSize: 12, color: todo.done ? 'var(--color-muted-foreground)' : 'var(--color-foreground)',
                      textDecoration: todo.done ? 'line-through' : 'none',
                    }}>
                      {todo.text}
                    </span>
                  </div>
                ))}
                {project.todos.length > 8 && (
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                    +{project.todos.length - 8} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Features */}
          {project.features.length > 0 && (
            <div style={{ marginTop: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Features
              </span>
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {project.features.slice(0, 6).map(f => (
                  <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <StatusBadge status={f.status} />
                    <span style={{ fontSize: 12, color: 'var(--color-foreground)' }}>{f.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {project.todos.length === 0 && project.features.length === 0 && (
            <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              No todos or features yet
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export default function Dashboard() {
  const { projects } = useProjectStore()

  // Filter out archived, sort: starred first, then by status priority, then by name
  const activeProjects = projects.filter(p => !p.archived)
  const statusOrder: Record<string, number> = { 'in-progress': 0, planned: 1, backlog: 2, done: 3 }

  const sorted = [...activeProjects].sort((a, b) => {
    // Starred first
    if (a.starred && !b.starred) return -1
    if (!a.starred && b.starred) return 1
    // Then by status
    const sa = statusOrder[a.status] ?? 9
    const sb = statusOrder[b.status] ?? 9
    if (sa !== sb) return sa - sb
    // Then by name
    return a.name.localeCompare(b.name)
  })

  const inProgress = sorted.filter(p => p.status === 'in-progress')
  const planned = sorted.filter(p => p.status === 'planned')
  const backlog = sorted.filter(p => p.status === 'backlog')
  const done = sorted.filter(p => p.status === 'done')

  const sections = [
    { label: 'In Progress', projects: inProgress, color: '#3b82f6' },
    { label: 'Planned', projects: planned, color: '#eab308' },
    { label: 'Backlog', projects: backlog, color: '#94a3b8' },
    { label: 'Done', projects: done, color: '#22c55e' },
  ]

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--color-foreground)', marginBottom: 24 }}>
        Home
      </h1>

      {/* Quick stats */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
        {[
          { label: 'In Progress', count: inProgress.length, color: '#3b82f6' },
          { label: 'Planned', count: planned.length, color: '#eab308' },
          { label: 'Total Active', count: activeProjects.length, color: 'var(--color-foreground)' },
        ].map(s => (
          <div key={s.label} style={{
            flex: 1, padding: '14px 18px', borderRadius: 10,
            background: 'var(--color-card)', border: '1px solid var(--color-border)',
            boxShadow: 'var(--card-glow)',
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.count}</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Project sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {sections.map(section => {
          if (section.projects.length === 0) return null
          return (
            <div key={section.label}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
              }}>
                <div style={{ width: 3, height: 16, borderRadius: 2, background: section.color }} />
                <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-foreground)' }}>
                  {section.label}
                </h2>
                <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                  ({section.projects.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {section.projects.map(p => (
                  <ProjectRow key={p.id} project={p} />
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {activeProjects.length === 0 && (
        <div style={{
          textAlign: 'center', padding: '60px 0',
          color: 'var(--color-muted-foreground)', fontSize: 14,
        }}>
          No projects yet. Create one from the sidebar.
        </div>
      )}
    </div>
  )
}
