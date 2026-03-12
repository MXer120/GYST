import { useState } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import { Star, GitBranch } from 'lucide-react'
import type { Project } from '../../types'

interface Props {
  project: Project
}

export default function KanbanCard({ project }: Props) {
  const { setView, toggleStar } = useProjectStore()
  const [hovered, setHovered] = useState(false)

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', project.id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const doneCount = project.todos.filter(t => t.done).length
  const totalTodos = project.todos.length

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={() => setView({ type: 'project', projectId: project.id })}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        borderRadius: 10, padding: 14, cursor: 'pointer',
        background: 'var(--color-card)',
        border: `1px solid ${hovered ? 'var(--color-ring)' : 'var(--color-border)'}`,
        boxShadow: hovered ? 'var(--card-glow), 0 4px 12px rgba(0,0,0,0.08)' : 'var(--card-glow)',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
      }}
    >
      {/* Title + star */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <h4 style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', lineHeight: 1.4 }}>
          {project.name}
        </h4>
        <button
          onClick={e => { e.stopPropagation(); toggleStar(project.id) }}
          style={{
            width: 22, height: 22, borderRadius: 4, border: 'none',
            background: 'transparent', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: hovered || project.starred ? 1 : 0,
            color: project.starred ? 'var(--star-color)' : 'var(--color-muted-foreground)',
            flexShrink: 0,
          }}
        >
          <Star size={12} style={project.starred ? { fill: 'var(--star-color)' } : {}} />
        </button>
      </div>

      {/* Description */}
      {project.description && (
        <p style={{
          fontSize: 12, color: 'var(--color-muted-foreground)',
          marginBottom: 10, lineHeight: 1.5,
          display: '-webkit-box', WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>
          {project.description}
        </p>
      )}

      {/* Tags */}
      {project.categories.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
          {project.categories.slice(0, 2).map(cat => (
            <span key={cat} style={{
              padding: '1px 8px', borderRadius: 4, fontSize: 10, fontWeight: 500,
              background: 'var(--color-accent)', color: 'var(--color-accent-foreground)',
            }}>
              {cat}
            </span>
          ))}
          {project.categories.length > 2 && (
            <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>
              +{project.categories.length - 2}
            </span>
          )}
        </div>
      )}

      {/* Footer */}
      {(project.gitRepoUrl || totalTodos > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--color-muted-foreground)' }}>
          {project.gitRepoUrl && <GitBranch size={11} />}
          {totalTodos > 0 && (
            <span style={{ fontSize: 11 }}>{doneCount}/{totalTodos} todos</span>
          )}
        </div>
      )}
    </div>
  )
}
