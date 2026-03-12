import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Folder, File, ChevronRight, ArrowUp, ArrowLeft, ArrowRight, HardDrive,
  RefreshCw, ExternalLink, FolderOpen, MessageSquare, Search, Copy,
  FileText, FileImage, FileCode, FileSpreadsheet, Paperclip,
  Plus, X, Pencil, Check, GripVertical
} from 'lucide-react'
import type { FileEntry } from '../../types'

// ─── File icon by extension ─────
function fileIcon(name: string) {
  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : ''
  if (!ext) return <File size={14} style={{ color: 'var(--color-muted-foreground)' }} />
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp', 'ico'].includes(ext))
    return <FileImage size={14} style={{ color: '#f59e0b' }} />
  if (['ts', 'tsx', 'js', 'jsx', 'py', 'go', 'rs', 'java', 'c', 'cpp', 'h', 'css', 'html', 'json', 'yaml', 'yml', 'toml', 'xml', 'sh', 'bat', 'ps1'].includes(ext))
    return <FileCode size={14} style={{ color: '#60a5fa' }} />
  if (['xlsx', 'xls', 'csv'].includes(ext))
    return <FileSpreadsheet size={14} style={{ color: '#22c55e' }} />
  if (['pdf', 'doc', 'docx', 'txt', 'md', 'rtf'].includes(ext))
    return <FileText size={14} style={{ color: '#ef4444' }} />
  return <File size={14} style={{ color: 'var(--color-muted-foreground)' }} />
}

