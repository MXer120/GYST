import { useState } from 'react'
import { nanoid } from 'nanoid'
import {
  Plus, X, ExternalLink, Globe, Pencil, Loader2, Trash2, BookOpen, Search, Settings
} from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { GlobalResource } from '../../types'

const iconBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: 6, border: 'none',
  background: 'transparent', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  color: 'var(--color-muted-foreground)', transition: 'background 120ms',
}

export default function GlobalResources() {
  const {
    globalResources, addGlobalResource, updateGlobalResource, deleteGlobalResource,
    resourceTypes, addResourceType, updateResourceType, deleteResourceType
  } = useProjectStore()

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

  const [filterType, setFilterType] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editType, setEditType] = useState('')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [showTypeManager, setShowTypeManager] = useState(false)
  const [editingTypeIdx, setEditingTypeIdx] = useState<number | null>(null)
  const [editTypeName, setEditTypeName] = useState('')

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
    addGlobalResource({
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

  const startEdit = (r: GlobalResource) => {
    setEditingId(r.id); setEditTitle(r.title); setEditDesc(r.description); setEditType(r.type)
  }
  const saveEdit = (id: string) => {
    updateGlobalResource(id, { title: editTitle, description: editDesc, type: editType })
    setEditingId(null)
  }

  // Filtering
  let filtered = globalResources
  if (filterType) filtered = filtered.filter(r => r.type === filterType)
  if (search) {
    const q = search.toLowerCase()
    filtered = filtered.filter(r =>
      r.title.toLowerCase().includes(q) || r.url.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q)
    )
  }
  const usedTypes = [...new Set(globalResources.map(r => r.type))]

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--color-foreground)', marginBottom: 4 }}>
            Resources
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>
            Websites, tools, and references to help you build
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => setShowTypeManager(!showTypeManager)}
            style={{
              ...iconBtn, width: 'auto', padding: '0 12px', gap: 6,
              fontSize: 12, border: '1px solid var(--color-border)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Settings size={13} /> Types
          </button>
          <button
            onClick={() => setAdding(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 18px', fontSize: 13, fontWeight: 500, borderRadius: 8,
              border: 'none', background: 'var(--color-primary)',
              color: 'var(--color-primary-foreground)', cursor: 'pointer',
            }}
          >
            <Plus size={15} /> Add Resource
          </button>
        </div>
      </div>

      {/* Type manager */}
      {showTypeManager && (
        <div style={{
          marginBottom: 20, padding: 16, borderRadius: 10,
          background: 'var(--color-card)', border: '1px solid var(--color-border)',
          boxShadow: 'var(--card-glow)',
        }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-foreground)', marginBottom: 12 }}>
            Manage Resource Types
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {resourceTypes.map((t, i) => (
              <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {editingTypeIdx === i ? (
                  <>
                    <input
                      value={editTypeName}
                      onChange={e => setEditTypeName(e.target.value)}
                      style={{
                        flex: 1, height: 30, padding: '0 10px', fontSize: 12,
                        background: 'var(--color-input)', border: '1px solid var(--color-border)',
                        borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                      }}
                      autoFocus
                      onKeyDown={e => {
                        if (e.key === 'Enter') { updateResourceType(t, editTypeName); setEditingTypeIdx(null) }
                        if (e.key === 'Escape') setEditingTypeIdx(null)
                      }}
                    />
                    <button onClick={() => { updateResourceType(t, editTypeName); setEditingTypeIdx(null) }}
                      style={{ ...iconBtn, width: 24, height: 24 }}>
                      <span style={{ fontSize: 11 }}>OK</span>
                    </button>
                  </>
                ) : (
                  <>
                    <span style={{
                      flex: 1, fontSize: 13, color: 'var(--color-foreground)',
                      padding: '4px 10px', borderRadius: 6, background: 'var(--color-secondary)',
                    }}>{t}</span>
                    <button onClick={() => { setEditingTypeIdx(i); setEditTypeName(t) }}
                      style={{ ...iconBtn, width: 24, height: 24 }}><Pencil size={11} /></button>
                    <button onClick={() => deleteResourceType(t)}
                      style={{ ...iconBtn, width: 24, height: 24, color: 'var(--color-destructive)' }}><X size={12} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input
              placeholder="New type name..."
              value={newType}
              onChange={e => setNewType(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && newType.trim()) { addResourceType(newType.trim()); setNewType('') } }}
              style={{
                flex: 1, height: 32, padding: '0 10px', fontSize: 12,
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
              }}
            />
            <button
              onClick={() => { if (newType.trim()) { addResourceType(newType.trim()); setNewType('') } }}
              style={{
                padding: '0 14px', height: 32, fontSize: 12, borderRadius: 6, border: 'none',
                background: 'var(--color-primary)', color: 'var(--color-primary-foreground)', cursor: 'pointer',
              }}
            >Add</button>
          </div>
        </div>
      )}

      {/* Search + filter bar */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20, marginTop: 20 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{
            position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
            color: 'var(--color-muted-foreground)',
          }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search resources..."
            style={{
              width: '100%', height: 36, paddingLeft: 32, paddingRight: 12, fontSize: 13,
              background: 'var(--color-input)', border: '1px solid var(--color-border)',
              borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
            }}
          />
        </div>
      </div>

      {/* Type filter pills */}
      {usedTypes.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
          <button
            onClick={() => setFilterType(null)}
            style={{
              padding: '4px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
              border: '1px solid var(--color-border)', cursor: 'pointer',
              background: !filterType ? 'var(--color-foreground)' : 'transparent',
              color: !filterType ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              transition: 'all 120ms',
            }}
          >All ({globalResources.length})</button>
          {usedTypes.map(t => {
            const count = globalResources.filter(r => r.type === t).length
            return (
              <button
                key={t}
                onClick={() => setFilterType(filterType === t ? null : t)}
                style={{
                  padding: '4px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
                  border: '1px solid var(--color-border)', cursor: 'pointer',
                  background: filterType === t ? 'var(--color-foreground)' : 'transparent',
                  color: filterType === t ? 'var(--color-background)' : 'var(--color-muted-foreground)',
                  transition: 'all 120ms',
                }}
              >{t} ({count})</button>
            )
          })}
        </div>
      )}

      {/* Add resource form */}
      {adding && (
        <div style={{
          marginBottom: 20, padding: 20, borderRadius: 12,
          background: 'var(--color-card)', border: '1px solid var(--color-border)',
          boxShadow: 'var(--card-glow)',
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)', marginBottom: 16 }}>
            Add Resource
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* URL + fetch */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={url} onChange={e => setUrl(e.target.value)}
                placeholder="Paste URL..." autoFocus
                style={{
                  flex: 1, height: 38, padding: '0 12px', fontSize: 13,
                  background: 'var(--color-input)', border: '1px solid var(--color-border)',
                  borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
                }}
                onKeyDown={e => e.key === 'Enter' && !fetched && fetchMeta()}
              />
              <button
                onClick={fetchMeta} disabled={loading || !url.trim()}
                style={{
                  padding: '0 16px', height: 38, fontSize: 13, fontWeight: 500,
                  borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                  opacity: loading || !url.trim() ? 0.5 : 1,
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                {loading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Globe size={14} />}
                Fetch Preview
              </button>
            </div>

            {/* OG preview */}
            {fetched && image && (
              <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--color-border)', maxHeight: 180 }}>
                <img src={image} alt="" style={{ width: '100%', objectFit: 'cover' }}
                  onError={e => (e.currentTarget.style.display = 'none')} />
              </div>
            )}

            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title"
              style={{
                width: '100%', height: 36, padding: '0 12px', fontSize: 13,
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
              }} />

            <textarea value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Description (optional)" rows={2}
              style={{
                width: '100%', padding: 12, fontSize: 13, resize: 'none',
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
              }} />

            {/* Type */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select value={type} onChange={e => setType(e.target.value)}
                style={{
                  height: 34, padding: '0 10px', fontSize: 12, borderRadius: 6,
                  border: '1px solid var(--color-border)', background: 'var(--color-input)',
                  color: 'var(--color-foreground)', outline: 'none',
                }}>
                {resourceTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>or</span>
              <input value={newType} onChange={e => setNewType(e.target.value)}
                placeholder="New type..."
                style={{
                  flex: 1, height: 34, padding: '0 10px', fontSize: 12,
                  background: 'var(--color-input)', border: '1px solid var(--color-border)',
                  borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
              <button onClick={resetForm}
                style={{
                  padding: '8px 18px', fontSize: 13, borderRadius: 8,
                  border: '1px solid var(--color-border)', background: 'transparent',
                  color: 'var(--color-muted-foreground)', cursor: 'pointer',
                }}>Cancel</button>
              <button onClick={handleAdd}
                style={{
                  padding: '8px 20px', fontSize: 13, fontWeight: 500, borderRadius: 8, border: 'none',
                  background: 'var(--color-primary)', color: 'var(--color-primary-foreground)', cursor: 'pointer',
                }}>Add Resource</button>
            </div>
          </div>
        </div>
      )}

      {/* Resource grid */}
      {filtered.length === 0 && (
        <div style={{
          textAlign: 'center', padding: '60px 20px',
          border: '2px dashed var(--color-border)', borderRadius: 16,
        }}>
          <BookOpen size={32} style={{ color: 'var(--color-muted-foreground)', marginBottom: 12, opacity: 0.5 }} />
          <p style={{ fontSize: 14, color: 'var(--color-muted-foreground)', marginBottom: 4 }}>
            {search || filterType ? 'No matching resources' : 'No resources yet'}
          </p>
          <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)', opacity: 0.7 }}>
            Add design tools, component libraries, inspiration sites, and more
          </p>
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: 14,
      }}>
        {filtered.map(resource => (
          <div
            key={resource.id}
            onMouseEnter={() => setHoveredId(resource.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{
              borderRadius: 12, overflow: 'hidden',
              border: '1px solid var(--color-border)',
              background: 'var(--color-card)',
              transition: 'border-color 120ms, box-shadow 120ms',
              borderColor: hoveredId === resource.id ? 'var(--color-ring)' : 'var(--color-border)',
              boxShadow: hoveredId === resource.id ? 'var(--card-glow), 0 4px 16px rgba(0,0,0,0.08)' : 'var(--card-glow)',
              cursor: 'pointer',
              display: 'flex', flexDirection: 'column',
            }}
            onClick={() => window.electronAPI.openExternal(resource.url)}
          >
            {/* OG Image */}
            {resource.image && (
              <div style={{ height: 140, background: 'var(--color-secondary)', overflow: 'hidden' }}>
                <img src={resource.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={e => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none' }} />
              </div>
            )}

            {/* Content */}
            <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column' }}>
              {editingId === resource.id ? (
                <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                    style={{ width: '100%', height: 30, padding: '0 10px', fontSize: 13, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 6, outline: 'none', color: 'var(--color-foreground)' }}
                    autoFocus onKeyDown={e => e.key === 'Enter' && saveEdit(resource.id)} />
                  <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2}
                    style={{ width: '100%', padding: 8, fontSize: 12, resize: 'none', background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 6, outline: 'none', color: 'var(--color-foreground)' }} />
                  <select value={editType} onChange={e => setEditType(e.target.value)}
                    style={{ height: 28, padding: '0 8px', fontSize: 11, borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-input)', color: 'var(--color-foreground)', outline: 'none' }}>
                    {resourceTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => saveEdit(resource.id)}
                      style={{ padding: '4px 12px', fontSize: 11, borderRadius: 6, border: 'none', background: 'var(--color-primary)', color: 'var(--color-primary-foreground)', cursor: 'pointer' }}>Save</button>
                    <button onClick={() => setEditingId(null)}
                      style={{ padding: '4px 12px', fontSize: 11, borderRadius: 6, border: '1px solid var(--color-border)', background: 'transparent', color: 'var(--color-muted-foreground)', cursor: 'pointer' }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Title row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    {resource.favicon ? (
                      <img src={resource.favicon} alt="" style={{ width: 16, height: 16, borderRadius: 3, flexShrink: 0 }}
                        onError={e => { e.currentTarget.style.display = 'none' }} />
                    ) : (
                      <Globe size={16} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                    )}
                    <span style={{
                      fontSize: 14, fontWeight: 500, color: 'var(--color-foreground)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
                    }}>
                      {resource.title || resource.url}
                    </span>
                  </div>

                  {/* Description */}
                  {resource.description && (
                    <p style={{
                      fontSize: 12, color: 'var(--color-muted-foreground)', lineHeight: 1.5,
                      display: '-webkit-box', WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      marginBottom: 10, flex: 1,
                    }}>
                      {resource.description}
                    </p>
                  )}

                  {/* Footer */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 'auto' }}>
                    <span style={{
                      fontSize: 11, color: 'var(--color-muted-foreground)', opacity: 0.7,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {(() => { try { return new URL(resource.url).hostname } catch { return resource.url } })()}
                    </span>
                    <span style={{
                      fontSize: 10, fontWeight: 500, padding: '2px 10px', borderRadius: 20,
                      background: 'var(--color-secondary)', color: 'var(--color-muted-foreground)',
                      marginLeft: 'auto', flexShrink: 0,
                    }}>
                      {resource.type}
                    </span>
                  </div>

                  {/* Hover actions */}
                  <div
                    onClick={e => e.stopPropagation()}
                    style={{
                      display: 'flex', gap: 4, marginTop: 10,
                      opacity: hoveredId === resource.id ? 1 : 0, transition: 'opacity 120ms',
                    }}
                  >
                    <button onClick={() => startEdit(resource)}
                      style={{ ...iconBtn, width: 26, height: 26 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    ><Pencil size={11} /></button>
                    <button onClick={() => window.electronAPI.openExternal(resource.url)}
                      style={{ ...iconBtn, width: 26, height: 26 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    ><ExternalLink size={11} /></button>
                    <button onClick={() => deleteGlobalResource(resource.id)}
                      style={{ ...iconBtn, width: 26, height: 26, color: 'var(--color-destructive)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    ><Trash2 size={11} /></button>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
