import { useState, useEffect } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import {
  Star, Archive, ArchiveRestore, GitBranch, ExternalLink,
  ImagePlus, X, Pencil, ArrowLeft, Trash2
} from 'lucide-react'
import { formatDate } from '../../lib/utils'
import FeatureList from './FeatureList'
import LinkedResources from './LinkedResources'
import ProjectForm from './ProjectForm'

interface Props {
  projectId: string
}

const sectionLabel: React.CSSProperties = {
  fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
  textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
  marginBottom: 10,
}

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none',
  background: 'transparent', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  color: 'var(--color-muted-foreground)', transition: 'background 120ms',
}

export default function ProjectView({ projectId }: Props) {
  const { getProject, toggleStar, toggleArchive, addImages, removeImage, setView, deleteProject } = useProjectStore()
  const [editing, setEditing] = useState(false)
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})

  const project = getProject(projectId)

  useEffect(() => {
    if (!project) return
    const loadUrls = async () => {
      const urls: Record<string, string> = {}
      for (const img of project.images) {
        urls[img] = await window.electronAPI.getImagePath(img)
      }
      setImageUrls(urls)
    }
    loadUrls()
  }, [project?.images])

  if (!project) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--color-muted-foreground)' }}>
        Project not found
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 700, margin: '0 auto' }}>

      {/* Action bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 32 }}>
        <button
          onClick={() => setView({ type: 'all' })}
          style={iconBtn}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <ArrowLeft size={16} />
        </button>
        <div style={{ flex: 1 }} />
        {[
          { icon: <Pencil size={14} />, onClick: () => setEditing(true), color: 'var(--color-muted-foreground)' },
          {
            icon: <Star size={14} style={project.starred ? { fill: 'var(--star-color)' } : {}} />,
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
        ].map((a, i) => (
          <button
            key={i} onClick={a.onClick}
            style={{ ...iconBtn, color: a.color }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            {a.icon}
          </button>
        ))}
      </div>

      {/* Title */}
      <h1 style={{ fontSize: 32, fontWeight: 700, color: 'var(--color-foreground)', marginBottom: 12, lineHeight: 1.2 }}>
        {project.name}
      </h1>

      {/* Meta */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
          Created {formatDate(project.createdAt)}
        </span>
        <span style={{ color: 'var(--color-border)' }}>|</span>
        <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
          Updated {formatDate(project.updatedAt)}
        </span>
        <span style={{
          padding: '2px 10px', borderRadius: 6, fontSize: 11,
          border: '1px solid var(--color-border)', color: 'var(--color-muted-foreground)',
          textTransform: 'capitalize',
        }}>
          {project.status}
        </span>
        {project.archived && (
          <span style={{
            padding: '2px 10px', borderRadius: 6, fontSize: 11,
            background: 'var(--color-destructive)', color: '#fff',
          }}>
            Archived
          </span>
        )}
      </div>

      {/* Categories */}
      {project.categories.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {project.categories.map(cat => (
            <span key={cat} style={{
              padding: '3px 12px', borderRadius: 6, fontSize: 12,
              background: 'var(--color-secondary)', color: 'var(--color-secondary-foreground)',
            }}>
              {cat}
            </span>
          ))}
        </div>
      )}

      {/* Description */}
      {project.description && (
        <div style={{ marginBottom: 32, paddingBottom: 32, borderBottom: '1px solid var(--color-border)' }}>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--color-muted-foreground)', whiteSpace: 'pre-wrap' }}>
            {project.description}
          </p>
        </div>
      )}

      {/* Git repo */}
      {project.gitRepoUrl && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={sectionLabel}>Git Repository</h3>
          <button
            onClick={() => window.electronAPI.openExternal(project.gitRepoUrl!)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontSize: 13, color: 'var(--link)', background: 'none',
              border: 'none', cursor: 'pointer', padding: 0,
            }}
          >
            <GitBranch size={14} />
            {project.gitRepoUrl}
            <ExternalLink size={12} />
          </button>
        </div>
      )}

      {/* Links */}
      {project.links.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={sectionLabel}>Links</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {project.links.map((link, i) => (
              <button
                key={i}
                onClick={() => window.electronAPI.openExternal(link)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  fontSize: 13, color: 'var(--link)', background: 'none',
                  border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left',
                }}
              >
                <ExternalLink size={12} style={{ flexShrink: 0 }} />
                {link}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Images */}
      <div style={{ marginBottom: 36 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <h3 style={{ ...sectionLabel, marginBottom: 0 }}>Images</h3>
          <button
            onClick={() => addImages(project.id)}
            style={iconBtn}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <ImagePlus size={14} />
          </button>
        </div>
        {project.images.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {project.images.map(img => (
              <div key={img} style={{
                position: 'relative', aspectRatio: '16/10', borderRadius: 10,
                overflow: 'hidden', border: '1px solid var(--color-border)',
              }}>
                <img
                  src={`file://${imageUrls[img] || ''}`}
                  alt=""
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <button
                  onClick={() => removeImage(project.id, img)}
                  style={{
                    position: 'absolute', top: 8, right: 8,
                    width: 24, height: 24, borderRadius: 6,
                    background: 'rgba(0,0,0,0.6)', border: 'none',
                    cursor: 'pointer', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', opacity: 0, transition: 'opacity 120ms',
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={e => e.currentTarget.style.opacity = '0'}
                >
                  <X size={12} style={{ color: '#fff' }} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{
            border: '2px dashed var(--color-border)', borderRadius: 12,
            padding: '40px 20px', textAlign: 'center',
          }}>
            <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>No images attached</p>
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 32 }} />

      {/* Features & Bugs */}
      <FeatureList projectId={project.id} features={project.features} />

      {/* Linked Resources */}
      <LinkedResources projectId={project.id} linkedResourceIds={project.linkedResourceIds || []} />

      {editing && <ProjectForm existing={project} onClose={() => setEditing(false)} />}
    </div>
  )
}
