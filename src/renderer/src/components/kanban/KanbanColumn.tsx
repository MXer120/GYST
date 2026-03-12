import { useState } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import type { Project, KanbanStatus } from '../../types'
import KanbanCard from './KanbanCard'

interface Props {
  status: KanbanStatus
  label: string
  color: string
  projects: Project[]
}

export default function KanbanColumn({ status, label, color, projects }: Props) {
  const { setStatus } = useProjectStore()
  const [dragOver, setDragOver] = useState(false)

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = () => setDragOver(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const projectId = e.dataTransfer.getData('text/plain')
    if (projectId) setStatus(projectId, status)
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        display: 'flex', flexDirection: 'column',
        minWidth: 290, width: 290, flexShrink: 0,
        borderRadius: 12,
        background: 'var(--color-secondary)',
        border: dragOver ? '2px solid var(--color-ring)' : '2px solid transparent',
        transition: 'border-color 120ms ease',
      }}
    >
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '14px 16px 10px',
      }}>
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-foreground)' }}>
          {label}
        </span>
        <span style={{
          fontSize: 12, color: 'var(--color-muted-foreground)', marginLeft: 'auto',
          fontVariantNumeric: 'tabular-nums',
        }}>
          {projects.length}
        </span>
      </div>

      {/* Cards */}
      <div style={{
        flex: 1, padding: '4px 10px 10px',
        display: 'flex', flexDirection: 'column', gap: 8,
        overflowY: 'auto',
      }}>
        {projects.map(project => (
          <KanbanCard key={project.id} project={project} />
        ))}
        {projects.length === 0 && (
          <div style={{
            border: '2px dashed var(--color-border)', borderRadius: 10,
            padding: '32px 12px', textAlign: 'center',
          }}>
            <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>Drop here</p>
          </div>
        )}
      </div>
    </div>
  )
}