function formatSize(bytes: number): string {
  if (bytes === 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

// ─── Custom styled checkbox ─────
function StyledCheckbox({ checked, onClick }: { checked: boolean; onClick: (e: React.MouseEvent) => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        width: 14, height: 14, borderRadius: 4, flexShrink: 0, cursor: 'pointer',
        border: checked ? 'none' : '1.5px solid var(--color-muted-foreground)',
        background: checked ? '#60a5fa' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 120ms ease',
      }}
    >
      {checked && (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2 5L4.5 7.5L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  )
}

interface QuickDir {
  label: string
  path: string
}

interface Props {
  onAskAI?: (query: string) => void
}

export default function FileExplorer({ onAskAI }: Props) {
  const [currentPath, setCurrentPath] = useState('')
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; entry: FileEntry } | null>(null)
  const [pathInput, setPathInput] = useState('')
  const [editingPath, setEditingPath] = useState(false)
  const [quickDirs, setQuickDirs] = useState<QuickDir[]>([])
  const [editingQuickDirs, setEditingQuickDirs] = useState(false)
  const [addingQuickDir, setAddingQuickDir] = useState(false)
  const [newQuickLabel, setNewQuickLabel] = useState('')
  const [newQuickPath, setNewQuickPath] = useState('')
  const [editingQuickIdx, setEditingQuickIdx] = useState<number | null>(null)
  const [editQuickLabel, setEditQuickLabel] = useState('')
  const [editQuickPath, setEditQuickPath] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const [hoveredEntry, setHoveredEntry] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigatingRef = useRef(false)

  // Init
  useEffect(() => {
    const init = async () => {
      const home = await window.electronAPI.getHomeDir()
      const saved = await window.electronAPI.getQuickDirs()

      if (saved && saved.length > 0) {
        // Parse saved: stored as "label|path" strings
        const parsed = saved.map(s => {
          const sep = s.indexOf('|')
          if (sep === -1) return { label: s.split(/[\\/]/).pop() || s, path: s }
          return { label: s.substring(0, sep), path: s.substring(sep + 1) }
        })
        setQuickDirs(parsed)
        setCurrentPath(parsed[0].path)
        setPathInput(parsed[0].path)
      } else {
        // Default: .work directory
        const workDir = home
        const defaults: QuickDir[] = [
          { label: '.work', path: workDir },
          { label: 'Home', path: home },
          { label: 'Desktop', path: home + '\\Desktop' },
          { label: 'Downloads', path: home + '\\Downloads' },
        ]
        setQuickDirs(defaults)
        setCurrentPath(workDir)
        setPathInput(workDir)
        persistQuickDirs(defaults)
      }
    }
    init()
  }, [])

  const persistQuickDirs = (dirs: QuickDir[]) => {
    window.electronAPI.setQuickDirs(dirs.map(d => `${d.label}|${d.path}`))
  }

  const loadDir = useCallback(async (dirPath: string) => {
    setLoading(true)
    setError(null)
    setSearchQuery('')
    try {
      const result = await window.electronAPI.listDirectory(dirPath)
      if (result.success) {
        setEntries(result.items)
        setSelectedPaths(new Set())
      } else {
        setError(result.error || 'Failed to read directory')
        setEntries([])
      }
    } catch (err) {
      setError('Failed to access directory')
      setEntries([])
    }
    setLoading(false)
  }, [])

  // Navigate to a path — push to history
  const navigateTo = useCallback((dirPath: string) => {
    navigatingRef.current = true
    setCurrentPath(dirPath)
    setPathInput(dirPath)
    setHistory(prev => {
      const next = [...prev.slice(0, historyIdx + 1), dirPath]
      setHistoryIdx(next.length - 1)
      return next
    })
  }, [historyIdx])

  // Load directory when path changes
  useEffect(() => {
    if (currentPath) loadDir(currentPath)
  }, [currentPath, loadDir])

  // Init history with first path
  useEffect(() => {
    if (currentPath && history.length === 0) {
      setHistory([currentPath])
      setHistoryIdx(0)
    }
  }, [currentPath, history.length])

  const goBack = () => {
    if (historyIdx > 0) {
      const newIdx = historyIdx - 1
      setHistoryIdx(newIdx)
      setCurrentPath(history[newIdx])
      setPathInput(history[newIdx])
    }
  }

  const goForward = () => {
    if (historyIdx < history.length - 1) {
      const newIdx = historyIdx + 1
      setHistoryIdx(newIdx)
      setCurrentPath(history[newIdx])
      setPathInput(history[newIdx])
    }
  }

  const navigateUp = () => {
    // Handle Windows drive root (e.g. C:\)
    if (/^[A-Za-z]:\\?$/.test(currentPath)) return
    const parent = currentPath.replace(/[\\/][^\\/]+[\\/]?$/, '')
    // Ensure we don't navigate above drive letter
    const result = parent || currentPath.match(/^[A-Za-z]:/)?.[0] + '\\'
    if (result && result !== currentPath) navigateTo(result)
  }

  const handleDoubleClick = (entry: FileEntry) => {
    if (entry.isDirectory) {
      navigateTo(entry.path)
    } else {
      window.electronAPI.openPath(entry.path)
    }
  }

  const handleClick = (entry: FileEntry, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey) {
      // Ctrl+click: toggle selection
      toggleSelect(entry.path, e)
    } else if (e.shiftKey && selectedPaths.size > 0) {
      // Shift+click: range select
      const lastSelected = Array.from(selectedPaths).pop()
      const lastIdx = entries.findIndex(en => en.path === lastSelected)
      const currIdx = entries.findIndex(en => en.path === entry.path)
      if (lastIdx >= 0 && currIdx >= 0) {
        const [start, end] = lastIdx < currIdx ? [lastIdx, currIdx] : [currIdx, lastIdx]
        const newSelected = new Set(selectedPaths)
        for (let i = start; i <= end; i++) newSelected.add(entries[i].path)
        setSelectedPaths(newSelected)
      }
    } else {
      // Single click on folder = navigate, on file = select
      if (entry.isDirectory) {
        navigateTo(entry.path)
      } else {
        setSelectedPaths(new Set([entry.path]))
      }
    }
  }

  const handlePathSubmit = () => {
    setEditingPath(false)
    if (pathInput.trim() && pathInput.trim() !== currentPath) {
      navigateTo(pathInput.trim())
    }
  }

  const toggleSelect = (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setSelectedPaths(prev => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const handleContextMenu = (e: React.MouseEvent, entry: FileEntry) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, entry })
  }

  useEffect(() => {
    if (!contextMenu) return
    const handler = () => setContextMenu(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [contextMenu])

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); goBack() }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); goForward() }
      if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); navigateUp() }
      if (e.key === 'Backspace' && !(e.target instanceof HTMLInputElement)) { navigateUp() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  const askAIAbout = (entry: FileEntry) => {
    if (!onAskAI) return
    if (entry.isDirectory) {
      onAskAI(`Tell me about the folder: ${entry.path}`)
    } else {
      // Read file content and send to AI
      window.electronAPI.readFileContent(entry.path, 30000).then(result => {
        if (result.success && result.content) {
          const truncNote = result.truncated ? `\n(File truncated, showing first ${formatSize(30000)} of ${formatSize(result.totalSize || 0)})` : ''
          onAskAI!(`File: ${entry.path}${truncNote}\n\`\`\`\n${result.content}\n\`\`\`\nPlease analyze this file.`)
        } else {
          onAskAI!(`Tell me about this file: ${entry.path}`)
        }
      })
    }
  }

  const askAIAboutCurrent = () => {
    if (onAskAI) onAskAI(`Describe the contents and structure of this folder: ${currentPath}`)
  }

  const askAIAboutSelected = () => {
    if (onAskAI && selectedPaths.size > 0) {
      const paths = Array.from(selectedPaths).join(', ')
      onAskAI(`Tell me about these files: ${paths}`)
    }
  }

  // Quick dir management
  const handleAddQuickDir = () => {
    if (!newQuickLabel.trim() || !newQuickPath.trim()) return
    const updated = [...quickDirs, { label: newQuickLabel.trim(), path: newQuickPath.trim() }]
    setQuickDirs(updated)
    persistQuickDirs(updated)
    setNewQuickLabel(''); setNewQuickPath(''); setAddingQuickDir(false)
  }

  const handleDeleteQuickDir = (idx: number) => {
    const updated = quickDirs.filter((_, i) => i !== idx)
    setQuickDirs(updated)
    persistQuickDirs(updated)
  }

  const handleEditQuickDir = (idx: number) => {
    setEditingQuickIdx(idx)
    setEditQuickLabel(quickDirs[idx].label)
    setEditQuickPath(quickDirs[idx].path)
  }

  const handleSaveQuickDir = (idx: number) => {
    if (!editQuickLabel.trim() || !editQuickPath.trim()) return
    const updated = [...quickDirs]
    updated[idx] = { label: editQuickLabel.trim(), path: editQuickPath.trim() }
    setQuickDirs(updated)
    persistQuickDirs(updated)
    setEditingQuickIdx(null)
  }

  const handlePickQuickDirPath = async (setter: (path: string) => void) => {
    const folder = await window.electronAPI.pickFolder()
    if (folder) setter(folder)
  }

  const addCurrentAsQuickDir = () => {
    const label = currentPath.split(/[\\/]/).pop() || currentPath
    const updated = [...quickDirs, { label, path: currentPath }]
    setQuickDirs(updated)
    persistQuickDirs(updated)
  }

  const filtered = searchQuery
    ? entries.filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : entries

  const pathParts = currentPath.split(/[\\/]/).filter(Boolean)

  return (
    <div ref={containerRef} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--color-foreground)', margin: 0 }}>Files</h1>
        <div style={{ display: 'flex', gap: 4 }}>
          {selectedPaths.size > 0 && onAskAI && (
            <button onClick={askAIAboutSelected} style={{
              display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6,
              border: '1px solid rgba(192,132,252,0.3)', background: 'rgba(192,132,252,0.1)',
              color: '#c084fc', cursor: 'pointer', fontSize: 11, fontWeight: 500,
            }}>
              <MessageSquare size={11} /> Ask AI ({selectedPaths.size})
            </button>
          )}
          {onAskAI && (
            <button onClick={askAIAboutCurrent} title="Ask AI about this folder" style={{
              width: 28, height: 28, borderRadius: 6, border: '1px solid var(--color-border)',
              background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--color-muted-foreground)',
            }}>
              <MessageSquare size={13} />
            </button>
          )}
          <button onClick={() => loadDir(currentPath)} title="Refresh" style={{
            width: 28, height: 28, borderRadius: 6, border: '1px solid var(--color-border)',
            background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-muted-foreground)',
          }}>
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Navigation bar: back/forward/up + breadcrumb */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 4, padding: '4px 6px', borderRadius: 8,
        background: 'var(--color-input)', border: '1px solid var(--color-border)', minHeight: 32,
      }}>
        <button onClick={goBack} disabled={historyIdx <= 0} title="Back (Alt+Left)" style={{
          width: 24, height: 24, borderRadius: 4, border: 'none', background: 'transparent',
          cursor: historyIdx > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: historyIdx > 0 ? 'var(--color-foreground)' : 'var(--color-muted-foreground)', opacity: historyIdx > 0 ? 1 : 0.3,
        }}>
          <ArrowLeft size={14} />
        </button>
        <button onClick={goForward} disabled={historyIdx >= history.length - 1} title="Forward (Alt+Right)" style={{
          width: 24, height: 24, borderRadius: 4, border: 'none', background: 'transparent',
          cursor: historyIdx < history.length - 1 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: historyIdx < history.length - 1 ? 'var(--color-foreground)' : 'var(--color-muted-foreground)', opacity: historyIdx < history.length - 1 ? 1 : 0.3,
        }}>
          <ArrowRight size={14} />
        </button>
        <button onClick={navigateUp} title="Up (Alt+Up / Backspace)" style={{
          width: 24, height: 24, borderRadius: 4, border: 'none', background: 'transparent',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--color-foreground)',
        }}>
          <ArrowUp size={14} />
        </button>
        <div style={{ width: 1, height: 16, background: 'var(--color-border)', margin: '0 2px' }} />
        {editingPath ? (
          <input
            value={pathInput}
            onChange={e => setPathInput(e.target.value)}
            onBlur={handlePathSubmit}
            onKeyDown={e => { if (e.key === 'Enter') handlePathSubmit(); if (e.key === 'Escape') { setEditingPath(false); setPathInput(currentPath) } }}
            autoFocus
            style={{
              flex: 1, border: 'none', background: 'transparent', outline: 'none',
              fontSize: 12, color: 'var(--color-foreground)', fontFamily: 'inherit',
            }}
          />
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1, overflow: 'hidden', cursor: 'pointer' }}
            onClick={() => setEditingPath(true)}>
            <HardDrive size={11} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0, marginRight: 4 }} />
            {pathParts.map((part, idx) => (
              <span key={idx} style={{ display: 'flex', alignItems: 'center' }}>
                {idx > 0 && <ChevronRight size={10} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />}
                <button onClick={(e) => {
                  e.stopPropagation()
                  const target = pathParts.slice(0, idx + 1).join('\\')
                  const drive = target.match(/^([A-Za-z]):?/) ? target.replace(/^([A-Za-z]):?/, '$1:') : target
                  navigateTo(drive)
                }} style={{
                  border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px 3px', borderRadius: 3,
                  fontSize: 12, color: idx === pathParts.length - 1 ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
                  fontWeight: idx === pathParts.length - 1 ? 600 : 400, whiteSpace: 'nowrap',
                }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  {part}
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Quick access bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
        {quickDirs.map((dir, idx) => (
          <button key={idx} onClick={() => navigateTo(dir.path)} title={dir.path} style={{
            padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 500,
            border: '1px solid var(--color-border)', cursor: 'pointer',
            background: currentPath === dir.path ? 'var(--color-foreground)' : 'transparent',
            color: currentPath === dir.path ? 'var(--color-background)' : 'var(--color-muted-foreground)',
            display: 'flex', alignItems: 'center', gap: 4, transition: 'all 120ms',
          }}
            onMouseEnter={e => { if (currentPath !== dir.path) e.currentTarget.style.background = 'var(--color-accent)' }}
            onMouseLeave={e => { if (currentPath !== dir.path) e.currentTarget.style.background = 'transparent' }}
          >
            <Folder size={10} /> {dir.label}
          </button>
        ))}
        <button onClick={() => setEditingQuickDirs(!editingQuickDirs)} title="Edit quick access" style={{
          width: 24, height: 24, borderRadius: 6, border: '1px solid var(--color-border)',
          background: editingQuickDirs ? 'var(--color-foreground)' : 'transparent',
          color: editingQuickDirs ? 'var(--color-background)' : 'var(--color-muted-foreground)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Pencil size={10} />
        </button>
        {!editingQuickDirs && (
          <button onClick={addCurrentAsQuickDir} title="Pin current folder" style={{
            width: 24, height: 24, borderRadius: 6, border: '1px solid var(--color-border)',
            background: 'transparent', color: 'var(--color-muted-foreground)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Plus size={11} />
          </button>
        )}
      </div>

      {/* Quick dir editor */}
      {editingQuickDirs && (
        <div style={{
          padding: 10, borderRadius: 8, background: 'var(--color-card)',
          border: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: 6,
        }}>
          <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-muted-foreground)' }}>
            Quick Access Folders
          </div>
          {quickDirs.map((dir, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {editingQuickIdx === idx ? (
                <>
                  <input value={editQuickLabel} onChange={e => setEditQuickLabel(e.target.value)} placeholder="Label"
                    style={{ width: 80, height: 26, padding: '0 6px', fontSize: 11, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 4, outline: 'none', color: 'var(--color-foreground)' }} />
                  <input value={editQuickPath} onChange={e => setEditQuickPath(e.target.value)} placeholder="Path"
                    style={{ flex: 1, height: 26, padding: '0 6px', fontSize: 11, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 4, outline: 'none', color: 'var(--color-foreground)' }} />
                  <button onClick={() => handlePickQuickDirPath(setEditQuickPath)} style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid var(--color-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                    <FolderOpen size={11} />
                  </button>
                  <button onClick={() => handleSaveQuickDir(idx)} style={{ width: 24, height: 24, borderRadius: 4, border: 'none', background: '#22c55e', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                    <Check size={11} />
                  </button>
                  <button onClick={() => setEditingQuickIdx(null)} style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid var(--color-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                    <X size={11} />
                  </button>
                </>
              ) : (
                <>
                  <Folder size={12} style={{ color: '#f59e0b', flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', minWidth: 60 }}>{dir.label}</span>
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{dir.path}</span>
                  <button onClick={() => handleEditQuickDir(idx)} style={{ width: 22, height: 22, borderRadius: 4, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                    <Pencil size={10} />
                  </button>
                  <button onClick={() => handleDeleteQuickDir(idx)} style={{ width: 22, height: 22, borderRadius: 4, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                    <X size={10} />
                  </button>
                </>
              )}
            </div>
          ))}

          {/* Add new */}
          {addingQuickDir ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input value={newQuickLabel} onChange={e => setNewQuickLabel(e.target.value)} placeholder="Label" autoFocus
                onKeyDown={e => { if (e.key === 'Enter') handleAddQuickDir(); if (e.key === 'Escape') setAddingQuickDir(false) }}
                style={{ width: 80, height: 26, padding: '0 6px', fontSize: 11, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 4, outline: 'none', color: 'var(--color-foreground)' }} />
              <input value={newQuickPath} onChange={e => setNewQuickPath(e.target.value)} placeholder="Path"
                onKeyDown={e => { if (e.key === 'Enter') handleAddQuickDir(); if (e.key === 'Escape') setAddingQuickDir(false) }}
                style={{ flex: 1, height: 26, padding: '0 6px', fontSize: 11, background: 'var(--color-input)', border: '1px solid var(--color-border)', borderRadius: 4, outline: 'none', color: 'var(--color-foreground)' }} />
              <button onClick={() => handlePickQuickDirPath(setNewQuickPath)} style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid var(--color-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                <FolderOpen size={11} />
              </button>
              <button onClick={handleAddQuickDir} style={{ width: 24, height: 24, borderRadius: 4, border: 'none', background: '#22c55e', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                <Check size={11} />
              </button>
              <button onClick={() => { setAddingQuickDir(false); setNewQuickLabel(''); setNewQuickPath('') }} style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid var(--color-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                <X size={11} />
              </button>
            </div>
          ) : (
            <button onClick={() => setAddingQuickDir(true)} style={{
              display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 4,
              border: '1px dashed var(--color-border)', background: 'transparent',
              cursor: 'pointer', fontSize: 11, color: 'var(--color-muted-foreground)',
            }}>
              <Plus size={10} /> Add folder
            </button>
          )}
        </div>
      )}

      {/* Search */}
      <div style={{ position: 'relative' }}>
        <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted-foreground)' }} />
        <input
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Filter files..."
          style={{
            width: '100%', height: 30, paddingLeft: 30, paddingRight: 10, fontSize: 12,
            background: 'var(--color-input)', border: '1px solid var(--color-border)',
            borderRadius: 6, outline: 'none', color: 'var(--color-foreground)',
          }}
        />
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', fontSize: 12 }}>
          {error}
        </div>
      )}

      {/* File list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {loading ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--color-muted-foreground)', fontSize: 12 }}>Loading...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--color-muted-foreground)', fontSize: 12 }}>
            {searchQuery ? 'No files match filter' : 'Empty folder'}
          </div>
        ) : (
          filtered.map(entry => {
            const isSelected = selectedPaths.has(entry.path)
            const isHovered = hoveredEntry === entry.path
            return (
              <div
                key={entry.path}
                onClick={e => handleClick(entry, e)}
                onDoubleClick={() => handleDoubleClick(entry)}
                onContextMenu={e => handleContextMenu(e, entry)}
                onMouseEnter={() => setHoveredEntry(entry.path)}
                onMouseLeave={() => setHoveredEntry(null)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px', borderRadius: 6,
                  cursor: 'pointer', fontSize: 13, color: 'var(--color-foreground)',
                  background: isSelected ? 'rgba(96,165,250,0.12)' : isHovered ? 'var(--color-accent)' : 'transparent',
                  border: isSelected ? '1px solid rgba(96,165,250,0.25)' : '1px solid transparent',
                  transition: 'background 80ms',
                  userSelect: 'none',
                }}
              >
                {/* Checkbox */}
                <StyledCheckbox checked={isSelected} onClick={e => toggleSelect(entry.path, e)} />
                {/* Icon */}
                {entry.isDirectory
                  ? <Folder size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
                  : fileIcon(entry.name)
                }
                {/* Name */}
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: entry.isDirectory ? 500 : 400 }}>
                  {entry.name}
                </span>
                {/* Modified */}
                {entry.modified && (
                  <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)', flexShrink: 0, opacity: isHovered ? 1 : 0.6 }}>
                    {new Date(entry.modified).toLocaleDateString()}
                  </span>
                )}
                {/* Size */}
                {!entry.isDirectory && entry.size > 0 && (
                  <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)', flexShrink: 0, minWidth: 50, textAlign: 'right' }}>
                    {formatSize(entry.size)}
                  </span>
                )}
                {/* Quick AI action */}
                {onAskAI && isHovered && (
                  <button onClick={e => { e.stopPropagation(); askAIAbout(entry) }} title="Ask AI" style={{
                    width: 20, height: 20, borderRadius: 4, border: 'none', background: 'rgba(192,132,252,0.15)',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#c084fc',
                  }}>
                    <MessageSquare size={10} />
                  </button>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Context menu */}
      {contextMenu && (
        <div style={{
          position: 'fixed', left: contextMenu.x, top: contextMenu.y, zIndex: 100,
          background: 'var(--color-card)', border: '1px solid var(--color-border)',
          borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.3)', overflow: 'hidden', minWidth: 180,
        }}>
          {[
            { label: 'Open', icon: <ExternalLink size={12} />, action: () => { if (contextMenu.entry.isDirectory) navigateTo(contextMenu.entry.path); else window.electronAPI.openPath(contextMenu.entry.path) } },
            { label: 'Show in Explorer', icon: <FolderOpen size={12} />, action: () => window.electronAPI.showItemInFolder(contextMenu.entry.path) },
            { label: 'Copy path', icon: <Copy size={12} />, action: () => navigator.clipboard.writeText(contextMenu.entry.path) },
            ...(contextMenu.entry.isDirectory ? [{ label: 'Pin to quick access', icon: <Plus size={12} />, action: () => {
              const label = contextMenu.entry.name
              const updated = [...quickDirs, { label, path: contextMenu.entry.path }]
              setQuickDirs(updated)
              persistQuickDirs(updated)
            }}] : []),
            ...(onAskAI ? [{ label: 'Ask AI about this', icon: <MessageSquare size={12} />, action: () => askAIAbout(contextMenu.entry) }] : []),
            ...(onAskAI && !contextMenu.entry.isDirectory ? [{ label: 'Send to AI chat', icon: <Paperclip size={12} />, action: () => { if (onAskAI) onAskAI(`[file:${contextMenu.entry.path}]\nPlease analyze this file.`) } }] : []),
          ].map((item, idx) => (
            <button key={idx} onClick={() => { item.action(); setContextMenu(null) }} style={{
              display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 14px',
              border: 'none', cursor: 'pointer', fontSize: 12, background: 'transparent',
              color: 'var(--color-foreground)', textAlign: 'left',
            }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Stats */}
      <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', padding: '4px 0' }}>
        {filtered.length} items{selectedPaths.size > 0 ? ` • ${selectedPaths.size} selected` : ''} • {filtered.filter(e => e.isDirectory).length} folders, {filtered.filter(e => !e.isDirectory).length} files
      </div>
    </div>
  )
}
