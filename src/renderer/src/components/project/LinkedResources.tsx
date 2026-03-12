import { useState, useRef, useEffect } from 'react'
import { Plus, X, ChevronDown, ChevronRight, BookOpen, Globe, ExternalLink, Search } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { GlobalResource } from '../../types'

interface Props {
  projectId: string
  linkedResourceIds: string[]
}

export default function LinkedResources({ projectId, linkedResourceIds }: Props) {
  const { globalResources, linkResource, unlinkResource } = useProjectStore()
  const [expanded, setExpanded] = useState(true)
  const [picking, setPicking] = useState(false)
  const [search, setSearch] = useState('')
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!picking) return
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPicking(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [picking])

  const ids = linkedResourceIds || []
  const linked = ids.map(id => globalResources.find(r => r.id === id)).filter((r): r is GlobalResource => !!r)
  const available = globalResources.filter(r => !ids.includes(r.id))
  const filtered = search
    ? available.filter(r => r.title.toLowerCase().includes(search.toLowerCase()) || r.url.toLowerCase().includes(search.toLowerCase()))
    : available

  return (
    <div style={{ marginBottom: 36 }}>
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
            Linked Resources
          </span>
        </button>
        <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>{linked.length}</span>
        <div style={{ position: 'relative', marginLeft: 'auto' }} ref={pickerRef}>
          <button
            onClick={() => { setPicking(!picking); setSearch('') }}
            style={{
              width: 24, height: 24, borderRadius: 6, border: 'none',
              background: 'transparent', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--color-muted-foreground)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Plus size={14} />
          </button>

          {/* Picker dropdown */}
          {picking && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 50,
              width: 340, maxHeight: 320, background: 'var(--color-card)',
              border: '1px solid var(--color-border)', borderRadius: 10,
              boxShadow: 'var(--card-shine), 0 12px 40px rgba(0,0,0,0.2)', overflow: 'hidden',
              display: 'flex', flexDirection: 'column',
            }}>
              <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Search size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search resources..."
                  autoFocus
                  style={{
                    flex: 1, border: 'none', outline: 'none', background: 'transparent',
                    fontSize: 12, color: 'var(--color-foreground)',
                  }}
                />
              </div>
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {filtered.length === 0 && (
                  <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                    {available.length === 0 ? 'All resources already linked' : 'No matching resources'}
                  </div>
                )}
                {filtered.map(r => (
                  <button key={r.id} onClick={() => { linkResource(projectId, r.id); setPicking(false) }} style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px',
                    border: 'none', cursor: 'pointer', background: 'transparent', textAlign: 'left',
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {r.favicon ? (
                      <img src={r.favicon} alt="" style={{ width: 14, height: 14, borderRadius: 2, flexShrink: 0 }}
                        onError={e => { e.currentTarget.style.display = 'none' }}
                      />
                    ) : (
                      <Globe size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.title || r.url}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.type}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {expanded && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {linked.map(resource => (
              <div key={resource.id} style={{
                borderRadius: 10, overflow: 'hidden',
                border: '1px solid var(--color-border)', background: 'var(--color-card)',
                display: 'flex', cursor: 'pointer', transition: 'border-color 120ms',
              }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
              >
                {resource.image && (
                  <div style={{ width: 100, minHeight: 60, flexShrink: 0, background: 'var(--color-secondary)' }}>
                    <img src={resource.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={e => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
                <div style={{ flex: 1, padding: 12, minWidth: 0 }} onClick={() => window.electronAPI.openExternal(resource.url)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    {resource.favicon ? (
                      <img src={resource.favicon} alt="" style={{ width: 12, height: 12, borderRadius: 2, flexShrink: 0 }}
                        onError={e => { e.currentTarget.style.display = 'none' }}
                      />
                    ) : (
                      <Globe size={12} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                    )}
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {resource.title || resource.url}
                    </span>
                    <ExternalLink size={10} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0, marginLeft: 'auto' }} />
                  </div>
                  {resource.description && (
                    <p style={{ fontSize: 11, color: 'var(--color-muted-foreground)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {resource.description}
                    </p>
                  )}
                </div>
                <button onClick={e => { e.stopPropagation(); unlinkResource(projectId, resource.id) }} style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: '0 8px',
                  color: 'var(--color-muted-foreground)', display: 'flex', alignItems: 'center',
                }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--color-muted-foreground)'}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>

          {linked.length === 0 && (
            <button
              onClick={() => { setPicking(true); setSearch('') }}
              style={{
                width: '100%', padding: 20, borderRadius: 10,
                border: '2px dashed var(--color-border)', background: 'transparent',
                color: 'var(--color-muted-foreground)', cursor: 'pointer',
                fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
            >
              <Plus size={14} /> Link a resource from your library
            </button>
          )}
        </>
      )}
    </div>
  )
}
