import { useState } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import { Star, Archive, ArchiveRestore, Trash2, Plus, GitBranch } from 'lucide-react'
import { formatDate } from '../../lib/utils'
import ProjectForm from './ProjectForm'

export default function ProjectList() {
  const { getFilteredProjects, setView, toggleStar, toggleArchive, deleteProject, activeView } = useProjectStore()
  const [showForm, setShowForm] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const projects = getFilteredProjects()
  const isArchiveView = activeView.type === 'archived'

  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--color-foreground)', marginBottom: 4 }}>
            {isArchiveView ? 'Archived Projects' : activeView.type === 'starred' ? 'Starred Projects' : 'All Projects'}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>
            {projects.length} project{projects.length !== 1 ? 's' : ''}
          </p>
        </div>
        {!isArchiveView && (
          <button
            onClick={() => setShowForm(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 18px', fontSize: 13, fontWeight: 500, borderRadius: 8,
              border: 'none', background: 'var(--color-primary)',
              color: 'var(--color-primary-foreground)', cursor: 'pointer',
            }}
          >
            <Plus size={15} />
            New Project
          </button>
        )}
      </div>

      {/* Empty state */}
      {projects.length === 0 && (
        <div style={{
          textAlign: 'center', padding: '80px 20px',
          border: '2px dashed var(--color-border)', borderRadius: 16,
        }}>
          <p style={{ fontSize: 14, color: 'var(--color-muted-foreground)' }}>
            {isArchiveView ? 'No archived projects' : 'No projects yet. Create one to get started!'}
          </p>
        </div>
      )}

      {/* Project cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {projects.map(project => (
          <div
            key={project.id}
            onClick={() => setView({ type: 'project', projectId: project.id })}
            onMouseEnter={() => setHoveredId(project.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{
              padding: 20, borderRadius: 12, cursor: 'pointer',
              background: 'var(--color-card)',
              border: `1px solid ${hoveredId === project.id ? 'var(--color-ring)' : 'var(--color-border)'}`,
              transition: 'border-color 120ms ease, box-shadow 120ms ease',
              boxShadow: hoveredId === project.id ? 'var(--card-glow), 0 4px 12px rgba(0,0,0,0.06)' : 'var(--card-glow)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* Title row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>
                    {project.name}
                  </h3>
                  {project.starred && (
                    <Star size={13} style={{ color: 'var(--star-color)', fill: 'var(--star-color)', flexShrink: 0 }} />
                  )}
                  {project.gitRepoUrl && (
                    <GitBranch size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                  )}
                </div>

                {/* Description */}
                {project.description && (
                  <p style={{
                    fontSize: 13, color: 'var(--color-muted-foreground)',
                    marginBottom: 12, lineHeight: 1.5,
                    display: '-webkit-box', WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {project.description}
                  </p>
                )}

                {/* Tags row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {project.categories.map(cat => (
                    <span key={cat} style={{
                      padding: '2px 10px', borderRadius: 6, fontSize: 11, fontWeight: 500,
                      background: 'var(--color-secondary)', color: 'var(--color-secondary-foreground)',
                    }}>
                      {cat}
                    </span>
                  ))}
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                    {formatDate(project.updatedAt)}
                  </span>
                  <span style={{
                    padding: '2px 8px', borderRadius: 6, fontSize: 11,
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-muted-foreground)', textTransform: 'capitalize',
                  }}>
                    {project.status}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  display: 'flex', alignItems: 'center', gap: 2,
                  opacity: hoveredId === project.id ? 1 : 0,
                  transition: 'opacity 120ms ease',
                }}
              >
                {[
                  {
                    icon: <Star size={14} style={project.starred ? { fill: 'var(--star-color)', color: 'var(--star-color)' } : {}} />,
                    onClick: () => toggleStar(project.id),
                    color: project.starred ? 'var(--star-color)' : 'var(--color-muted-foreground)',
                  },
                  {
                    icon: project.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />,
                    onClick: () => toggleArchive(project.id),
                    color: 'var(--color-muted-foreground)',
                  },
                  {
                    icon: <Trash2 size={14} />,
                    onClick: () => { if (confirm('Delete this project?')) deleteProject(project.id) },
                    color: 'var(--color-destructive)',
                  },
                ].map((action, i) => (
                  <button
                    key={i}
                    onClick={action.onClick}
                    style={{
                      width: 30, height: 30, borderRadius: 6, border: 'none',
                      background: 'transparent', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: action.color,
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {action.icon}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showForm && <ProjectForm onClose={() => setShowForm(false)} />}
    </div>
  )
}
