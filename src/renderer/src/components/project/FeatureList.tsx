import { useState, useRef, useEffect } from 'react'
import { nanoid } from 'nanoid'
import { Plus, X, ChevronDown, ChevronRight, Zap, Bug, Archive } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Feature, FeatureStatus, FeatureKind, Project, SubFeature } from '../../types'

interface Props {
  projectId: string
  features: Feature[]
}

const statusOptions: { value: FeatureStatus; label: string; bg: string; text: string }[] = [
  { value: 'planned', label: 'Planned', bg: 'rgba(245,158,11,0.15)', text: '#f59e0b' },
  { value: 'in-progress', label: 'In Progress', bg: 'rgba(59,130,246,0.15)', text: '#3b82f6' },
  { value: 'done', label: 'Done', bg: 'rgba(34,197,94,0.15)', text: '#22c55e' },
]

const statusColors: Record<FeatureStatus, { bg: string; text: string }> = {
  planned: { bg: 'rgba(245,158,11,0.15)', text: '#f59e0b' },
  'in-progress': { bg: 'rgba(59,130,246,0.15)', text: '#3b82f6' },
  done: { bg: 'rgba(34,197,94,0.15)', text: '#22c55e' },
}

function StatusDropdown({ value, onChange }: { value: FeatureStatus; onChange: (s: FeatureStatus) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const current = statusColors[value]
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(!open)} style={{
        fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 6,
        border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
        background: current.bg, color: current.text, outline: 'none',
      }}>
        {statusOptions.find(s => s.value === value)?.label}
        <ChevronDown size={10} />
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 50,
          background: 'var(--color-card)', border: '1px solid var(--color-border)',
          borderRadius: 8, boxShadow: 'var(--card-shine), 0 8px 24px rgba(0,0,0,0.15)', overflow: 'hidden', minWidth: 120,
        }}>
          {statusOptions.map(opt => (
            <button key={opt.value} onClick={() => { onChange(opt.value); setOpen(false) }} style={{
              display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '7px 12px',
              border: 'none', cursor: 'pointer', fontSize: 12,
              background: value === opt.value ? 'var(--color-sidebar-accent)' : 'transparent',
              color: 'var(--color-foreground)', textAlign: 'left',
            }}
              onMouseEnter={e => { if (value !== opt.value) e.currentTarget.style.background = 'var(--color-accent)' }}
              onMouseLeave={e => { if (value !== opt.value) e.currentTarget.style.background = 'transparent' }}
            >
              <span style={{
                width: 8, height: 8, borderRadius: '50%', background: opt.text, flexShrink: 0,
              }} />
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function FeatureList({ projectId, features }: Props) {
  const { addFeature, updateFeature, deleteFeature, addSubFeature, updateSubFeature, deleteSubFeature, projects } = useProjectStore()
  const [generatingId, setGeneratingId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(true)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newStatus, setNewStatus] = useState<FeatureStatus>('planned')
  const [newKind, setNewKind] = useState<FeatureKind>('feature')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [filterKind, setFilterKind] = useState<FeatureKind | null>(null)
  const [addingSubId, setAddingSubId] = useState<string | null>(null)
  const [newSubName, setNewSubName] = useState('')
  const [hoveredSubId, setHoveredSubId] = useState<string | null>(null)
  const [archiveExpanded, setArchiveExpanded] = useState(false)

  const handleAddSub = (featureId: string) => {
    if (!newSubName.trim()) return
    addSubFeature(projectId, featureId, { id: nanoid(), name: newSubName.trim(), done: false })
    setNewSubName('')
    setAddingSubId(null)
  }

  const handleAdd = () => {
    if (!newName.trim()) return
    const featureId = nanoid()
    const name = newName.trim()
    const desc = newDesc.trim()
    addFeature(projectId, { id: featureId, name, description: desc, status: newStatus, kind: newKind })
    setNewName(''); setNewDesc(''); setNewStatus('planned'); setNewKind('feature'); setAdding(false)

    // Auto-generate description if empty
    if (!desc) {
      setGeneratingId(featureId)
      const project = projects.find((p: Project) => p.id === projectId)
      const ctx = JSON.stringify({
        name: project?.name, description: project?.description,
        features: project?.features.map(f => f.name) || [],
      })
      window.electronAPI.geminiGenerateDescription(name, ctx).then(generated => {
        if (generated) updateFeature(projectId, featureId, { description: generated })
        setGeneratingId(null)
      }).catch(() => setGeneratingId(null))
    }
  }

  const startEdit = (f: Feature) => {
    setEditingId(f.id); setEditName(f.name); setEditDesc(f.description)
  }

  const saveEdit = (featureId: string) => {
    if (editName.trim()) {
      updateFeature(projectId, featureId, { name: editName.trim(), description: editDesc.trim() })
    }
    setEditingId(null)
  }

  const featuresList = features.map(f => ({ ...f, kind: f.kind || 'feature' as FeatureKind }))
  const activeFeatures = featuresList.filter(f => f.status !== 'done')
  const archivedFeatures = featuresList.filter(f => f.status === 'done')
  const filteredActive = filterKind ? activeFeatures.filter(f => f.kind === filterKind) : activeFeatures
  const filteredArchived = filterKind ? archivedFeatures.filter(f => f.kind === filterKind) : archivedFeatures
  const doneCount = archivedFeatures.length
  const bugCount = featuresList.filter(f => f.kind === 'bug').length
  const featureCount = featuresList.filter(f => f.kind === 'feature').length

  return (
    <div style={{ marginBottom: 36 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, background: 'none',
            border: 'none', cursor: 'pointer', padding: 0,
          }}
        >
          {expanded ? <ChevronDown size={14} style={{ color: 'var(--color-muted-foreground)' }} /> : <ChevronRight size={14} style={{ color: 'var(--color-muted-foreground)' }} />}
          <Zap size={14} style={{ color: 'var(--color-muted-foreground)' }} />
          <span style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
          }}>
            Features & Bugs
          </span>
        </button>
        {features.length > 0 && (
          <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
            {doneCount}/{features.length}
          </span>
        )}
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

      {/* Kind filter */}
      {features.length > 0 && expanded && (bugCount > 0 && featureCount > 0) && (
        <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
          {([null, 'feature', 'bug'] as (FeatureKind | null)[]).map(k => (
            <button key={k || 'all'} onClick={() => setFilterKind(k)} style={{
              padding: '2px 10px', borderRadius: 20, fontSize: 10, fontWeight: 500,
              border: '1px solid var(--color-border)', cursor: 'pointer',
              background: filterKind === k ? 'var(--color-foreground)' : 'transparent',
              color: filterKind === k ? 'var(--color-background)' : 'var(--color-muted-foreground)',
            }}>
              {k === null ? `All (${features.length})` : k === 'feature' ? `Features (${featureCount})` : `Bugs (${bugCount})`}
            </button>
          ))}
        </div>
      )}

      {/* Progress */}
      {features.length > 0 && expanded && (
        <div style={{
          height: 5, borderRadius: 4, marginBottom: 14,
          background: 'var(--color-secondary)', overflow: 'hidden',
        }}>
          <div style={{
            height: '100%', borderRadius: 4, transition: 'width 300ms ease',
            width: `${(doneCount / features.length) * 100}%`,
            background: 'var(--success)',
          }} />
        </div>
      )}

      {expanded && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filteredActive.map(feature => (
              <div
                key={feature.id}
                onMouseEnter={() => setHoveredId(feature.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  padding: 14, borderRadius: 10,
                  background: 'var(--color-card)',
                  border: '1px solid var(--color-border)',
                  boxShadow: 'var(--card-glow)',
                  transition: 'border-color 120ms',
                  borderColor: hoveredId === feature.id ? 'var(--color-ring)' : 'var(--color-border)',
                }}
              >
                {editingId === feature.id ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      style={{
                        width: '100%', height: 32, padding: '0 10px', fontSize: 13,
                        background: 'var(--color-input)', border: '1px solid var(--color-border)',
                        borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                      }}
                      autoFocus
                      onKeyDown={e => e.key === 'Enter' && saveEdit(feature.id)}
                    />
                    <textarea
                      value={editDesc}
                      onChange={e => setEditDesc(e.target.value)}
                      rows={2}
                      style={{
                        width: '100%', padding: 10, fontSize: 12, resize: 'none',
                        background: 'var(--color-input)', border: '1px solid var(--color-border)',
                        borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => saveEdit(feature.id)}
                        style={{
                          padding: '4px 12px', fontSize: 12, borderRadius: 6, border: 'none',
                          background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                          cursor: 'pointer',
                        }}
                      >Save</button>
                      <button
                        onClick={() => setEditingId(null)}
                        style={{
                          padding: '4px 12px', fontSize: 12, borderRadius: 6,
                          border: '1px solid var(--color-border)', background: 'transparent',
                          color: 'var(--color-muted-foreground)', cursor: 'pointer',
                        }}
                      >Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: feature.description ? 6 : 0 }}>
                      {feature.kind === 'bug' && <Bug size={13} style={{ color: '#ef4444', flexShrink: 0 }} />}
                      <span
                        style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-foreground)', flex: 1, cursor: 'pointer' }}
                        onClick={() => startEdit(feature)}
                      >
                        {feature.name}
                      </span>

                      <StatusDropdown
                        value={feature.status}
                        onChange={s => updateFeature(projectId, feature.id, { status: s })}
                      />

                      {/* Kind toggle */}
                      <button
                        onClick={() => updateFeature(projectId, feature.id, { kind: feature.kind === 'bug' ? 'feature' : 'bug' })}
                        title={feature.kind === 'bug' ? 'Convert to feature' : 'Mark as bug'}
                        style={{
                          width: 22, height: 22, borderRadius: 4, border: 'none',
                          background: 'transparent', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: feature.kind === 'bug' ? '#ef4444' : 'var(--color-muted-foreground)',
                          opacity: hoveredId === feature.id || feature.kind === 'bug' ? 1 : 0,
                        }}
                      >
                        <Bug size={11} />
                      </button>

                      <button
                        onClick={() => deleteFeature(projectId, feature.id)}
                        style={{
                          width: 22, height: 22, borderRadius: 4, border: 'none',
                          background: 'transparent', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'var(--color-muted-foreground)',
                          opacity: hoveredId === feature.id ? 1 : 0,
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                    {generatingId === feature.id ? (
                      <div style={{
                        height: 16, marginTop: 6, borderRadius: 4, width: '70%',
                        background: 'linear-gradient(90deg, var(--color-secondary) 25%, var(--color-accent) 50%, var(--color-secondary) 75%)',
                        backgroundSize: '200% 100%',
                        animation: 'shimmer 1.5s infinite',
                      }} />
                    ) : feature.description ? (
                      <p
                        style={{
                          fontSize: 12, color: 'var(--color-muted-foreground)', lineHeight: 1.5, cursor: 'pointer',
                          animation: feature.description ? 'desc-fade-in 300ms ease' : undefined,
                        }}
                        onClick={() => startEdit(feature)}
                      >
                        {feature.description}
                      </p>
                    ) : null}

                    {/* Sub-features */}
                    {(feature.subFeatures && feature.subFeatures.length > 0) && (
                      <div style={{ marginTop: 8, paddingLeft: 18 }}>
                        {feature.subFeatures.map(sub => (
                          <div
                            key={sub.id}
                            onMouseEnter={() => setHoveredSubId(sub.id)}
                            onMouseLeave={() => setHoveredSubId(null)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 6, padding: '2px 0',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={sub.done}
                              onChange={() => updateSubFeature(projectId, feature.id, sub.id, { done: !sub.done })}
                              style={{ width: 12, height: 12, cursor: 'pointer', accentColor: 'var(--success)', flexShrink: 0 }}
                            />
                            <span style={{
                              fontSize: 11, color: sub.done ? 'var(--color-muted-foreground)' : 'var(--color-foreground)',
                              textDecoration: sub.done ? 'line-through' : 'none', flex: 1,
                            }}>
                              {sub.name}
                            </span>
                            <button
                              onClick={() => deleteSubFeature(projectId, feature.id, sub.id)}
                              style={{
                                width: 16, height: 16, borderRadius: 3, border: 'none',
                                background: 'transparent', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: 'var(--color-muted-foreground)',
                                opacity: hoveredSubId === sub.id ? 1 : 0,
                                transition: 'opacity 100ms',
                              }}
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add sub-feature */}
                    {addingSubId === feature.id ? (
                      <div style={{ marginTop: 6, paddingLeft: 18, display: 'flex', gap: 4, alignItems: 'center' }}>
                        <input
                          value={newSubName}
                          onChange={e => setNewSubName(e.target.value)}
                          placeholder="Sub-item..."
                          autoFocus
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleAddSub(feature.id)
                            if (e.key === 'Escape') { setAddingSubId(null); setNewSubName('') }
                          }}
                          style={{
                            flex: 1, height: 22, padding: '0 6px', fontSize: 11,
                            background: 'var(--color-input)', border: '1px solid var(--color-border)',
                            borderRadius: 4, outline: 'none', color: 'var(--color-foreground)',
                          }}
                        />
                        <button onClick={() => handleAddSub(feature.id)} style={{
                          fontSize: 10, padding: '2px 8px', borderRadius: 4, border: 'none',
                          background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                          cursor: 'pointer',
                        }}>Add</button>
                        <button onClick={() => { setAddingSubId(null); setNewSubName('') }} style={{
                          fontSize: 10, padding: '2px 6px', borderRadius: 4, border: '1px solid var(--color-border)',
                          background: 'transparent', color: 'var(--color-muted-foreground)', cursor: 'pointer',
                        }}>Cancel</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setAddingSubId(feature.id); setNewSubName('') }}
                        style={{
                          marginTop: 4, paddingLeft: 18, fontSize: 10, color: 'var(--color-muted-foreground)',
                          background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3,
                          opacity: hoveredId === feature.id ? 1 : 0, transition: 'opacity 100ms',
                        }}
                      >
                        <Plus size={10} /> Add sub-item
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Archived (done) features */}
          {filteredArchived.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <button
                onClick={() => setArchiveExpanded(!archiveExpanded)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, background: 'none',
                  border: 'none', cursor: 'pointer', padding: 0, marginBottom: 8,
                }}
              >
                {archiveExpanded ? <ChevronDown size={12} style={{ color: 'var(--color-muted-foreground)' }} /> : <ChevronRight size={12} style={{ color: 'var(--color-muted-foreground)' }} />}
                <Archive size={12} style={{ color: 'var(--color-muted-foreground)' }} />
                <span style={{
                  fontSize: 10, fontWeight: 600, letterSpacing: '0.06em',
                  textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
                }}>
                  Done
                </span>
                <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                  {filteredArchived.length}
                </span>
              </button>
              {archiveExpanded && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {filteredArchived.map(feature => (
                    <div
                      key={feature.id}
                      onMouseEnter={() => setHoveredId(feature.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{
                        padding: 14, borderRadius: 10,
                        background: 'var(--color-card)',
                        border: '1px solid var(--color-border)',
                        boxShadow: 'var(--card-glow)',
                        opacity: 0.6,
                        transition: 'opacity 120ms, border-color 120ms',
                        ...(hoveredId === feature.id ? { opacity: 1, borderColor: 'var(--color-ring)' } : {}),
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: feature.description ? 6 : 0 }}>
                          {feature.kind === 'bug' && <Bug size={13} style={{ color: '#ef4444', flexShrink: 0 }} />}
                          <span
                            style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-foreground)', flex: 1, textDecoration: 'line-through', cursor: 'pointer' }}
                            onClick={() => startEdit(feature)}
                          >
                            {feature.name}
                          </span>
                          <StatusDropdown
                            value={feature.status}
                            onChange={s => updateFeature(projectId, feature.id, { status: s })}
                          />
                          <button
                            onClick={() => deleteFeature(projectId, feature.id)}
                            style={{
                              width: 22, height: 22, borderRadius: 4, border: 'none',
                              background: 'transparent', cursor: 'pointer',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: 'var(--color-muted-foreground)',
                              opacity: hoveredId === feature.id ? 1 : 0,
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                        {feature.description && (
                          <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)', lineHeight: 1.5, cursor: 'pointer' }} onClick={() => startEdit(feature)}>
                            {feature.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Add new form */}
          {adding && (
            <div style={{
              marginTop: 8, padding: 14, borderRadius: 10,
              background: 'var(--color-card)', border: '1px solid var(--color-border)',
              boxShadow: 'var(--card-glow)',
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Name..."
                  autoFocus
                  style={{
                    width: '100%', height: 34, padding: '0 10px', fontSize: 13,
                    background: 'var(--color-input)', border: '1px solid var(--color-border)',
                    borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                  }}
                  onKeyDown={e => e.key === 'Enter' && handleAdd()}
                />
                <textarea
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="Description (optional)..."
                  rows={2}
                  style={{
                    width: '100%', padding: 10, fontSize: 12, resize: 'none',
                    background: 'var(--color-input)', border: '1px solid var(--color-border)',
                    borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
                  }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* Kind toggle */}
                  <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--color-border)' }}>
                    {(['feature', 'bug'] as FeatureKind[]).map(k => (
                      <button key={k} onClick={() => setNewKind(k)} style={{
                        padding: '4px 10px', fontSize: 11, fontWeight: 500, border: 'none', cursor: 'pointer',
                        background: newKind === k ? 'var(--color-foreground)' : 'var(--color-input)',
                        color: newKind === k ? 'var(--color-background)' : 'var(--color-muted-foreground)',
                        display: 'flex', alignItems: 'center', gap: 4,
                      }}>
                        {k === 'bug' && <Bug size={10} />}
                        {k === 'feature' ? 'Feature' : 'Bug'}
                      </button>
                    ))}
                  </div>
                  <StatusDropdown value={newStatus} onChange={setNewStatus} />
                  <div style={{ flex: 1 }} />
                  <button
                    onClick={() => setAdding(false)}
                    style={{
                      padding: '6px 14px', fontSize: 12, borderRadius: 6,
                      border: '1px solid var(--color-border)', background: 'transparent',
                      color: 'var(--color-muted-foreground)', cursor: 'pointer',
                    }}
                  >Cancel</button>
                  <button
                    onClick={handleAdd}
                    style={{
                      padding: '6px 14px', fontSize: 12, borderRadius: 6, border: 'none',
                      background: 'var(--color-primary)', color: 'var(--color-primary-foreground)',
                      cursor: 'pointer',
                    }}
                  >Add</button>
                </div>
              </div>
            </div>
          )}

          <style>{`
            @keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
            @keyframes desc-fade-in { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: translateY(0) } }
          `}</style>

          {features.length === 0 && !adding && (
            <button
              onClick={() => setAdding(true)}
              style={{
                width: '100%', padding: '20px', borderRadius: 10,
                border: '2px dashed var(--color-border)', background: 'transparent',
                color: 'var(--color-muted-foreground)', cursor: 'pointer',
                fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
            >
              <Plus size={14} /> Add first feature or bug
            </button>
          )}
        </>
      )}
    </div>
  )
}
