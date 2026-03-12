import { useState } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import KanbanBoard from '../kanban/KanbanBoard'
import type { Project } from '../../types'

type SubTab = 'overview' | 'boards' | 'lists'

const tabs: { id: SubTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'boards', label: 'Boards' },
  { id: 'lists', label: 'Lists' },
]

function StatusDot({ color }: { color: string }) {
  return <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
}

function OverviewView({ projects }: { projects: Project[] }) {
  const active = projects.filter(p => !p.archived)
  const inProgress = active.filter(p => p.status === 'in-progress')
  const planned = active.filter(p => p.status === 'planned')
  const backlog = active.filter(p => p.status === 'backlog')
  const done = active.filter(p => p.status === 'done')

  const allFeatures = active.flatMap(p => p.features.map(f => ({ ...f, projectName: p.name, projectId: p.id })))
  const featuresInProgress = allFeatures.filter(f => f.status === 'in-progress')
  const featuresPlanned = allFeatures.filter(f => f.status === 'planned')
  const bugs = allFeatures.filter(f => f.kind === 'bug' && f.status !== 'done')

  const stats = [
    { label: 'In Progress', count: inProgress.length, color: '#3b82f6' },
    { label: 'Planned', count: planned.length, color: '#eab308' },
    { label: 'Backlog', count: backlog.length, color: '#94a3b8' },
    { label: 'Done', count: done.length, color: '#22c55e' },
  ]

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Stats row */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
        {stats.map(s => (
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

      {/* Active features */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {featuresInProgress.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <StatusDot color="#3b82f6" />
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-foreground)' }}>
                Features In Progress ({featuresInProgress.length})
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {featuresInProgress.map(f => (
                <div key={f.id} style={{
                  padding: '8px 14px', borderRadius: 8,
                  background: 'var(--color-card)', border: '1px solid var(--color-border)',
                  boxShadow: 'var(--card-glow)',
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', flex: 1 }}>{f.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>{f.projectName}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {bugs.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <StatusDot color="#ef4444" />
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-foreground)' }}>
                Open Bugs ({bugs.length})
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {bugs.map(f => (
                <div key={f.id} style={{
                  padding: '8px 14px', borderRadius: 8,
                  background: 'var(--color-card)', border: '1px solid var(--color-border)',
                  boxShadow: 'var(--card-glow)',
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 4, background: 'rgba(239,68,68,0.15)', color: '#ef4444', textTransform: 'uppercase' }}>Bug</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', flex: 1 }}>{f.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>{f.projectName}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {featuresPlanned.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <StatusDot color="#eab308" />
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-foreground)' }}>
                Planned Features ({featuresPlanned.length})
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {featuresPlanned.map(f => (
                <div key={f.id} style={{
                  padding: '8px 14px', borderRadius: 8,
                  background: 'var(--color-card)', border: '1px solid var(--color-border)',
                  boxShadow: 'var(--card-glow)',
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', flex: 1 }}>{f.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>{f.projectName}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {allFeatures.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-foreground)', fontSize: 13 }}>
            No features or bugs yet. Add them from project pages.
          </div>
        )}
      </div>
    </div>
  )
}

function ListView({ projects }: { projects: Project[] }) {
  const { setView } = useProjectStore()
  const active = projects.filter(p => !p.archived)

  const statusColors: Record<string, { bg: string; color: string }> = {
    'in-progress': { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6' },
    planned: { bg: 'rgba(234,179,8,0.15)', color: '#eab308' },
    backlog: { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
    done: { bg: 'rgba(34,197,94,0.15)', color: '#22c55e' },
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 100px 80px 80px',
        gap: 0, fontSize: 11, fontWeight: 600, color: 'var(--color-muted-foreground)',
        textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '8px 14px', borderBottom: '1px solid var(--color-border)',
      }}>
        <span>Project</span>
        <span>Status</span>
        <span>Features</span>
        <span>Bugs</span>
      </div>
      {active.map(p => {
        const sc = statusColors[p.status] || statusColors.backlog
        const features = p.features.filter(f => f.kind !== 'bug').length
        const bugs = p.features.filter(f => f.kind === 'bug').length
        return (
          <div key={p.id} style={{
            display: 'grid', gridTemplateColumns: '1fr 100px 80px 80px',
            gap: 0, padding: '10px 14px',
            borderBottom: '1px solid var(--color-border)',
            cursor: 'pointer',
          }}
            onClick={() => setView({ type: 'project', projectId: p.id })}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)' }}>{p.name}</span>
            <span>
              <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: sc.bg, color: sc.color, textTransform: 'uppercase' }}>
                {p.status}
              </span>
            </span>
            <span style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>{features}</span>
            <span style={{ fontSize: 13, color: bugs > 0 ? '#ef4444' : 'var(--color-muted-foreground)' }}>{bugs}</span>
          </div>
        )
      })}
      {active.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-foreground)', fontSize: 13 }}>
          No projects yet.
        </div>
      )}
    </div>
  )
}

export default function TasksPage() {
  const [activeTab, setActiveTab] = useState<SubTab>('overview')
  const { projects } = useProjectStore()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Page header */}
      <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--color-foreground)', marginBottom: 16 }}>
        Tasks
      </h1>

      {/* Horizontal navbar */}
      <div style={{ position: 'relative' }}>
        <div style={{ display: 'flex', gap: 0 }}>
          {tabs.map(tab => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '10px 20px',
                  fontSize: 13,
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'color 150ms ease',
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = 'var(--color-foreground)' }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = 'var(--color-muted-foreground)' }}
              >
                {tab.label}
                {isActive && (
                  <div style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: 2,
                    background: 'var(--color-foreground)',
                    borderRadius: '1px 1px 0 0',
                  }} />
                )}
              </button>
            )
          })}
        </div>
        {/* Full-width divider */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: -40,
          right: -40,
          height: 1,
          background: 'var(--color-border)',
        }} />
      </div>

      {/* Content */}
      <div style={{ marginTop: 24, flex: 1, overflow: 'auto' }}>
        {activeTab === 'overview' && <OverviewView projects={projects} />}
        {activeTab === 'boards' && <KanbanBoard />}
        {activeTab === 'lists' && <ListView projects={projects} />}
      </div>
    </div>
  )
}
