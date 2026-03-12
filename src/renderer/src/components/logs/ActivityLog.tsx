import { useState, useEffect } from 'react'
import { Activity, FolderOpen, Zap, CheckCircle2, Star, Archive, Trash2, Bell, Plus } from 'lucide-react'
import type { ActivityLogEntry } from '../../types'
import { useProjectStore } from '../../stores/projectStore'

const actionConfig: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  'project-created': { icon: <Plus size={11} />, color: '#3b82f6', label: 'Project created' },
  'project-archived': { icon: <Archive size={11} />, color: '#6b7280', label: 'Project archived' },
  'project-unarchived': { icon: <Archive size={11} />, color: '#3b82f6', label: 'Project unarchived' },
  'project-started': { icon: <Zap size={11} />, color: '#f59e0b', label: 'Project started' },
  'project-done': { icon: <CheckCircle2 size={11} />, color: '#22c55e', label: 'Project completed' },
  'project-status-changed': { icon: <Activity size={11} />, color: '#8b5cf6', label: 'Status changed' },
  'project-deleted': { icon: <Trash2 size={11} />, color: '#ef4444', label: 'Project deleted' },
  'project-starred': { icon: <Star size={11} />, color: '#f59e0b', label: 'Project starred' },
  'project-unstarred': { icon: <Star size={11} />, color: '#6b7280', label: 'Project unstarred' },
  'feature-created': { icon: <Plus size={11} />, color: '#3b82f6', label: 'Feature added' },
  'feature-status-changed': { icon: <Activity size={11} />, color: '#8b5cf6', label: 'Feature status changed' },
  'feature-done': { icon: <CheckCircle2 size={11} />, color: '#22c55e', label: 'Feature completed' },
  'feature-deleted': { icon: <Trash2 size={11} />, color: '#ef4444', label: 'Feature deleted' },
  'todo-created': { icon: <Plus size={11} />, color: '#3b82f6', label: 'Task added' },
  'todo-done': { icon: <CheckCircle2 size={11} />, color: '#22c55e', label: 'Task completed' },
  'todo-deleted': { icon: <Trash2 size={11} />, color: '#ef4444', label: 'Task deleted' },
  'hook-fired': { icon: <Bell size={11} />, color: '#f59e0b', label: 'Hook fired' },
  'hook-dismissed': { icon: <Bell size={11} />, color: '#6b7280', label: 'Hook dismissed' },
}

function groupByDate(entries: ActivityLogEntry[]): Map<string, ActivityLogEntry[]> {
  const groups = new Map<string, ActivityLogEntry[]>()
  for (const entry of entries) {
    const date = new Date(entry.timestamp).toLocaleDateString()
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date)!.push(entry)
  }
  return groups
}

export default function ActivityLog() {
  const [entries, setEntries] = useState<ActivityLogEntry[]>([])
  const { setView } = useProjectStore()

  useEffect(() => {
    window.electronAPI.getActivityLog(200).then(e => {
      setEntries((e || []).reverse())
    })
  }, [])

  const grouped = groupByDate(entries)

  return (
    <div style={{ maxWidth: 700 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <Activity size={22} style={{ color: 'var(--color-foreground)' }} />
        <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--color-foreground)' }}>Activity Log</h1>
        <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', marginLeft: 'auto' }}>
          {entries.length} entries
        </span>
      </div>

      {entries.length === 0 && (
        <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
          No activity recorded yet. Changes to projects, features, and tasks will appear here.
        </div>
      )}

      {[...grouped.entries()].map(([date, items]) => (
        <div key={date} style={{ marginBottom: 16 }}>
          <div style={{
            fontSize: 10, fontWeight: 600, color: 'var(--color-muted-foreground)',
            textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6,
            padding: '4px 0', borderBottom: '1px solid var(--color-border)',
          }}>{date}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {items.map(entry => {
              const config = actionConfig[entry.action] || { icon: <Activity size={11} />, color: '#6b7280', label: entry.action }
              return (
                <div key={entry.id} style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
                  borderRadius: 6, transition: 'background 120ms',
                }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                   onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ color: config.color, flexShrink: 0 }}>{config.icon}</span>
                  <span style={{ fontSize: 12, color: 'var(--color-foreground)', flex: 1 }}>
                    {config.label}
                    {entry.projectName && (
                      <span onClick={() => entry.projectId && setView({ type: 'project', projectId: entry.projectId })}
                        style={{ fontWeight: 600, cursor: entry.projectId ? 'pointer' : 'default', marginLeft: 4 }}>
                        {entry.projectName}
                      </span>
                    )}
                    {entry.entityName && <span style={{ color: 'var(--color-muted-foreground)' }}> — {entry.entityName}</span>}
                    {entry.details && <span style={{ color: 'var(--color-muted-foreground)' }}> ({entry.details})</span>}
                  </span>
                  <span style={{ fontSize: 9, color: 'var(--color-muted-foreground)', flexShrink: 0 }}>
                    {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
