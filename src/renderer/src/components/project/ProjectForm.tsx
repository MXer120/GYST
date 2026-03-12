import { useState } from 'react'
import { nanoid } from 'nanoid'
import { X, FolderOpen } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Project, KanbanStatus } from '../../types'
import CategoryPicker from './CategoryPicker'

interface Props {
  onClose: () => void
  existing?: Project
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 38, padding: '0 12px', fontSize: 13,
  background: 'var(--color-input)', border: '1px solid var(--color-border)',
  borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
}

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 12, fontWeight: 500,
  color: 'var(--color-muted-foreground)', marginBottom: 6,
}

export default function ProjectForm({ onClose, existing }: Props) {
  const { addProject, updateProject } = useProjectStore()

  const [name, setName] = useState(existing?.name || '')
  const [description, setDescription] = useState(existing?.description || '')
  const [gitRepoUrl, setGitRepoUrl] = useState(existing?.gitRepoUrl || '')
  const [categories, setCategories] = useState<string[]>(existing?.categories || [])
  const [status, setStatus] = useState<KanbanStatus>(existing?.status || 'backlog')
  const [localPath, setLocalPath] = useState(existing?.localPath || '')
  const [links, setLinks] = useState<string[]>(existing?.links || [])
  const [newLink, setNewLink] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    if (existing) {
      updateProject(existing.id, {
        name: name.trim(), description,
        gitRepoUrl: gitRepoUrl.trim() || null,
        localPath: localPath.trim() || null,
        categories, status, links,
      })
    } else {
      const project: Project = {
        id: nanoid(), name: name.trim(), description, images: [], links,
        categories, gitRepoUrl: gitRepoUrl.trim() || null,
        localPath: localPath.trim() || null,
        starred: false, archived: false, status, todos: [],
        features: [], resources: [],
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        order: Date.now(),
      }
      addProject(project)
    }
    onClose()
  }

  const addLink = () => {
    if (newLink.trim()) {
      setLinks([...links, newLink.trim()])
      setNewLink('')
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--color-card)', border: '1px solid var(--color-border)',
          borderRadius: 16, padding: 32, width: '100%', maxWidth: 520,
          maxHeight: '85vh', overflowY: 'auto',
          boxShadow: 'var(--card-shine), 0 20px 60px rgba(0,0,0,0.25)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-foreground)' }}>
            {existing ? 'Edit Project' : 'New Project'}
          </h2>
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, borderRadius: 8, border: 'none',
              background: 'transparent', cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              color: 'var(--color-muted-foreground)',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Name */}
            <div>
              <label style={labelStyle}>Name</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                style={inputStyle}
                placeholder="Project name..."
                autoFocus
              />
            </div>

            {/* Description */}
            <div>
              <label style={labelStyle}>Description</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={4}
                style={{
                  ...inputStyle, height: 'auto', padding: 12,
                  resize: 'none', lineHeight: 1.5,
                }}
                placeholder="What's this project about?"
              />
            </div>

            {/* Status */}
            <div>
              <label style={labelStyle}>Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as KanbanStatus)}
                style={inputStyle}
              >
                <option value="backlog">Backlog</option>
                <option value="planned">Planned</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            {/* Git Repo */}
            <div>
              <label style={labelStyle}>Git Repository</label>
              <input
                value={gitRepoUrl}
                onChange={e => setGitRepoUrl(e.target.value)}
                style={inputStyle}
                placeholder="https://github.com/..."
              />
            </div>

            {/* Local Path */}
            <div>
              <label style={labelStyle}>Local Project Folder</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={localPath}
                  onChange={e => setLocalPath(e.target.value)}
                  style={{ ...inputStyle, flex: 1 }}
                  placeholder="C:\Projects\my-app"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const folder = await window.electronAPI.pickFolder()
                    if (folder) setLocalPath(folder)
                  }}
                  style={{
                    padding: '0 12px', height: 38, border: '1px solid var(--color-border)',
                    borderRadius: 8, cursor: 'pointer', display: 'flex',
                    alignItems: 'center', gap: 6, fontSize: 12,
                    background: 'var(--color-secondary)', color: 'var(--color-foreground)',
                  }}
                >
                  <FolderOpen size={14} /> Browse
                </button>
              </div>
            </div>

            {/* Categories */}
            <CategoryPicker selected={categories} onChange={setCategories} />

            {/* Links */}
            <div>
              <label style={labelStyle}>Links</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: links.length > 0 ? 12 : 0 }}>
                <input
                  value={newLink}
                  onChange={e => setNewLink(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addLink())}
                  style={{ ...inputStyle, flex: 1 }}
                  placeholder="https://..."
                />
                <button
                  type="button" onClick={addLink}
                  style={{
                    padding: '0 16px', height: 38, fontSize: 13, fontWeight: 500,
                    background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                    border: 'none', borderRadius: 8, cursor: 'pointer',
                  }}
                >
                  Add
                </button>
              </div>
              {links.map((link, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{
                    flex: 1, fontSize: 12, color: 'var(--link)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    padding: '4px 10px', background: 'var(--color-secondary)', borderRadius: 6,
                  }}>
                    {link}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLinks(links.filter((_, j) => j !== i))}
                    style={{
                      width: 24, height: 24, border: 'none', background: 'transparent',
                      cursor: 'pointer', color: 'var(--color-muted-foreground)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div style={{
            display: 'flex', justifyContent: 'flex-end', gap: 10,
            marginTop: 28, paddingTop: 20,
            borderTop: '1px solid var(--color-border)',
          }}>
            <button
              type="button" onClick={onClose}
              style={{
                padding: '10px 20px', fontSize: 13, fontWeight: 500, borderRadius: 8,
                border: '1px solid var(--color-border)', background: 'transparent',
                color: 'var(--color-muted-foreground)', cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                padding: '10px 24px', fontSize: 13, fontWeight: 500, borderRadius: 8,
                border: 'none', background: 'var(--color-primary)',
                color: 'var(--color-primary-foreground)', cursor: 'pointer',
              }}
            >
              {existing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
