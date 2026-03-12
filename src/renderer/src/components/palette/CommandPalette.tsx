import { useState, useEffect, useRef } from 'react'
import {
  Search, Sparkles, Home, List, Star, Archive, ListTodo,
  BookOpen, FolderOpen, Sun, Moon, ArrowRight, Settings, Zap, Globe
} from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Project, ActiveView } from '../../types'

type ResultItem =
  | { type: 'project'; project: Project }
  | { type: 'feature'; projectId: string; projectName: string; featureName: string; kind: string }
  | { type: 'resource'; title: string; url: string }
  | { type: 'action'; id: string; label: string; icon: React.ReactNode; run: () => void }

interface Props {
  isOpen: boolean
  onClose: () => void
  onOpenAI: (query?: string) => void
}

export default function CommandPalette({ isOpen, onClose, onOpenAI }: Props) {
  const { projects, globalResources, setView, toggleTheme, theme } = useProjectStore()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [isOpen])

  const navigate = (view: ActiveView) => { setView(view); onClose() }

  const actions: ResultItem[] = [
    { type: 'action', id: 'home', label: 'Go to Home', icon: <Home size={14} />, run: () => navigate({ type: 'home' }) },
    { type: 'action', id: 'all', label: 'Go to All Projects', icon: <List size={14} />, run: () => navigate({ type: 'all' }) },
    { type: 'action', id: 'tasks', label: 'Go to Tasks', icon: <ListTodo size={14} />, run: () => navigate({ type: 'tasks' }) },
    { type: 'action', id: 'starred', label: 'Go to Starred', icon: <Star size={14} />, run: () => navigate({ type: 'starred' }) },
    { type: 'action', id: 'archived', label: 'Go to Archive', icon: <Archive size={14} />, run: () => navigate({ type: 'archived' }) },
    { type: 'action', id: 'resources', label: 'Go to Resources', icon: <BookOpen size={14} />, run: () => navigate({ type: 'resources' }) },
    { type: 'action', id: 'settings', label: 'Go to Settings', icon: <Settings size={14} />, run: () => navigate({ type: 'settings' }) },
    { type: 'action', id: 'theme', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`, icon: theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />, run: () => { toggleTheme(); onClose() } },
  ]

  const getResults = (): ResultItem[] => {
    const q = query.toLowerCase().trim()
    if (q.startsWith('>')) {
      return actions.filter(a => a.type === 'action' && a.label.toLowerCase().includes(q.slice(1).trim()))
    }
    const results: ResultItem[] = []

    // Search projects
    const matched = q
      ? projects.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.categories.some(c => c.toLowerCase().includes(q)) || p.status.toLowerCase().includes(q))
      : projects.filter(p => !p.archived).slice(0, 5)
    const scored = matched.map(p => {
      let s = 0
      if (q && p.name.toLowerCase().includes(q)) s += 10
      if (q && p.name.toLowerCase().startsWith(q)) s += 5
      if (p.starred) s += 2
      if (p.status === 'in-progress') s += 3
      return { project: p, score: s }
    }).sort((a, b) => b.score - a.score)
    for (const { project } of scored.slice(0, 6)) results.push({ type: 'project', project })

    // Search features across projects
    if (q) {
      const featureResults: ResultItem[] = []
      for (const p of projects) {
        for (const f of p.features) {
          if (f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)) {
            featureResults.push({ type: 'feature', projectId: p.id, projectName: p.name, featureName: f.name, kind: f.kind || 'feature' })
          }
        }
      }
      results.push(...featureResults.slice(0, 4))

      // Search global resources
      const resourceResults: ResultItem[] = []
      for (const r of globalResources) {
        if (r.title.toLowerCase().includes(q) || r.url.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)) {
          resourceResults.push({ type: 'resource', title: r.title, url: r.url })
        }
      }
      results.push(...resourceResults.slice(0, 3))
    }

    // Actions
    if (q) results.push(...actions.filter(a => a.type === 'action' && a.label.toLowerCase().includes(q)).slice(0, 3))
    else results.push(...actions.slice(0, 4))
    return results
  }

  const results = getResults()
  const hasProjectResults = results.some(r => r.type === 'project' || r.type === 'feature' || r.type === 'resource')
  const showAgentFallback = query.length > 2 && !hasProjectResults

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { onClose(); return }
    if (e.key === 'Enter') {
      e.preventDefault()
      const item = results[selectedIndex]
      if (!item && showAgentFallback) { onOpenAI(query); onClose(); return }
      if (!item) return
      if (item.type === 'project') navigate({ type: 'project', projectId: item.project.id })
      else if (item.type === 'feature') navigate({ type: 'project', projectId: item.projectId })
      else if (item.type === 'resource') { window.electronAPI.openExternal(item.url); onClose() }
      else if (item.type === 'action') item.run()
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, results.length - 1)); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); return }
  }

  useEffect(() => { setSelectedIndex(0) }, [query])
  useEffect(() => {
    const el = listRef.current?.children[selectedIndex] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  if (!isOpen) return null

  const statusColors: Record<string, string> = { backlog: '#6b7280', planned: '#3b82f6', 'in-progress': '#f59e0b', done: '#22c55e' }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', paddingTop: '15vh' }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: 560, maxHeight: 420, background: 'var(--color-card)', border: '1px solid var(--color-border)',
        borderRadius: 12, overflow: 'hidden', boxShadow: 'var(--card-shine), 0 25px 50px rgba(0,0,0,0.3)',
        display: 'flex', flexDirection: 'column', alignSelf: 'flex-start',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--color-border)' }}>
          <Search size={16} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Search projects, features, resources... (> for commands)"
            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 14, color: 'var(--color-foreground)' }}
          />
          <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: 'var(--color-input)', color: 'var(--color-muted-foreground)' }}>Esc</span>
        </div>

        <div ref={listRef} style={{ overflowY: 'auto', maxHeight: 340, padding: '4px 0' }}>
          {results.map((item, i) => {
            const isSelected = i === selectedIndex
            if (item.type === 'project') {
              const p = item.project
              return (
                <div key={'p-' + p.id} onClick={() => navigate({ type: 'project', projectId: p.id })} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', cursor: 'pointer',
                  background: isSelected ? 'var(--color-sidebar-accent)' : 'transparent',
                }} onMouseEnter={() => setSelectedIndex(i)}>
                  <FolderOpen size={14} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    {p.description && <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.description}</div>}
                  </div>
                  {p.starred && <Star size={10} style={{ color: '#f59e0b', fill: '#f59e0b', flexShrink: 0 }} />}
                  <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 3, background: statusColors[p.status] + '22', color: statusColors[p.status], fontWeight: 500 }}>{p.status}</span>
                  <ArrowRight size={12} style={{ color: 'var(--color-muted-foreground)', opacity: isSelected ? 1 : 0, flexShrink: 0 }} />
                </div>
              )
            }
            if (item.type === 'feature') {
              return (
                <div key={'f-' + item.projectId + item.featureName} onClick={() => navigate({ type: 'project', projectId: item.projectId })} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', cursor: 'pointer',
                  background: isSelected ? 'var(--color-sidebar-accent)' : 'transparent',
                }} onMouseEnter={() => setSelectedIndex(i)}>
                  <Zap size={14} style={{ color: item.kind === 'bug' ? '#ef4444' : 'var(--color-muted-foreground)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.featureName}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>{item.projectName}</div>
                  </div>
                  <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 3, background: 'var(--color-secondary)', color: 'var(--color-muted-foreground)', fontWeight: 500 }}>{item.kind}</span>
                  <ArrowRight size={12} style={{ color: 'var(--color-muted-foreground)', opacity: isSelected ? 1 : 0, flexShrink: 0 }} />
                </div>
              )
            }
            if (item.type === 'resource') {
              return (
                <div key={'r-' + item.url} onClick={() => { window.electronAPI.openExternal(item.url); onClose() }} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', cursor: 'pointer',
                  background: isSelected ? 'var(--color-sidebar-accent)' : 'transparent',
                }} onMouseEnter={() => setSelectedIndex(i)}>
                  <Globe size={14} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.url}</div>
                  </div>
                  <ArrowRight size={12} style={{ color: 'var(--color-muted-foreground)', opacity: isSelected ? 1 : 0, flexShrink: 0 }} />
                </div>
              )
            }
            return (
              <div key={item.id} onClick={item.run} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', cursor: 'pointer',
                background: isSelected ? 'var(--color-sidebar-accent)' : 'transparent',
              }} onMouseEnter={() => setSelectedIndex(i)}>
                <span style={{ color: 'var(--color-muted-foreground)' }}>{item.icon}</span>
                <span style={{ fontSize: 13, color: 'var(--color-foreground)' }}>{item.label}</span>
                <ArrowRight size={12} style={{ color: 'var(--color-muted-foreground)', opacity: isSelected ? 1 : 0, marginLeft: 'auto', flexShrink: 0 }} />
              </div>
            )
          })}

          {showAgentFallback && (
            <div onClick={() => { onOpenAI(query); onClose() }} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', cursor: 'pointer', borderTop: '1px solid var(--color-border)',
            }} onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-sidebar-accent)')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
              <Sparkles size={14} style={{ color: 'var(--color-foreground)' }} />
              <span style={{ fontSize: 12, color: 'var(--color-foreground)' }}>Ask AI Agent: "{query}"</span>
              <ArrowRight size={12} style={{ color: 'var(--color-muted-foreground)', marginLeft: 'auto' }} />
            </div>
          )}

          {results.length === 0 && query.length === 0 && (
            <div style={{ padding: '16px', textAlign: 'center', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Type to search · &gt; commands
            </div>
          )}
        </div>

        <div style={{ padding: '6px 16px', borderTop: '1px solid var(--color-border)', display: 'flex', gap: 12, fontSize: 10, color: 'var(--color-muted-foreground)' }}>
          <span>↑↓ navigate</span>
          <span>↵ select</span>
          <span>&gt; commands</span>
        </div>
      </div>
    </div>
  )
}
