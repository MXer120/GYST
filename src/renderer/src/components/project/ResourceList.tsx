import { useState } from 'react'
import { nanoid } from 'nanoid'
import { Plus, X, ExternalLink, Globe, Pencil, Loader2, ChevronDown, ChevronRight, BookOpen } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Resource } from '../../types'

interface Props {
  projectId: string
  resources: Resource[]
}

export default function ResourceList({ projectId, resources }: Props) {
  const { addResource, updateResource, deleteResource, resourceTypes, addResourceType } = useProjectStore()
  const [expanded, setExpanded] = useState(true)
  const [adding, setAdding] = useState(false)
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [favicon, setFavicon] = useState<string | null>(null)
  const [type, setType] = useState(resourceTypes[0] || '')
  const [newType, setNewType] = useState('')
  const [fetched, setFetched] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editType, setEditType] = useState('')
  const [filterType, setFilterType] = useState<string | null>(null)

  const fetchMeta = async () => {
    if (!url.trim()) return
    setLoading(true)
    try {
      const meta = await window.electronAPI.fetchOgMetadata(url.trim())
      setTitle(meta.title || '')
      setDescription(meta.description || '')
      setImage(meta.image || null)
      setFavicon(meta.favicon || null)
      setFetched(true)
    } catch {
      setFetched(true)
    }
    setLoading(false)
  }

  const handleAdd = () => {
    if (!url.trim()) return
    const finalType = newType.trim() || type
    if (newType.trim()) addResourceType(newType.trim())
    addResource(projectId, {
      id: nanoid(), url: url.trim(), title: title || url.trim(),
      description, image, favicon,
      type: finalType, addedAt: new Date().toISOString(),
    })
    resetForm()
  }

  const resetForm = () => {
    setUrl(''); setTitle(''); setDescription(''); setImage(null)
    setFavicon(null); setType(resourceTypes[0] || ''); setNewType('')
    setFetched(false); setAdding(false)
  }

  const startEdit = (r: Resource) => {
    setEditingId(r.id); setEditTitle(r.title); setEditDesc(r.description); setEditType(r.type)
  }

  const saveEdit = (id: string) => {
    updateResource(projectId, id, { title: editTitle, description: editDesc, type: editType })
    setEditingId(null)
  }

  const filtered = filterType ? resources.filter(r => r.type === filterType) : resources
  const usedTypes = [...new Set(resources.map(r => r.type))]

  return (
    <div style={{ marginBottom: 36 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <button
          onClick={() => setExpanded(!expanded)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          {expanded ? <ChevronDown size={14} style={{ color: 'var(--color-muted-foreground)' }} /> : <ChevronRight size={14} style={{ color: 'var(--color-muted-foreground)' }} />}
          <BookOpen size={14} style={{ color: 'var(--color-muted-foreground)' }} />
          <span style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
          }}>
            Resources
          </span>
        </button>
        <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>{resources.length}</span>
        <button
          onClick={() => setAdding(true)}
          style={{
            width: 24, height: 24, borderRadius: 6, border: 'none',
            background: 'transparent', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-muted-foreground)', marginLeft: 'auto',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <Plus size={14} />
        </button>
      </div>

      {expanded && (
        <>
          {/* Type filter pills */}
          {usedTypes.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              <button
                onClick={() => setFilterType(null)}
                style={{
                  padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 500,
                  border: '1px solid var(--color-border)', cursor: 'pointer',
                  background: !filterType ? 'var(--color-foreground)' : 'transparent',
                  color: !filterType ? 'var(--color-background)' : 'var(--color-muted-foreground)',
                }}
              >All</button>
              {usedTypes.map(t => (
                <button
                  key={t}
                  onClick={() => setFilterType(filterType === t ? null : t)}
                  style={{
                    padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 500,
                    border: '1px solid var(--color-border)', cursor: 'pointer',
                    background: filterType === t ? 'var(--color-foreground)' : 'transparent',
                    color: filterType === t ? 'var(--color-background)' : 'var(--color-muted-foreground)',
                  }}
                >{t}</button>
              ))}
            </div>
          )}

          {/* Resource cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(resource => (
              <div
                key={resource.id}
                onMouseEnter={() => setHoveredId(resource.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  borderRadius: 10, overflow: 'hidden',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-card)',
                  transition: 'border-color 120ms',
                  borderColor: hoveredId === resource.id ? 'var(--color-ring)' : 'var(--color-border)',
                }}
              >
                {editingId === resource.id ? (
                  <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                      style={{ width: '100%', height: 32, padding: '0 10px', fontSize: 13, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 6, outline: 'none', color: 'var(--color-foreground)' }}
                    />
                    <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2}
                      style={{ width: '100%', padding: 10, fontSize: 12, resize: 'none', background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 6, outline: 'none', color: 'var(--color-foreground)' }}
                    />
                    <select value={editType} onChange={e => setEditType(e.target.value)}
                      style={{ height: 30, padding: '0 8px', fontSize: 12, borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-input)', color: 'var(--color-foreground)', outline: 'none' }}
                    >
                      {resourceTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => saveEdit(resource.id)}
                        style={{ padding: '4px 12px', fontSize: 12, borderRadius: 6, border: 'none', background: 'var(--color-primary)', color: 'var(--color-primary-foreground)', cursor: 'pointer' }}
                      >Save</button>
                      <button onClick={() => setEditingId(null)}
                        style={{ padding: '4px 12px', fontSize: 12, borderRadius: 6, border: '1px solid var(--color-border)', background: 'transparent', color: 'var(--color-muted-foreground)', cursor: 'pointer' }}
                      >Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', cursor: 'pointer' }} onClick={() => window.electronAPI.openExternal(resource.url)}>
                    {/* OG Image preview */}
                    {resource.image && (
                      <div style={{ width: 140, minHeight: 80, flexShrink: 0, background: 'var(--color-secondary)' }}>
                        <img src={resource.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={e => (e.currentTarget.style.display = 'none')}
                        />
                      </div>
                    )}
                    {/* Content */}
                    <div style={{ flex: 1, padding: 14, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        {resource.favicon ? (
                          <img src={resource.favicon} alt="" style={{ width: 14, height: 14, borderRadius: 2, flexShrink: 0 }}
                            onError={e => { e.currentTarget.style.display = 'none' }}
                          />
                        ) : (
                          <Globe size={14} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                        )}
                        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {resource.title || resource.url}
                        </span>
                        <span style={{
                          fontSize: 10, fontWeight: 500, padding: '1px 8px', borderRadius: 20,
                          background: 'var(--color-secondary)', color: 'var(--color-muted-foreground)',
                          flexShrink: 0, marginLeft: 'auto',
                        }}>
                          {resource.type}
                        </span>
                      </div>
                      {resource.description && (
                        <p style={{
                          fontSize: 12, color: 'var(--color-muted-foreground)', lineHeight: 1.4,
                          display: '-webkit-box', WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical', overflow: 'hidden',
                          marginBottom: 4,
                        }}>
                          {resource.description}
                        </p>
                      )}
                      <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', opacity: 0.7 }}>
                        {new URL(resource.url).hostname}
                      </span>
                    </div>
                    {/* Actions */}
                    <div
                      style={{
                        display: 'flex', flexDirection: 'column', gap: 2, padding: 8,
                        opacity: hoveredId === resource.id ? 1 : 0, transition: 'opacity 120ms',
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      <button onClick={() => startEdit(resource)}
                        style={{ width: 24, height: 24, borderRadius: 4, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}
                      ><Pencil size={11} /></button>
                      <button onClick={() => deleteResource(projectId, resource.id)}
                        style={{ width: 24, height: 24, borderRadius: 4, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-destructive)' }}
                      ><X size={12} /></button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add resource form */}
          {adding && (
            <div style={{
              marginTop: 8, padding: 16, borderRadius: 10,
              background: 'var(--color-card)', border: '1px solid var(--color-border)',
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* URL + fetch */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    placeholder="Paste URL..."
                    autoFocus
                    style={{
                      flex: 1, height: 36, padding: '0 12px', fontSize: 13,
                      background: 'var(--color-input)', border: '1px solid var(--color-border)',
                      borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                    }}
                    onKeyDown={e => e.key === 'Enter' && !fetched && fetchMeta()}
                  />
                  <button
                    onClick={fetchMeta}
                    disabled={loading || !url.trim()}
                    style={{
                      padding: '0 14px', height: 36, fontSize: 12, fontWeight: 500,
                      borderRadius: 6, border: 'none', cursor: 'pointer',
                      background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                      opacity: loading || !url.trim() ? 0.5 : 1,
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}
                  >
                    {loading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Globe size={14} />}
                    Fetch
                  </button>
                </div>

                {/* Preview if fetched */}
                {fetched && image && (
                  <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--color-border)', maxHeight: 160 }}>
                    <img src={image} alt="" style={{ width: '100%', objectFit: 'cover' }}
                      onError={e => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}

                {/* Title */}
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Title"
                  style={{
                    width: '100%', height: 34, padding: '0 10px', fontSize: 13,
                    background: 'var(--color-input)', border: '1px solid var(--color-border)',
                    borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                  }}
                />

                {/* Description */}
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Description (optional)"
                  rows={2}
                  style={{
                    width: '100%', padding: 10, fontSize: 12, resize: 'none',
                    background: 'var(--color-input)', border: '1px solid var(--color-border)',
                    borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                  }}
                />

                {/* Type selector + create new */}
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    value={type}
                    onChange={e => setType(e.target.value)}
                    style={{
                      height: 32, padding: '0 8px', fontSize: 12, borderRadius: 6,
                      border: '1px solid var(--color-border)', background: 'var(--color-input)',
                      color: 'var(--color-foreground)', outline: 'none',
                    }}
                  >
                    {resourceTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>or</span>
                  <input
                    value={newType}
                    onChange={e => setNewType(e.target.value)}
                    placeholder="New type..."
                    style={{
                      flex: 1, height: 32, padding: '0 10px', fontSize: 12,
                      background: 'var(--color-input)', border: '1px solid var(--color-border)',
                      borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                    }}
                  />
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
                  <button onClick={resetForm}
                    style={{ padding: '7px 16px', fontSize: 12, borderRadius: 6, border: '1px solid var(--color-border)', background: 'transparent', color: 'var(--color-muted-foreground)', cursor: 'pointer' }}
                  >Cancel</button>
                  <button onClick={handleAdd}
                    style={{ padding: '7px 16px', fontSize: 12, borderRadius: 6, border: 'none', background: 'var(--color-primary)', color: 'var(--color-primary-foreground)', cursor: 'pointer' }}
                  >Add Resource</button>
                </div>
              </div>
            </div>
          )}

          {resources.length === 0 && !adding && (
            <button
              onClick={() => setAdding(true)}
              style={{
                width: '100%', padding: 20, borderRadius: 10,
                border: '2px dashed var(--color-border)', background: 'transparent',
                color: 'var(--color-muted-foreground)', cursor: 'pointer',
                fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
            >
              <Plus size={14} /> Add first resource
            </button>
          )}
        </>
      )}

      {/* Spinner keyframes */}
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
