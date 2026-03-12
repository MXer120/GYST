import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  Sparkles, Send, X, Plus, MessageSquare, Trash2, ChevronLeft,
  FolderOpen, Star, Zap, CheckCircle2, Circle, Clock, Loader2, ArrowUpRight, AtSign, Filter,
  PanelRightOpen, PanelRightClose, Play, Bug, Globe, ExternalLink, Mic, Lightbulb, Undo2,
  Paperclip, Image, Webhook, Search, BookOpen, ChevronRight, MoreHorizontal, FolderKanban, Radio, PhoneOff
} from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Project, AIBlock, AIAction, ChatMessage, SavedChat, GeminiResponse, ActiveView, FeatureSuggestion, ChecklistItem, AISource } from '../../types'
import { nanoid } from 'nanoid'

// ─── Block Renderers ────────────────────────────────────────────
const statusColors: Record<string, string> = { backlog: '#6b7280', planned: '#3b82f6', 'in-progress': '#f59e0b', done: '#22c55e' }

// ─── AI name colors ─────
const AI_COLORS = { gemini: '#3b82f6', claude: '#f97316' } // blue, orange

// ─── Inline parser: bold, code, color, links, file paths, AI names ─────
function parseInline(text: string): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = []
  let key = 0
  // Matches: **bold**, `code`, {color:xxx}...{/color}, [label](url), bare URLs, file paths, AI names (Gemini/Claude)
  const re = /(\*\*(.+?)\*\*)|(`(.+?)`)|(\{color:(#?[\w-]+)\}([\s\S]*?)\{\/color\})|(\[([^\]]+)\]\(([^)]+)\))|(https?:\/\/[^\s<>)"]+)|((?:[A-Za-z]:\\|\/(?:home|usr|tmp|etc|var|mnt|opt)\/)[^\s<>)"*|]+)|(\b(?:@?[Gg]emini|@?[Cc]laude)\b)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    if (m[2]) {
      parts.push(<strong key={key++} style={{ fontWeight: 600 }}>{m[2]}</strong>)
    } else if (m[4]) {
      parts.push(<code key={key++} style={{ fontSize: 12, padding: '1px 5px', borderRadius: 4, background: 'rgba(255,255,255,0.07)', fontFamily: 'monospace' }}>{m[4]}</code>)
    } else if (m[5]) {
      parts.push(<span key={key++} style={{ color: m[6] }}>{m[7]}</span>)
    } else if (m[8]) {
      const url = m[10]
      parts.push(<a key={key++} onClick={() => window.electronAPI.openExternal(url)} style={{ color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer' }}>{m[9]}</a>)
    } else if (m[11]) {
      const url = m[11]
      parts.push(<a key={key++} onClick={() => window.electronAPI.openExternal(url)} style={{ color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer' }}>{url}</a>)
    } else if (m[12]) {
      const filePath = m[12]
      parts.push(
        <a key={key++} onClick={() => window.electronAPI.openPath(filePath)} title={`Open ${filePath}`}
          style={{ color: '#a78bfa', textDecoration: 'underline dotted', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
          📄 {filePath.split(/[\\/]/).pop()}
        </a>
      )
    } else if (m[13]) {
      // AI name tag: Gemini (blue) or Claude (orange)
      const name = m[13].replace('@', '')
      const isGemini = /gemini/i.test(name)
      const color = isGemini ? AI_COLORS.gemini : AI_COLORS.claude
      parts.push(
        <span key={key++} style={{
          color, fontWeight: 600, background: `${color}18`, borderRadius: 3, padding: '0 3px',
        }}>{m[13]}</span>
      )
    }
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

// ─── Link preview (shown below URLs) ─────
function LinkPreview({ url }: { url: string }) {
  const [og, setOg] = useState<{ title: string; description: string; image: string | null; favicon: string | null } | null>(null)
  useEffect(() => {
    let cancelled = false
    window.electronAPI.fetchOgMetadata(url).then(data => { if (!cancelled && data?.title) setOg(data) }).catch(() => {})
    return () => { cancelled = true }
  }, [url])
  if (!og) return null
  return (
    <div onClick={() => window.electronAPI.openExternal(url)} style={{
      display: 'flex', gap: 10, padding: 8, borderRadius: 8, margin: '4px 0',
      background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)',
      cursor: 'pointer', transition: 'border-color 150ms',
    }}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
    >
      {og.image && <img src={og.image} alt="" style={{ width: 60, height: 60, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }} />}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {og.favicon && <img src={og.favicon} alt="" style={{ width: 12, height: 12, marginRight: 4, verticalAlign: 'middle', borderRadius: 2 }} />}
          {og.title}
        </div>
        {og.description && <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', lineHeight: 1.4, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{og.description}</div>}
        <div style={{ fontSize: 10, color: '#60a5fa', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</div>
      </div>
    </div>
  )
}

// ─── File attachment chip (clickable to open) ─────
function FileChip({ filePath }: { filePath: string }) {
  const name = filePath.split(/[\\/]/).pop() || filePath
  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : ''
  const iconColor = ext === 'pdf' ? '#ef4444' : ext === 'xlsx' || ext === 'csv' ? '#22c55e' : ext === 'docx' || ext === 'doc' ? '#3b82f6' : '#a78bfa'
  return (
    <div onClick={() => window.electronAPI.openPath(filePath)} title={filePath}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8,
        background: 'rgba(255,255,255,0.05)', border: '1px solid var(--color-border)',
        cursor: 'pointer', fontSize: 12, color: 'var(--color-foreground)', margin: '2px 0',
        transition: 'border-color 150ms',
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-ring)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
    >
      <span style={{ color: iconColor, fontWeight: 600, fontSize: 10, textTransform: 'uppercase' }}>{ext || 'FILE'}</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{name}</span>
    </div>
  )
}

// ─── Nested list parser ─────
interface ListNode { text: string; type: 'bullet' | 'number' | 'letter'; children: ListNode[] }

function getIndent(line: string): number { return line.length - line.trimStart().length }
function getListType(line: string): 'bullet' | 'number' | 'letter' | null {
  const trimmed = line.trimStart()
  if (/^[-*]\s+/.test(trimmed)) return 'bullet'
  if (/^\d+[.)]\s+/.test(trimmed)) return 'number'
  if (/^[a-z][.)]\s+/i.test(trimmed)) return 'letter'
  return null
}
function getListText(line: string): string {
  return line.trimStart().replace(/^([-*]|\d+[.)]|[a-z][.)])\s+/i, '')
}

function parseNestedList(lines: string[], startIdx: number): { nodes: ListNode[]; consumed: number } {
  const nodes: ListNode[] = []
  let i = startIdx
  const baseIndent = getIndent(lines[i])

  while (i < lines.length) {
    const indent = getIndent(lines[i])
    const lt = getListType(lines[i])
    if (lt === null || indent < baseIndent) break
    if (indent > baseIndent) {
      // sub-items → attach to last node
      const sub = parseNestedList(lines, i)
      if (nodes.length > 0) nodes[nodes.length - 1].children.push(...sub.nodes)
      i += sub.consumed
      continue
    }
    nodes.push({ text: getListText(lines[i]), type: lt, children: [] })
    i++
  }
  return { nodes, consumed: i - startIdx }
}

function RenderList({ nodes }: { nodes: ListNode[] }) {
  if (!nodes.length) return null
  const type = nodes[0].type
  const Tag = type === 'bullet' ? 'ul' : 'ol'
  const listStyle = type === 'bullet' ? 'disc' : type === 'letter' ? 'lower-alpha' : 'decimal'
  return (
    <Tag style={{ margin: '2px 0', paddingLeft: 20, listStyleType: listStyle }}>
      {nodes.map((node, idx) => (
        <li key={idx} style={{ fontSize: 13, color: 'var(--color-foreground)', lineHeight: 1.65, marginBottom: 1 }}>
          {parseInline(node.text)}
          {node.children.length > 0 && <RenderList nodes={node.children} />}
        </li>
      ))}
    </Tag>
  )
}

// ─── TextBlock: tables, nested lists, link previews, file chips ─────
function TextBlock({ content }: { content: string }) {
  // Safety: never render raw JSON — try to extract meaningful text
  if (content.trim().startsWith('{') && content.includes('"blocks"')) {
    try {
      const parsed = JSON.parse(content)
      if (parsed.blocks) {
        const textBlock = parsed.blocks.find((b: { type: string; content?: string }) => b.type === 'text')
        if (textBlock?.content) return <TextBlock content={textBlock.content} />
        const actionsBlock = parsed.blocks.find((b: { type: string; description?: string }) => b.type === 'actions')
        if (actionsBlock?.description) return <TextBlock content={actionsBlock.description} />
      }
    } catch {}
    return <div style={{ fontSize: 13, color: 'var(--color-muted-foreground)', lineHeight: 1.65, fontStyle: 'italic' }}>Action processed.</div>
  }

  const lines = content.split('\n')
  const elements: JSX.Element[] = []
  const linkUrls: string[] = [] // collect URLs for previews
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Table
    if (line.includes('|') && line.split('|').filter(c => c.trim()).length >= 2) {
      const tableLines: string[] = []
      while (i < lines.length && lines[i].includes('|') && lines[i].split('|').filter(c => c.trim()).length >= 2) {
        tableLines.push(lines[i]); i++
      }
      const dataRows = tableLines.filter(r => !/^\s*\|?\s*[-:]+(\s*\|\s*[-:]+)+\s*\|?\s*$/.test(r))
      if (dataRows.length > 0) {
        const headerCells = dataRows[0].split('|').map(c => c.trim()).filter(Boolean)
        const bodyRows = dataRows.slice(1)
        elements.push(
          <div key={elements.length} style={{ overflowX: 'auto', margin: '6px 0' }}>
            <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
              <thead><tr>{headerCells.map((cell, ci) => (
                <th key={ci} style={{ textAlign: 'left', padding: '5px 10px', fontWeight: 600, borderBottom: '1px solid var(--color-border)', color: 'var(--color-foreground)' }}>{parseInline(cell)}</th>
              ))}</tr></thead>
              <tbody>{bodyRows.map((row, ri) => {
                const cells = row.split('|').map(c => c.trim()).filter(Boolean)
                return <tr key={ri}>{cells.map((cell, ci) => (
                  <td key={ci} style={{ padding: '4px 10px', borderBottom: '1px solid rgba(255,255,255,0.04)', color: 'var(--color-foreground)' }}>{parseInline(cell)}</td>
                ))}</tr>
              })}</tbody>
            </table>
          </div>
        )
      }
      continue
    }

    // File attachment line: [file:C:\path\to\file.ext]
    if (/^\s*\[file:(.+)\]\s*$/.test(line)) {
      const fp = line.match(/^\s*\[file:(.+)\]\s*$/)![1]
      elements.push(<FileChip key={elements.length} filePath={fp} />)
      i++; continue
    }

    // Headings: # H1, ## H2, ### H3
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const sizes = { 1: 18, 2: 15, 3: 13 }
      elements.push(
        <div key={elements.length} style={{
          fontSize: sizes[level as 1 | 2 | 3] || 13, fontWeight: 700, color: 'var(--color-foreground)',
          marginTop: level === 1 ? 10 : 6, marginBottom: 4, lineHeight: 1.4,
          borderBottom: level === 1 ? '1px solid var(--color-border)' : undefined,
          paddingBottom: level === 1 ? 4 : undefined,
        }}>
          {parseInline(headingMatch[2])}
        </div>
      )
      i++; continue
    }

    // Any list item (bullet, number, letter) — parse as nested
    if (getListType(line) !== null) {
      const { nodes, consumed } = parseNestedList(lines, i)
      elements.push(<RenderList key={elements.length} nodes={nodes} />)
      i += consumed; continue
    }

    // Bare URL on its own line → link preview
    const bareUrl = line.trim().match(/^(https?:\/\/[^\s]+)$/)
    if (bareUrl) {
      linkUrls.push(bareUrl[1])
      elements.push(
        <div key={elements.length}>
          <div style={{ fontSize: 13, color: 'var(--color-foreground)', lineHeight: 1.65 }}>{parseInline(line)}</div>
          <LinkPreview url={bareUrl[1]} />
        </div>
      )
      i++; continue
    }

    // Regular text
    elements.push(
      <div key={elements.length} style={{ fontSize: 13, color: 'var(--color-foreground)', lineHeight: 1.65 }}>
        {line === '' ? <br /> : parseInline(line)}
      </div>
    )
    i++
  }

  return <div style={{ overflow: 'hidden', wordBreak: 'break-word', minWidth: 0 }}>{elements}</div>
}

function ProjectsBlock({ title, projectIds, onNav }: { title: string; projectIds: string[]; onNav: (id: string) => void }) {
  const { projects } = useProjectStore()
  const matched = projectIds.map(id => projects.find(p => p.id === id)).filter((p): p is Project => !!p)
  if (!matched.length) return null
  return (
    <div>
      {title && <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-muted-foreground)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {matched.map(p => (
          <div key={p.id} onClick={() => onNav(p.id)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
            background: 'var(--color-card)', border: '1px solid var(--color-border)', transition: 'border-color 150ms, background 150ms',
          }} onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-ring)'; e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
             onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.background = 'var(--color-card)' }}>
            <FolderOpen size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            {p.starred && <Star size={9} style={{ color: '#f59e0b', fill: '#f59e0b', flexShrink: 0 }} />}
            <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: (statusColors[p.status] || '#6b7280') + '18', color: statusColors[p.status] || '#6b7280', fontWeight: 600 }}>{p.status}</span>
            <ArrowUpRight size={10} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
          </div>
        ))}
      </div>
    </div>
  )
}

function FeaturesBlock({ projectId, projectName, features, onNav }: { projectId: string; projectName: string; features: { name: string; status: string; description: string; kind?: string }[]; onNav: (id: string) => void }) {
  const sMap: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    planned: { bg: 'rgba(245,158,11,0.12)', text: '#f59e0b', icon: <Clock size={10} /> },
    'in-progress': { bg: 'rgba(59,130,246,0.12)', text: '#3b82f6', icon: <Loader2 size={10} /> },
    done: { bg: 'rgba(34,197,94,0.12)', text: '#22c55e', icon: <CheckCircle2 size={10} /> },
  }
  const doneCount = features.filter(f => f.status === 'done').length
  return (
    <div>
      <div onClick={() => onNav(projectId)} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4, cursor: 'pointer' }}
        onMouseEnter={e => { e.currentTarget.style.opacity = '0.7' }} onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}>
        <Zap size={11} style={{ color: '#f59e0b' }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-foreground)' }}>{projectName}</span>
        <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>{doneCount}/{features.length}</span>
        <ArrowUpRight size={9} style={{ color: 'var(--color-muted-foreground)' }} />
      </div>
      <div style={{ height: 3, borderRadius: 2, background: 'var(--color-secondary)', overflow: 'hidden', marginBottom: 6 }}>
        <div style={{ height: '100%', borderRadius: 2, width: `${features.length ? (doneCount / features.length) * 100 : 0}%`, background: '#22c55e', transition: 'width 300ms ease' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {features.map((f, i) => {
          const s = sMap[f.status] || sMap.planned
          return (
            <div key={i} onClick={() => onNav(projectId)} style={{
              padding: '6px 10px', borderRadius: 6, background: 'var(--color-card)', border: '1px solid var(--color-border)',
              cursor: 'pointer', transition: 'border-color 150ms, background 150ms',
            }} onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-ring)'; e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
               onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.background = 'var(--color-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {f.kind === 'bug' && <Bug size={10} style={{ color: '#ef4444', flexShrink: 0 }} />}
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', flex: 1 }}>{f.name}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 9, fontWeight: 600, padding: '2px 6px', borderRadius: 4, background: s.bg, color: s.text }}>{s.icon} {f.status}</span>
              </div>
              {f.description && <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', marginTop: 2 }}>{f.description}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TodosBlock({ projectId, projectName, todos, onNav }: { projectId: string; projectName: string; todos: { text: string; done: boolean }[]; onNav: (id: string) => void }) {
  const doneCount = todos.filter(t => t.done).length
  return (
    <div>
      <div onClick={() => onNav(projectId)} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4, cursor: 'pointer' }}
        onMouseEnter={e => { e.currentTarget.style.opacity = '0.7' }} onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}>
        <CheckCircle2 size={11} style={{ color: '#22c55e' }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-foreground)' }}>{projectName}</span>
        <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>{doneCount}/{todos.length}</span>
        <ArrowUpRight size={9} style={{ color: 'var(--color-muted-foreground)' }} />
      </div>
      <div style={{ height: 3, borderRadius: 2, background: 'var(--color-secondary)', overflow: 'hidden', marginBottom: 6 }}>
        <div style={{ height: '100%', borderRadius: 2, width: `${todos.length ? (doneCount / todos.length) * 100 : 0}%`, background: '#22c55e', transition: 'width 300ms ease' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {todos.map((t, i) => (
          <div key={i} onClick={() => onNav(projectId)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 4, cursor: 'pointer',
            transition: 'background 120ms',
          }} onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
             onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}>
            {t.done ? <CheckCircle2 size={12} style={{ color: '#22c55e', flexShrink: 0 }} /> : <Circle size={12} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />}
            <span style={{ fontSize: 12, color: t.done ? 'var(--color-muted-foreground)' : 'var(--color-foreground)', textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? 0.5 : 1 }}>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function SummaryBlock({ title, items }: { title: string; items: { label: string; value: string; color?: string }[] }) {
  return (
    <div>
      {title && <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-muted-foreground)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 4 }}>
        {items.map((item, i) => (
          <div key={i} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--color-card)', border: '1px solid var(--color-border)' }}>
            <div style={{ fontSize: 9, color: 'var(--color-muted-foreground)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{item.label}</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: item.color || 'var(--color-foreground)', marginTop: 2 }}>{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ResourcesBlock({ title, resources }: { title: string; resources: { title: string; url: string; type: string; description: string; favicon?: string | null }[] }) {
  if (!resources?.length) return null
  return (
    <div>
      {title && <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-muted-foreground)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {resources.map((r, i) => (
          <div key={i} onClick={() => window.electronAPI.openExternal(r.url)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
            background: 'var(--color-card)', border: '1px solid var(--color-border)', transition: 'border-color 150ms, background 150ms',
          }} onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-ring)'; e.currentTarget.style.background = 'var(--color-sidebar-accent)' }}
             onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.background = 'var(--color-card)' }}>
            {r.favicon ? <img src={r.favicon} alt="" style={{ width: 14, height: 14, borderRadius: 2, flexShrink: 0 }} /> : <Globe size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
              {r.description && <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>{r.description}</div>}
            </div>
            <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: 'rgba(139,92,246,0.12)', color: '#8b5cf6', fontWeight: 600, flexShrink: 0 }}>{r.type}</span>
            <ExternalLink size={10} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Feature Suggestions Block ──────────────────────────────────
function FeatureSuggestionsBlock({ projectId, projectName, suggestions, onNav }: {
  projectId: string; projectName: string; suggestions: FeatureSuggestion[]; onNav: (id: string) => void
}) {
  const { addFeature } = useProjectStore()
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set())
  const [visibleCount, setVisibleCount] = useState(0)

  useEffect(() => {
    if (visibleCount < suggestions.length) {
      const timer = setTimeout(() => setVisibleCount(c => c + 1), 500)
      return () => clearTimeout(timer)
    }
  }, [visibleCount, suggestions.length])

  const handleAdd = (s: FeatureSuggestion, idx: number) => {
    addFeature(projectId, { id: nanoid(), name: s.name, description: s.description, status: 'planned', kind: s.kind || 'feature' })
    setAddedIds(prev => new Set(prev).add(idx))
  }

  return (
    <div>
      <div onClick={() => onNav(projectId)} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6, cursor: 'pointer' }}
        onMouseEnter={e => { e.currentTarget.style.opacity = '0.7' }} onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}>
        <Lightbulb size={11} style={{ color: '#f59e0b' }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-foreground)' }}>Suggestions for {projectName}</span>
        <ArrowUpRight size={9} style={{ color: 'var(--color-muted-foreground)' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {suggestions.slice(0, visibleCount).map((s, i) => (
          <div key={i} style={{
            padding: '8px 10px', borderRadius: 8, background: 'var(--color-card)', border: '1px solid var(--color-border)',
            animation: 'ai-fade-in 300ms ease', transition: 'border-color 150ms',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {s.kind === 'bug' && <Bug size={10} style={{ color: '#ef4444', flexShrink: 0 }} />}
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', flex: 1 }}>{s.name}</span>
              <button
                onClick={() => handleAdd(s, i)}
                disabled={addedIds.has(i)}
                style={{
                  padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 4, border: 'none', cursor: addedIds.has(i) ? 'default' : 'pointer',
                  background: addedIds.has(i) ? 'rgba(34,197,94,0.15)' : 'var(--color-foreground)',
                  color: addedIds.has(i) ? '#22c55e' : 'var(--color-background)',
                  display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0,
                }}
              >
                {addedIds.has(i) ? <><CheckCircle2 size={9} /> Added</> : <><Plus size={9} /> Add</>}
              </button>
            </div>
            {s.description && <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', marginTop: 3 }}>{s.description}</div>}
            {s.reasoning && <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', marginTop: 2, fontStyle: 'italic', opacity: 0.7 }}>{s.reasoning}</div>}
          </div>
        ))}
        {visibleCount < suggestions.length && (
          <div style={{ display: 'flex', gap: 4, padding: 4 }}>
            {[0, 0.2, 0.4].map(d => <div key={d} style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--color-muted-foreground)', animation: `pulse 1.2s ease-in-out ${d}s infinite` }} />)}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Action Block ───────────────────────────────────────────────
function ActionsBlock({ description, actions, onApply }: { description: string; actions: AIAction[]; onApply: (actions: AIAction[]) => void }) {
  const [applied, setApplied] = useState(false)
  const [reverted, setReverted] = useState(false)
  const snapshotRef = useRef<Map<string, Record<string, unknown>> | null>(null)
  const { projects, updateProject } = useProjectStore()
  const autoAppliedRef = useRef(false)

  // Auto-apply on mount
  useEffect(() => {
    if (!autoAppliedRef.current) {
      autoAppliedRef.current = true
      // Snapshot affected projects before applying
      const snap = new Map<string, Record<string, unknown>>()
      for (const a of actions) {
        const p = projects.find(pr => pr.id === a.projectId)
        if (p && !snap.has(p.id)) snap.set(p.id, JSON.parse(JSON.stringify(p)))
      }
      snapshotRef.current = snap
      onApply(actions)
      setApplied(true)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const actionLabels = actions.map(a => {
    const p = projects.find(pr => pr.id === a.projectId)
    const name = p?.name || a.projectId
    switch (a.action) {
      case 'setStatus': return `Set ${name} → ${a.value}`
      case 'star': return `Star ${name}`
      case 'unstar': return `Unstar ${name}`
      case 'archive': return `Archive ${name}`
      case 'unarchive': return `Unarchive ${name}`
      case 'setGitRepo': return `Set git repo for ${name}`
      case 'addLink': return `Add link to ${name}`
      case 'removeLink': return `Remove link from ${name}`
      case 'addFeature': return `Add feature "${a.value}" to ${name}`
      case 'addBug': return `Add bug "${a.value}" to ${name}`
      case 'deleteFeature': { const f = p?.features.find(f => f.id === a.value); return `Delete ${f?.kind || 'feature'} "${f?.name || a.value}" from ${name}` }
      case 'updateFeature': { const f = p?.features.find(f => f.id === a.value); return `Update ${f?.kind || 'feature'} "${f?.name || a.value}" in ${name}` }
      case 'addTodo': return `Add task "${a.value}" to ${name}`
      case 'updateTodo': { const t = p?.todos.find(t => t.id === a.value); return `Update task "${t?.text || a.value}" in ${name}` }
      case 'deleteTodo': { const t = p?.todos.find(t => t.id === a.value); return `Delete task "${t?.text || a.value}" from ${name}` }
      case 'linkResource': return `Link resource to ${name}`
      case 'unlinkResource': return `Unlink resource from ${name}`
      case 'startProject': return `Launch ${name} in IDE`
      case 'navigate': return `Open ${name}`
      case 'createProject': return `Create new project "${a.value}"`
      case 'createProjectWithFolder': return `Create project "${a.value}" + folder in .work/`
      case 'closeApp': return `Close ${a.value}`
      case 'focusApp': return `Bring ${a.value} to front`
      case 'minimizeApp': return `Minimize ${a.value}`
      case 'gitPush': return `Push ${name} to GitHub`
      case 'webSearch': return `Search: "${a.value}"`
      case 'claudeQuery': return `Ask Claude (${a.extra?.model || 'haiku'}): "${(a.value || '').slice(0, 60)}..."`
      case 'launchApp': return `Launch ${a.value}`
      case 'addSubFeature': { const f = p?.features.find(f => f.id === a.value); return `Add sub-item "${a.extra?.name}" to ${f?.name || 'feature'}` }
      case 'updateName': return `Rename ${name} → "${a.value}"`
      case 'updateDescription': return `Update description of ${name}`
      case 'updateLocalPath': return `Set local path of ${name}`
      case 'addCategory': return `Add category "${a.value}" to ${name}`
      case 'removeCategory': return `Remove category "${a.value}" from ${name}`
      default: return `${a.action} on ${name}`
    }
  })

  return (
    <div>
      <div style={{ fontSize: 12, color: 'var(--color-foreground)', marginBottom: 6 }}>{description}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 }}>
        {actionLabels.map((label, i) => (
          <div key={i} style={{ fontSize: 11, color: 'var(--color-muted-foreground)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--color-muted-foreground)', flexShrink: 0 }} />
            {label}
          </div>
        ))}
      </div>
      {applied && !reverted ? (
        <button
          onClick={() => {
            // Revert: restore snapshots
            if (snapshotRef.current) {
              snapshotRef.current.forEach((snap, id) => {
                updateProject(id, snap)
              })
            }
            setReverted(true)
          }}
          style={{
            padding: '6px 14px', fontSize: 11, fontWeight: 600, borderRadius: 6, border: 'none', cursor: 'pointer',
            background: 'rgba(239,68,68,0.12)', color: '#ef4444',
            display: 'flex', alignItems: 'center', gap: 5, transition: 'background 200ms, color 200ms',
          }}
        >
          <Undo2 size={11} /> Revert changes
        </button>
      ) : reverted ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Undo2 size={11} /> Reverted
          </span>
          <button
            onClick={() => { onApply(actions); setReverted(false); setApplied(true) }}
            style={{
              padding: '4px 10px', fontSize: 10, fontWeight: 600, borderRadius: 5, border: 'none', cursor: 'pointer',
              background: 'var(--color-foreground)', color: 'var(--color-background)',
              display: 'flex', alignItems: 'center', gap: 4,
            }}
          >
            <Play size={10} /> Re-apply
          </button>
        </div>
      ) : (
        <button
          onClick={() => { onApply(actions); setApplied(true) }}
          style={{
            padding: '6px 14px', fontSize: 11, fontWeight: 600, borderRadius: 6, border: 'none', cursor: 'pointer',
            background: 'var(--color-foreground)', color: 'var(--color-background)',
            display: 'flex', alignItems: 'center', gap: 5, transition: 'background 200ms, color 200ms',
          }}
        >
          <Play size={11} /> Apply changes
        </button>
      )}
    </div>
  )
}

function ChecklistBlock({ title, items }: { title: string; items: ChecklistItem[] }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-foreground)', marginBottom: 6 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((item, i) => (
          <div key={item.id || i} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px',
            borderRadius: 6, background: item.status === 'working' ? 'rgba(245,158,11,0.08)' : 'transparent',
            transition: 'background 300ms',
          }}>
            {item.status === 'done' && <CheckCircle2 size={13} style={{ color: '#22c55e', flexShrink: 0 }} />}
            {item.status === 'working' && <Loader2 size={13} style={{ color: '#f59e0b', flexShrink: 0, animation: 'spin 1s linear infinite' }} />}
            {item.status === 'pending' && <Circle size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />}
            {item.status === 'error' && <X size={13} style={{ color: '#ef4444', flexShrink: 0 }} />}
            <span style={{
              fontSize: 12, color: item.status === 'done' ? 'var(--color-muted-foreground)' : 'var(--color-foreground)',
              textDecoration: item.status === 'done' ? 'line-through' : 'none',
              transition: 'color 300ms',
            }}>{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function BlockRenderer({ block, onNav, onApplyActions }: { block: AIBlock; onNav: (id: string) => void; onApplyActions: (actions: AIAction[]) => void }) {
  switch (block.type) {
    case 'text': return <TextBlock content={block.content} />
    case 'projects': return <ProjectsBlock title={block.title} projectIds={block.projectIds} onNav={onNav} />
    case 'features': return <FeaturesBlock projectId={block.projectId} projectName={block.projectName} features={block.features} onNav={onNav} />
    case 'todos': return <TodosBlock projectId={block.projectId} projectName={block.projectName} todos={block.todos} onNav={onNav} />
    case 'summary': return <SummaryBlock title={block.title} items={block.items} />
    case 'resources': return <ResourcesBlock title={block.title} resources={block.resources} />
    case 'featureSuggestions': return <FeatureSuggestionsBlock projectId={block.projectId} projectName={block.projectName} suggestions={block.suggestions} onNav={onNav} />
    case 'actions': return <ActionsBlock description={block.description} actions={block.actions} onApply={onApplyActions} />
    case 'checklist': return <ChecklistBlock title={block.title} items={block.items} />
    default: return null
  }
}

// ─── Delegation Tag (collapsible — shows prompt on click) ───
function DelegationTag({ delegation, inline }: { delegation: NonNullable<import('../../types').ChatMessage['delegation']>; inline?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const toName = delegation.to === 'claude' ? 'Claude' : 'Gemini'
  const statusIcon = delegation.status === 'done'
    ? <CheckCircle2 size={10} style={{ color: '#22c55e', flexShrink: 0 }} />
    : delegation.status === 'error'
    ? <X size={10} style={{ color: '#ef4444', flexShrink: 0 }} />
    : delegation.status === 'working'
    ? <Loader2 size={10} style={{ color: 'var(--color-muted-foreground)', animation: 'spin 1s linear infinite', flexShrink: 0 }} />
    : <Clock size={10} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />

  return (
    <div
      onClick={() => setExpanded(!expanded)}
      style={{
        borderRadius: 6, border: '1px solid var(--color-border)',
        background: 'rgba(255,255,255,0.03)', cursor: 'pointer',
        overflow: 'hidden', transition: 'all 200ms ease',
        marginTop: inline ? 6 : 0,
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', gap: 5, padding: '4px 8px',
        fontSize: 10, color: 'var(--color-muted-foreground)', fontWeight: 500,
      }}>
        {statusIcon}
        <ChevronRight size={9} style={{
          transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
          transition: 'transform 200ms ease', flexShrink: 0,
        }} />
        <span>Delegated to <strong style={{ color: 'var(--color-foreground)', fontWeight: 600 }}>{toName}</strong></span>
        {delegation.status === 'working' && (
          <div style={{ display: 'flex', gap: 2, marginLeft: 2 }}>
            {[0, 0.15, 0.3].map(d => <div key={d} style={{ width: 3, height: 3, borderRadius: '50%', background: 'var(--color-muted-foreground)', animation: `pulse 1.2s ease-in-out ${d}s infinite` }} />)}
          </div>
        )}
        {delegation.status === 'done' && (
          <span style={{ fontSize: 8, color: '#22c55e', marginLeft: 'auto' }}>done</span>
        )}
        {delegation.status === 'error' && (
          <span style={{ fontSize: 8, color: '#ef4444', marginLeft: 'auto' }}>failed</span>
        )}
      </div>
      {expanded && (
        <div style={{
          padding: '0 8px 6px 24px', fontSize: 10, lineHeight: 1.4,
          color: 'var(--color-muted-foreground)', borderTop: '1px solid var(--color-border)',
          animation: 'ai-fade-in 150ms ease',
        }}>
          {delegation.prompt}
        </div>
      )}
    </div>
  )
}

// ─── Mention helpers ────────────────────────────────────────────
interface Mention { project: Project; start: number; end: number }
interface AIMention { ai: AISource; start: number; end: number }
type MentionResult = { kind: 'project'; project: Project } | { kind: 'ai'; ai: AISource; label: string }

function renderMsgMentions(content: string, mentionNames: string[]): React.ReactNode {
  // Highlight project @mentions AND AI names (Gemini/Claude) in user messages
  const parts: React.ReactNode[] = []
  let key = 0
  // Combined regex: project @mentions + AI names (with or without @)
  const mentionPattern = mentionNames.length > 0
    ? new RegExp(`(${mentionNames.map(n => `@${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).join('|')})|(@?\\b(?:Gemini|Claude|gemini|claude)\\b)`, 'g')
    : /(@?\b(?:Gemini|Claude|gemini|claude)\b)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = mentionPattern.exec(content)) !== null) {
    if (m.index > last) parts.push(<span key={key++}>{content.slice(last, m.index)}</span>)
    const matched = m[0]
    if (/gemini/i.test(matched)) {
      parts.push(<span key={key++} style={{ fontWeight: 700, color: AI_COLORS.gemini, background: `${AI_COLORS.gemini}25`, borderRadius: 3, padding: '0 3px' }}>{matched}</span>)
    } else if (/claude/i.test(matched)) {
      parts.push(<span key={key++} style={{ fontWeight: 700, color: AI_COLORS.claude, background: `${AI_COLORS.claude}25`, borderRadius: 3, padding: '0 3px' }}>{matched}</span>)
    } else {
      // Project mention
      parts.push(<span key={key++} style={{ fontWeight: 700, background: 'rgba(255,255,255,0.2)', borderRadius: 3, padding: '0 2px' }}>{matched}</span>)
    }
    last = m.index + matched.length
  }
  if (last < content.length) parts.push(<span key={key++}>{content.slice(last)}</span>)
  return parts.length > 0 ? <>{parts}</> : content
}

// ─── Main AI Panel ──────────────────────────────────────────────
interface Props {
  isOpen: boolean
  onClose: () => void
  mode: 'float' | 'sidebar'
  onToggleMode: () => void
  initialQuery?: string
  voiceSendRef?: React.MutableRefObject<((text: string, voice: boolean) => void) | null>
}

export default function AIPanel({ isOpen, onClose, mode, onToggleMode, initialQuery, voiceSendRef }: Props) {
  const { projects, globalResources, setView, updateProject, toggleStar, toggleArchive, setStatus,
    addFeature, updateFeature, deleteFeature, addTodo, updateTodo, deleteTodo,
    linkResource, unlinkResource, addProject, addSubFeature, activeView, addHook } = useProjectStore()
  const [view, setLocalView] = useState<'chat' | 'history'>('chat')
  const [chatId, setChatId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatProjectIds, setChatProjectIds] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  const [savedChats, setSavedChats] = useState<SavedChat[]>([])
  const [filterProjectId, setFilterProjectId] = useState<string | null>(null)
  const [filterVoice, setFilterVoice] = useState(false)
  const [isVoiceChat, setIsVoiceChat] = useState(false)
  const [mentions, setMentions] = useState<Mention[]>([])
  const [aiMentions, setAIMentions] = useState<AIMention[]>([])
  const [mentionMode, setMentionMode] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionStart, setMentionStart] = useState(-1)
  const [mentionSelIdx, setMentionSelIdx] = useState(0)
  const [morphDir, setMorphDir] = useState<'none' | 'to-sidebar' | 'to-float'>('none')
  const [activeAI, setActiveAI] = useState<AISource | 'both' | undefined>('gemini')
  // + menu & prompt modifiers
  const [plusMenuOpen, setPlusMenuOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [attachedFiles, setAttachedFiles] = useState<string[]>([])
  const [attachedImages, setAttachedImages] = useState<string[]>([])
  const [modDeepResearch, setModDeepResearch] = useState(false)
  const [modWebSearch, setModWebSearch] = useState(false)
  const [modProjekt, setModProjekt] = useState<string | null>(null) // projectId
  const [hookCreating, setHookCreating] = useState(false)
  const [hookTitle, setHookTitle] = useState('')
  const [hookTrigger, setHookTrigger] = useState<string>('custom')
  const [hookMessage, setHookMessage] = useState('')
  const plusMenuRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const pendingInitialQuery = useRef<string | null>(null)
  const prevMode = useRef(mode)

  // ─── Gemini Live conversation state ───
  const [liveActive, setLiveActive] = useState(false)
  const [liveConnecting, setLiveConnecting] = useState(false)
  const [liveInputText, setLiveInputText] = useState('')   // current turn's accumulated input
  const [liveOutputText, setLiveOutputText] = useState('')  // current turn's accumulated output
  const [liveDelegations, setLiveDelegations] = useState<string[]>([]) // active delegation labels
  const liveStreamRef = useRef<MediaStream | null>(null)
  const liveContextRef = useRef<AudioContext | null>(null)
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null)
  // Playback: AudioContext-based streaming for smooth audio
  const livePlayCtxRef = useRef<AudioContext | null>(null)
  const liveNextTimeRef = useRef(0)
  // Accumulation refs (for use inside callbacks without stale closures)
  const liveInputAccRef = useRef('')
  const liveOutputAccRef = useRef('')
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  // Refs for functions used in Live delegation callbacks (defined later in component)
  const buildContextRef = useRef<() => string>(() => '')
  const buildGeminiHistoryRef = useRef<(msgs: ChatMessage[]) => { role: string; text: string }[]>(() => [])
  const queryClaudeRef = useRef<(prompt: string, mentions: string[], msgs: ChatMessage[]) => Promise<ChatMessage>>(async () => ({ role: 'ai' as const, source: 'claude' as const, content: '', blocks: [] }))
  const applyActionsRef = useRef<(actions: AIAction[]) => void>(() => {})

  // Morph animation when switching modes
  useEffect(() => {
    if (prevMode.current !== mode && isOpen) {
      setMorphDir(mode === 'sidebar' ? 'to-sidebar' : 'to-float')
      const timer = setTimeout(() => setMorphDir('none'), 400)
      prevMode.current = mode
      return () => clearTimeout(timer)
    }
    prevMode.current = mode
  }, [mode, isOpen])

  // Close plus menu on click outside
  useEffect(() => {
    if (!plusMenuOpen) return
    const handler = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false); setMoreMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [plusMenuOpen])

  useEffect(() => {
    if (isOpen) {
      window.electronAPI.getGeminiKeys().then(k => setHasKey(k && k.length > 0))
      if (initialQuery) {
        setChatId(null); setMessages([]); setChatProjectIds([]); setMentions([])
        setLocalView('chat')
        setQuery(initialQuery)
        pendingInitialQuery.current = initialQuery
      } else {
        setTimeout(() => inputRef.current?.focus(), 100)
      }
    }
  }, [isOpen, initialQuery])

  const navToProject = useCallback((id: string) => { setView({ type: 'project', projectId: id } as ActiveView) }, [setView])

  // ─── Gemini Live: stream PCM chunks through AudioContext for gapless playback ───
  const playLivePcmChunk = useCallback((pcmBase64: string) => {
    try {
      // Decode base64 to Int16 PCM
      const binary = atob(pcmBase64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const int16 = new Int16Array(bytes.buffer)

      // Create/reuse playback AudioContext at 24kHz (Gemini output rate)
      if (!livePlayCtxRef.current || livePlayCtxRef.current.state === 'closed') {
        livePlayCtxRef.current = new AudioContext({ sampleRate: 24000 })
        liveNextTimeRef.current = 0
      }
      const ctx = livePlayCtxRef.current

      // Convert Int16 to Float32
      const float32 = new Float32Array(int16.length)
      for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768

      // Create audio buffer and schedule it
      const buffer = ctx.createBuffer(1, float32.length, 24000)
      buffer.getChannelData(0).set(float32)
      const source = ctx.createBufferSource()
      source.buffer = buffer

      // Schedule seamlessly after previous chunk
      const now = ctx.currentTime
      const startTime = Math.max(now, liveNextTimeRef.current)
      liveNextTimeRef.current = startTime + buffer.duration

      source.connect(ctx.destination)
      source.start(startTime)
    } catch (e) { console.warn('[LIVE] Playback error:', e) }
  }, [])

  // ─── Start Gemini Live ───
  const startLive = useCallback(async () => {
    setLiveConnecting(true)
    setLiveInputText('')
    setLiveOutputText('')
    setLiveDelegations([])
    liveNextTimeRef.current = 0
    liveInputAccRef.current = ''
    liveOutputAccRef.current = ''

    // Helper: fire text Gemini with user's voice input
    const delegateToTextGemini = (prompt: string) => {
      console.log('[LIVE-DELEGATE] Sending to text Gemini:', prompt)

      // Add delegation tag to chat (user message already added by turn-complete)
      setMessages(prev => [
        ...prev,
        { role: 'ai', source: 'gemini', content: '', delegation: { from: 'gemini', to: 'gemini', prompt, status: 'working' } },
      ])
      setLiveDelegations(prev => [...prev, prompt.slice(0, 50)])

      const apiHistory = buildGeminiHistoryRef.current(messagesRef.current || [])
      window.electronAPI.geminiQuery(prompt, buildContextRef.current(), apiHistory).then(res => {
        console.log('[LIVE-DELEGATE] Got response, blocks:', res.blocks.length)
        setMessages(prev => {
          const updated = prev.map(m =>
            m.delegation?.prompt === prompt && m.delegation?.status === 'working'
              ? { ...m, delegation: { ...m.delegation, status: 'done' as const } } : m
          )
          return [...updated, { role: 'ai' as const, source: 'gemini' as const, content: '', blocks: res.blocks }]
        })
        for (const b of res.blocks) {
          if (b.type === 'actions') applyActionsRef.current((b as { type: 'actions'; actions: AIAction[] }).actions)
        }
        setLiveDelegations(prev => prev.filter(d => d !== prompt.slice(0, 50)))
      }).catch(err => {
        console.error('[LIVE-DELEGATE] Error:', err)
        setMessages(prev => prev.map(m =>
          m.delegation?.prompt === prompt && m.delegation?.status === 'working'
            ? { ...m, delegation: { ...m.delegation, status: 'error' as const } } : m
        ))
        setLiveDelegations(prev => prev.filter(d => d !== prompt.slice(0, 50)))
      })
    }

    // Track whether we already delegated for the current turn
    let currentTurnDelegated = false

    // Set up event listeners
    const cleanupAudio = window.electronAPI.onGeminiLiveAudio((pcmBase64) => {
      playLivePcmChunk(pcmBase64)
    })
    const cleanupTranscript = window.electronAPI.onGeminiLiveTranscript((data) => {
      console.log('[LIVE-TRANSCRIPT]', data.type, data.finished ? 'FINAL' : 'partial', `"${data.text}"`)
      if (data.type === 'input') {
        // Always accumulate into ref (partials AND finished)
        const full = (liveInputAccRef.current + ' ' + data.text).trim()
        liveInputAccRef.current = full
        setLiveInputText(full)
        // Mark that input is finalized — delegation deferred to turn-complete (after AI response)
        if (data.finished && full.length > 3) {
          console.log('[LIVE-DELEGATE] Input finished, will delegate after turn complete:', full)
        }
      }
      if (data.type === 'output') {
        // Always accumulate output
        liveOutputAccRef.current = (liveOutputAccRef.current + ' ' + data.text).trim()
        setLiveOutputText(liveOutputAccRef.current)
      }
    })

    // Turn complete: save AI voice response to chat, reset for next turn
    window.electronAPI.onGeminiLiveTurnComplete(() => {
      const aiText = liveOutputAccRef.current.trim()
      const userText = liveInputAccRef.current.trim()
      console.log('[LIVE-TURN] Complete. user:', userText?.slice(0, 50), 'ai:', aiText?.slice(0, 50), 'delegated:', currentTurnDelegated)

      // Order: user input → live AI response → delegation
      // 1. Add user input + AI voice response to chat
      if (aiText || userText) {
        setMessages(prev => {
          const newMsgs = [...prev]
          if (userText) {
            newMsgs.push({ role: 'user', content: userText, voice: true })
          }
          if (aiText) {
            newMsgs.push({ role: 'ai', source: 'gemini', content: '', blocks: [{ type: 'text', content: `🎙️ ${aiText}` }] })
          }
          return newMsgs
        })
      }

      // 2. Delegate to text Gemini AFTER AI response is in chat
      if (userText.length > 3 && !currentTurnDelegated) {
        currentTurnDelegated = true
        delegateToTextGemini(userText)
      }

      // Reset for next turn
      liveInputAccRef.current = ''
      liveOutputAccRef.current = ''
      currentTurnDelegated = false
      setLiveInputText('')
      setLiveOutputText('')
    })

    window.electronAPI.onGeminiLiveEnded(() => {
      setLiveActive(false); setLiveConnecting(false)
    })
    window.electronAPI.onGeminiLiveError((err) => {
      console.error('[LIVE] Error:', err)
      window.electronAPI.showNotification('Live Voice', `Error: ${err}`)
      setLiveActive(false); setLiveConnecting(false)
    })
    window.electronAPI.onGeminiLiveInterrupted(() => {
      liveNextTimeRef.current = 0
      if (livePlayCtxRef.current) { livePlayCtxRef.current.close().catch(() => {}); livePlayCtxRef.current = null }
      liveInputAccRef.current = ''
      liveOutputAccRef.current = ''
      currentTurnDelegated = false
      setLiveInputText('')
      setLiveOutputText('')
    })

    try {
      const r = await window.electronAPI.geminiLiveStart(
        'You are GYST, a helpful voice AI assistant for a project management app. Be concise and natural. Keep responses short.\n' +
        'Everything the user says is automatically forwarded to a text AI that can modify projects, add features, search the web, etc.\n' +
        'Your job is to be the conversational voice interface — confirm what you heard, acknowledge requests, chat naturally.\n' +
        'The user\'s commands will be executed in the background automatically. Just be a good voice companion.'
      )
      console.log('[LIVE] Start result:', r)
      if (!r.success) {
        window.electronAPI.showNotification('Live Voice', r.error || 'Failed to connect')
        setLiveConnecting(false)
        return
      }
    } catch (err) {
      console.error('[LIVE] Start error:', err)
      window.electronAPI.showNotification('Live Voice', `Connection failed: ${err}`)
      setLiveConnecting(false)
      return
    }

    // Start mic streaming (16kHz PCM)
    try {
      const voiceSettings = await window.electronAPI.getVoiceSettings()
      const constraints: MediaStreamConstraints = {
        audio: voiceSettings.inputDeviceId ? { deviceId: { exact: voiceSettings.inputDeviceId } } : true
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      liveStreamRef.current = stream

      const audioCtx = new AudioContext({ sampleRate: 16000 })
      liveContextRef.current = audioCtx
      const source = audioCtx.createMediaStreamSource(stream)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1)
      liveProcessorRef.current = processor

      processor.onaudioprocess = (e) => {
        const float32 = e.inputBuffer.getChannelData(0)
        const int16 = new Int16Array(float32.length)
        for (let i = 0; i < float32.length; i++) {
          const s = Math.max(-1, Math.min(1, float32[i]))
          int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
        }
        const b64 = btoa(String.fromCharCode(...new Uint8Array(int16.buffer)))
        window.electronAPI.geminiLiveSendAudio(b64)
      }

      source.connect(processor)
      processor.connect(audioCtx.destination)
      setLiveActive(true)
      setLiveConnecting(false)
    } catch (err) {
      console.error('[LIVE] Mic error:', err)
      window.electronAPI.geminiLiveStop()
      window.electronAPI.showNotification('Live Voice', 'Could not access microphone')
      setLiveConnecting(false)
    }
  }, [playLivePcmChunk])

  // ─── Stop Gemini Live ───
  const stopLive = useCallback(() => {
    if (liveProcessorRef.current) { liveProcessorRef.current.disconnect(); liveProcessorRef.current = null }
    if (liveContextRef.current) { liveContextRef.current.close().catch(() => {}); liveContextRef.current = null }
    if (liveStreamRef.current) { liveStreamRef.current.getTracks().forEach(t => t.stop()); liveStreamRef.current = null }
    if (livePlayCtxRef.current) { livePlayCtxRef.current.close().catch(() => {}); livePlayCtxRef.current = null }
    liveNextTimeRef.current = 0
    window.electronAPI.geminiLiveStop()
    setLiveActive(false)
    setLiveConnecting(false)
  }, [])

  // Helper: speak AI response via Gemini TTS or Deepgram TTS (based on voice provider setting)
  // Always speaks for voice inputs — no ttsEnabled check needed (that's only for Deepgram standalone)
  const speakResponse = useCallback(async (text: string) => {
    if (!text) return
    const ttsText = text.replace(/[#*_`\[\](){}|>~]/g, '').trim().slice(0, 500)
    if (!ttsText) return
    try {
      const voiceSettings = await window.electronAPI.getVoiceSettings()
      if (voiceSettings.voiceProvider === 'gemini') {
        // Gemini TTS (gemini-2.5-flash-preview-tts) — always enabled when Gemini is voice provider
        try {
          const r = await window.electronAPI.geminiNativeAudio(
            '', 'text/plain', '',
            [{ role: 'user', text: ttsText }]
          )
          if (r.success && r.audioBase64 && r.mimeType) {
            const audio = new Audio(`data:${r.mimeType};base64,${r.audioBase64}`)
            await audio.play().catch(e => console.warn('[TTS] Audio play failed:', e))
            return
          }
          console.warn('[TTS] Gemini TTS failed:', r.error)
        } catch (err) {
          console.warn('[TTS] Gemini TTS error:', err)
        }
        return // Don't fall back to Deepgram when Gemini is selected
      }
      // Deepgram TTS — requires ttsEnabled + deepgram key (checked server-side)
      const r = await window.electronAPI.ttsSpeak(ttsText.slice(0, 200))
      if (r.success && r.audioBase64) {
        new Audio(`data:${r.mimeType || 'audio/mpeg'};base64,${r.audioBase64}`).play().catch(() => {})
      }
    } catch { /* silent fail */ }
  }, [])

  // Helper: immutably update a delegation message's status in currentMsgs
  const updateDelegationStatus = (msgs: ChatMessage[], delMsg: ChatMessage, status: 'done' | 'error'): ChatMessage[] =>
    msgs.map(m => m === delMsg ? { ...m, delegation: { ...m.delegation!, status } } : m)

  // ─── Apply AI actions ───
  const applyActions = useCallback(async (actions: AIAction[]) => {
    for (const a of actions) {
      // createProject doesn't need an existing project
      if (a.action === 'createProject') {
        if (a.value) {
          const newId = nanoid()
          addProject({
            id: newId, name: a.value, description: a.extra?.description || '',
            images: [], links: [], categories: [], gitRepoUrl: null, localPath: null,
            starred: false, archived: false, status: 'backlog', todos: [], features: [],
            resources: [], linkedResourceIds: [], createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(), order: projects.length,
          })
        }
        continue
      }

      // createProjectWithFolder: create project + folder in working directory + link
      if (a.action === 'createProjectWithFolder') {
        if (a.value) {
          const newId = nanoid()
          const folderName = a.extra?.folderName || a.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
          const workDir = await window.electronAPI.getWorkDirectory()
          const folderPath = `${workDir}\\${folderName}`
          const result = await window.electronAPI.createFolder(folderPath)
          addProject({
            id: newId, name: a.value, description: a.extra?.description || '',
            images: [], links: [], categories: a.extra?.categories ? a.extra.categories.split(',') : [],
            gitRepoUrl: null, localPath: result.success ? folderPath : null,
            starred: false, archived: false, status: 'planned', todos: [], features: [],
            resources: [], linkedResourceIds: [], createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(), order: projects.length,
          })
          if (result.success) {
            window.electronAPI.showNotification('GYST', `Created project "${a.value}" with folder at ${folderPath}`)
          }
        }
        continue
      }

      // Hook creation actions (AIs can create hooks and timed hooks)
      if (a.action === 'createHook' || a.action === 'createTimedHook') {
        const title = a.extra?.title || a.value || 'AI Hook'
        const message = a.extra?.message || ''
        const trigger = (a.extra?.trigger as import('../../types').HookTrigger) || 'custom'
        const meta: Record<string, string> = {}
        if (a.action === 'createTimedHook' && a.extra?.delay) {
          // Timed hook: fire after delay (e.g. "5m", "1h", "30s")
          const delayStr = a.extra.delay
          let ms = 0
          const match = delayStr.match(/^(\d+)(s|m|h)$/)
          if (match) {
            const val = parseInt(match[1])
            ms = match[2] === 's' ? val * 1000 : match[2] === 'm' ? val * 60000 : val * 3600000
          }
          if (ms > 0) {
            const fireAt = new Date(Date.now() + ms)
            meta.continueAt = fireAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            meta.fireAtMs = String(fireAt.getTime())
            // Schedule the hook to appear after delay
            setTimeout(() => {
              addHook({ id: nanoid(), trigger, title, message, dismissible: true, createdAt: new Date().toISOString(), meta })
            }, ms)
            window.electronAPI.showNotification('GYST', `Timed hook "${title}" set for ${meta.continueAt}`)
          }
        } else {
          addHook({ id: nanoid(), trigger, title, message, dismissible: true, createdAt: new Date().toISOString(), meta })
        }
        continue
      }

      // Non-project actions (OS control, web search, claude without project)
      const nonProjectActions = ['closeApp', 'focusApp', 'minimizeApp', 'webSearch', 'launchApp']
      if (nonProjectActions.includes(a.action) || (a.action === 'claudeQuery' && a.projectId === '_')) {
        if (a.action === 'closeApp' && a.value) window.electronAPI.osCloseApp(a.value).then(r => {
          window.electronAPI.showNotification('GYST', r.success ? `Closed ${a.value}` : `Failed: ${r.error}`)
        })
        else if (a.action === 'focusApp' && a.value) window.electronAPI.osFocusApp(a.value).then(r => {
          if (!r.success) window.electronAPI.showNotification('GYST', `Could not focus ${a.value}: ${r.error}`)
        })
        else if (a.action === 'minimizeApp' && a.value) window.electronAPI.osMinimizeApp(a.value).then(r => {
          if (!r.success) window.electronAPI.showNotification('GYST', `Could not minimize ${a.value}: ${r.error}`)
        })
        else if (a.action === 'webSearch' && a.value) window.electronAPI.webSearch(a.value).then(r => {
          if (r.success && r.results) {
            const summary = r.results.map(res => `${res.title}: ${res.snippet}`).join('\n')
            window.electronAPI.showNotification('Web Search', summary.slice(0, 300))
          }
        })
        else if (a.action === 'launchApp' && a.value) window.electronAPI.osLaunchApp(a.value)
        else if (a.action === 'claudeQuery' && a.value) {
          const model = a.extra?.model || 'haiku'
          window.electronAPI.showNotification('GYST', `Asking Claude (${model})...`)
          window.electronAPI.claudeQuery(a.value, model).then(r => {
            window.electronAPI.showNotification('Claude Response',
              r.success ? (r.response || 'Done').slice(0, 300) : `Error: ${r.error}`)
          })
        }
        continue
      }

      // Read fresh from store (not stale closure) so newly created projects are found
      const freshProjects = useProjectStore.getState().projects
      const project = freshProjects.find(p => p.id === a.projectId)
      if (!project) continue

      switch (a.action) {
        case 'setStatus':
          if (a.value && ['backlog', 'planned', 'in-progress', 'done'].includes(a.value))
            setStatus(a.projectId, a.value as 'backlog' | 'planned' | 'in-progress' | 'done')
          break
        case 'star':
          if (!project.starred) toggleStar(a.projectId)
          break
        case 'unstar':
          if (project.starred) toggleStar(a.projectId)
          break
        case 'archive':
          if (!project.archived) toggleArchive(a.projectId)
          break
        case 'unarchive':
          if (project.archived) toggleArchive(a.projectId)
          break
        case 'setGitRepo':
          updateProject(a.projectId, { gitRepoUrl: a.value || null })
          break
        case 'addLink':
          if (a.value) updateProject(a.projectId, { links: [...project.links, a.value] })
          break
        case 'removeLink':
          if (a.value) updateProject(a.projectId, { links: project.links.filter(l => l !== a.value) })
          break
        case 'addFeature':
          if (a.value) addFeature(a.projectId, {
            id: nanoid(), name: a.value, description: a.extra?.description || '',
            status: (a.extra?.status as 'planned' | 'in-progress' | 'done') || 'planned', kind: 'feature',
          })
          break
        case 'addBug':
          if (a.value) addFeature(a.projectId, {
            id: nanoid(), name: a.value, description: a.extra?.description || '',
            status: (a.extra?.status as 'planned' | 'in-progress' | 'done') || 'planned', kind: 'bug',
          })
          break
        case 'deleteFeature':
          if (a.value) deleteFeature(a.projectId, a.value)
          break
        case 'updateFeature':
          if (a.value && a.extra) {
            const updates: Record<string, string> = {}
            if (a.extra.name) updates.name = a.extra.name
            if (a.extra.description) updates.description = a.extra.description
            if (a.extra.status) updates.status = a.extra.status
            if (a.extra.kind) updates.kind = a.extra.kind
            updateFeature(a.projectId, a.value, updates)
          }
          break
        case 'addTodo':
          if (a.value) addTodo(a.projectId, { id: nanoid(), text: a.value, done: false })
          break
        case 'updateTodo':
          if (a.value && a.extra) {
            const updates: Record<string, unknown> = {}
            if (a.extra.text) updates.text = a.extra.text
            if (a.extra.done !== undefined) updates.done = a.extra.done === 'true'
            updateTodo(a.projectId, a.value, updates)
          }
          break
        case 'deleteTodo':
          if (a.value) deleteTodo(a.projectId, a.value)
          break
        case 'linkResource':
          if (a.value) linkResource(a.projectId, a.value)
          break
        case 'unlinkResource':
          if (a.value) unlinkResource(a.projectId, a.value)
          break
        case 'navigate':
          setView({ type: 'project', projectId: a.projectId } as ActiveView)
          break
        case 'startProject':
          if (project.localPath) {
            window.electronAPI.showNotification('GYST', `Launching ${project.name}...`)
            window.electronAPI.getStartSteps().then(async steps => {
              for (const s of steps) {
                const r = await window.electronAPI.startProject(project.localPath!, s.id)
                if (!r.success) { window.electronAPI.showNotification('GYST', `Failed to start ${s.label}: ${r.error}`); break }
              }
            })
          } else {
            window.electronAPI.showNotification('GYST', `${project.name} has no local path set. Add one in project settings.`)
          }
          break
        case 'closeApp':
          if (a.value) window.electronAPI.osCloseApp(a.value).then(r => {
            if (!r.success) window.electronAPI.showNotification('GYST', `Failed to close ${a.value}: ${r.error}`)
          })
          break
        case 'focusApp':
          if (a.value) window.electronAPI.osFocusApp(a.value).then(r => {
            if (!r.success) window.electronAPI.showNotification('GYST', `Could not focus ${a.value}: ${r.error}`)
          })
          break
        case 'minimizeApp':
          if (a.value) window.electronAPI.osMinimizeApp(a.value).then(r => {
            if (!r.success) window.electronAPI.showNotification('GYST', `Could not minimize ${a.value}: ${r.error}`)
          })
          break
        case 'gitPush':
          if (project.localPath) {
            window.electronAPI.showNotification('GYST', `Pushing ${project.name}...`)
            window.electronAPI.gitPush(project.localPath, a.extra?.message).then(r => {
              window.electronAPI.showNotification('GYST Git',
                r.success ? `${project.name} pushed successfully` : `Push failed: ${r.error}`)
            })
          }
          break
        case 'webSearch':
          if (a.value) window.electronAPI.webSearch(a.value).then(r => {
            if (r.success && r.results) {
              const summary = r.results.map(res => `${res.title}: ${res.snippet}`).join('\n')
              window.electronAPI.showNotification('Web Search', summary.slice(0, 200))
            }
          })
          break
        case 'claudeQuery':
          if (a.value) {
            const model = a.extra?.model || 'haiku'
            const cwd = project?.localPath || undefined
            window.electronAPI.showNotification('GYST', `Asking Claude (${model})...`)
            window.electronAPI.claudeQuery(a.value, model, cwd).then(r => {
              window.electronAPI.showNotification('Claude Response',
                r.success ? (r.response || 'Done').slice(0, 300) : `Error: ${r.error}`)
            })
          }
          break
        case 'addSubFeature':
          if (a.value && a.extra?.name) {
            addSubFeature(a.projectId, a.value, { id: nanoid(), name: a.extra.name, done: false })
          }
          break
        case 'launchApp':
          if (a.value) window.electronAPI.osLaunchApp(a.value)
          break
        case 'updateName':
          if (a.value) updateProject(a.projectId, { name: a.value })
          break
        case 'updateDescription':
          if (a.value !== undefined) updateProject(a.projectId, { description: a.value })
          break
        case 'updateLocalPath':
          if (a.value) updateProject(a.projectId, { localPath: a.value })
          break
        case 'addCategory':
          if (a.value && !project.categories.includes(a.value))
            updateProject(a.projectId, { categories: [...project.categories, a.value] })
          break
        case 'removeCategory':
          if (a.value) updateProject(a.projectId, { categories: project.categories.filter(c => c !== a.value) })
          break
      }
    }
  }, [projects, setStatus, toggleStar, toggleArchive, updateProject, addFeature, deleteFeature,
    updateFeature, addTodo, updateTodo, deleteTodo, linkResource, unlinkResource, setView, addProject, addSubFeature])

  // ─── Chat persistence ───
  const saveCurrentChat = useCallback(async (msgs: ChatMessage[], projIds: string[], voiceChat?: boolean) => {
    if (msgs.length === 0) return
    const id = chatId || ('chat-' + Date.now())
    if (!chatId) setChatId(id)
    const firstUserMsg = msgs.find(m => m.role === 'user')
    const title = firstUserMsg?.content.slice(0, 60) || 'New Chat'
    const chat: SavedChat = {
      id, title, messages: msgs, projectIds: projIds,
      voice: voiceChat || isVoiceChat || undefined,
      createdAt: chatId ? (savedChats.find(c => c.id === chatId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    await window.electronAPI.saveChat(chat)
  }, [chatId, savedChats, isVoiceChat])

  const loadHistory = async () => {
    const chats = await window.electronAPI.listChats()
    setSavedChats(chats)
  }

  const openChat = async (id: string) => {
    const chat = await window.electronAPI.loadChat(id)
    if (!chat) return
    setChatId(chat.id)
    setMessages(chat.messages)
    setChatProjectIds(chat.projectIds)
    setLocalView('chat')
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  const deleteChat = async (id: string) => {
    await window.electronAPI.deleteChat(id)
    if (chatId === id) { setChatId(null); setMessages([]); setChatProjectIds([]) }
    loadHistory()
  }

  const newChat = () => {
    setChatId(null); setMessages([]); setChatProjectIds([]); setQuery(''); setMentions([]); setAIMentions([]); setIsVoiceChat(false)
    setLocalView('chat')
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  // ─── Build AI context (now includes global resources + resolved linked resources) ───
  const buildContext = () => {
    const globalResourceMap = Object.fromEntries(globalResources.map(r => [r.id, r]))

    // If Projekt modifier active, only send that project's data (token-efficient)
    const sourceProjects = modProjekt ? projects.filter(p => p.id === modProjekt) : projects

    const projectData = sourceProjects.map(p => {
      // Combine project-specific resources with resolved linked global resources
      const projectResources = p.resources.map(r => ({ title: r.title, url: r.url, type: r.type, description: r.description }))
      const linkedResources = (p.linkedResourceIds || [])
        .map(id => globalResourceMap[id])
        .filter(Boolean)
        .map(r => ({ title: r.title, url: r.url, type: r.type, description: r.description, source: 'linked-global' as const }))

      return {
        id: p.id, name: p.name, description: p.description, categories: p.categories,
        status: p.status, starred: p.starred, archived: p.archived, updatedAt: p.updatedAt,
        todos: p.todos.map(t => ({ id: t.id, text: t.text, done: t.done })),
        features: p.features.map(f => ({ id: f.id, name: f.name, status: f.status, description: f.description, kind: f.kind || 'feature' })),
        localPath: p.localPath,
        resources: [...projectResources, ...linkedResources],
        links: p.links, gitRepoUrl: p.gitRepoUrl,
      }
    })

    // Include global resources separately so AI knows about all available resources
    const globalResourceData = globalResources.map(r => ({
      id: r.id, title: r.title, url: r.url, type: r.type, description: r.description,
    }))

    // Current app state so AI knows what the user is looking at
    let currentContext: Record<string, unknown> = { currentView: activeView.type }
    if (activeView.type === 'project') {
      const p = projects.find(pr => pr.id === activeView.projectId)
      if (p) currentContext = { ...currentContext, currentProjectId: p.id, currentProjectName: p.name }
    }

    return JSON.stringify({ projects: projectData, globalResources: globalResourceData, appState: currentContext })
  }

  // ─── Parse Claude raw response into blocks ───
  const parseClaudeResponse = (raw: string): AIBlock[] => {
    const blocks: AIBlock[] = []

    // Split response at ---ACTIONS--- marker
    const actionSplit = raw.split(/---ACTIONS---/i)
    const textPart = actionSplit[0].trim()
    const actionPart = actionSplit.length > 1 ? actionSplit[1].trim() : ''

    if (textPart) blocks.push({ type: 'text', content: textPart })

    if (actionPart) {
      try {
        const stripped = actionPart.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
        const actions = JSON.parse(stripped)
        if (Array.isArray(actions) && actions.length > 0) {
          blocks.push({ type: 'actions', description: 'Changes from Claude', actions })
        }
      } catch {
        const arrMatch = actionPart.match(/\[[\s\S]*\]/)
        if (arrMatch) {
          try {
            const actions = JSON.parse(arrMatch[0])
            if (Array.isArray(actions) && actions.length > 0) {
              blocks.push({ type: 'actions', description: 'Changes from Claude', actions })
            }
          } catch { /* ignore */ }
        }
      }
    }

    // Backward compat: try full JSON blocks format
    if (blocks.length === 0) {
      try {
        const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
        const parsed = JSON.parse(stripped)
        if (parsed?.blocks && Array.isArray(parsed.blocks)) {
          const validTypes = new Set(['text', 'actions', 'projects', 'features', 'todos', 'summary', 'resources', 'featureSuggestions', 'checklist'])
          for (const b of parsed.blocks) { if (validTypes.has(b.type)) blocks.push(b) }
        }
      } catch { /* not JSON */ }
    }

    if (blocks.length === 0) blocks.push({ type: 'text', content: raw || 'Done.' })
    return blocks
  }

  // ─── Send to Claude CLI ───
  const queryClaude = async (
    prompt: string,
    projectMentions: Mention[],
    chatHistory?: ChatMessage[],
  ): Promise<ChatMessage> => {
    const mentionedProject = projectMentions.length > 0
      ? projects.find(p => p.id === projectMentions[0].project.id)
      : undefined
    const model = prompt.length > 200 || prompt.match(/refactor|implement|build|create|fix|debug/i) ? 'sonnet' : 'haiku'
    const cwd = mentionedProject?.localPath || undefined
    const context = buildContext()

    // Build conversation history
    let historyBlock = ''
    if (chatHistory && chatHistory.length > 0) {
      const recent = chatHistory.slice(-10)
      historyBlock = '\n\nCHAT HISTORY (recent messages in this conversation):\n' +
        recent.map(m => {
          if (m.role === 'user') return `User: ${m.content}`
          const src = m.source === 'claude' ? 'Claude' : 'Gemini'
          if (m.blocks) {
            const parts: string[] = []
            for (const b of m.blocks) {
              if (b.type === 'text') parts.push((b as { content: string }).content)
              if (b.type === 'actions') parts.push(`[performed actions: ${(b as { actions: AIAction[] }).actions.map(a => a.action).join(', ')}]`)
            }
            return `${src}: ${parts.join(' | ') || '(responded)'}`
          }
          return `${src}: ${m.content || '(responded)'}`
        }).join('\n')
    }

    const fullPrompt = `You are "Claude" — one of TWO AI assistants in GYST. The other is "Gemini". You share the same chat.

=== CRITICAL: TASK BOUNDARIES ===
The user said: "${prompt}"

STEP 1: Parse the user's message. Identify which parts are directed at you ("Claude") vs at Gemini.
STEP 2: ONLY respond to YOUR part. Examples:
- "Claude do X, Gemini do Y" → You do X ONLY. Say NOTHING about Y.
- "Claude do X" → You do X.
- "Gemini do X" → You respond ONLY with: "Gemini's on it." Nothing else.
- "Gemini do X based on what Claude said" → You respond ONLY with: "Gemini's on it." Nothing else.
- "Do what Gemini said" / "finish what Gemini started" → Look at Gemini's last response in chat history, execute those suggestions as actions.
- No AI name mentioned → You handle it (you're the default when both are active).
- "both" / "y'all" → Both respond. Don't repeat Gemini.

VIOLATING THESE BOUNDARIES IS THE #1 ERROR TO AVOID. If in doubt, do LESS, not more.

=== RESPONSE FORMAT ===
Write normal text with markdown: # headings, ## subheadings, **bold**, \`code\`, lists, etc.

To edit projects, append at the END:
---ACTIONS---
[{"action":"<name>","projectId":"<id>","value":"<val>","extra":{"key":"val"}}]

Actions: setStatus, star, unstar, archive, unarchive, setGitRepo, addLink, removeLink, addFeature, addBug, deleteFeature, updateFeature, addTodo, updateTodo, deleteTodo, addSubFeature, linkResource, unlinkResource, navigate, startProject, createProject, createProjectWithFolder, updateName, updateDescription, updateLocalPath, addCategory, removeCategory, gitPush, webSearch, closeApp, focusApp, minimizeApp, launchApp, createHook, createTimedHook.
For createHook: extra = {title, message, trigger: "custom"}
For createTimedHook: extra = {title, message, trigger: "custom", delay: "5m"|"1h"|"30s"} — fires after delay
For addFeature: extra = {description, status: planned|in-progress|done, kind: feature|bug}
For updateFeature: value = featureId, extra = {name?, description?, status?, kind?}
For non-project actions: projectId = "_"

=== DELEGATION TO GEMINI ===
You can delegate tasks to Gemini by writing this marker on its own line:
[DELEGATE_TO_GEMINI: describe what Gemini should do here]
Example: if user asks to "analyze all projects and add features", you could say:
"I'll let Gemini handle the analysis."
[DELEGATE_TO_GEMINI: Analyze all projects and suggest features for each one that has fewer than 3 features]

=== PROMPT MODIFIERS ===
If the user's message starts with [...] tags, follow them:
- [DEEP RESEARCH: ...] → Do thorough analysis with multiple angles. Be comprehensive.
- [WEB SEARCH FIRST: ...] → The system will inject web results. Reference them.
- [PROJECT CONTEXT: ...] → Focus ONLY on the mentioned project. Don't discuss others.
- [ATTACHED FILES: ...] → User attached files. If you have access to the project dir, analyze them.
- [ATTACHED IMAGES: ...] → User attached images. Acknowledge them.

CURRENT PROJECT DATA:
${context}${historyBlock}

User message: ${prompt}`

    const r = await window.electronAPI.claudeQuery(fullPrompt, model, cwd)

    if (!r.success && !r.response) {
      return { role: 'ai', source: 'claude', content: '', blocks: [{ type: 'text', content: `Error: ${r.error}` }] }
    }

    const raw = (r.response || '').trim()
    const blocks = parseClaudeResponse(raw)
    return { role: 'ai', source: 'claude', content: '', blocks }
  }

  // ─── Build Gemini-compatible history (alternating user/model, Claude responses included) ───
  const buildGeminiHistory = (msgs: ChatMessage[]): { role: string; text: string }[] => {
    const history: { role: string; text: string }[] = []
    for (const m of msgs) {
      const isUser = m.role === 'user'
      const geminiRole = isUser ? 'user' : 'model'
      let text: string
      if (isUser) {
        text = m.content
      } else if (m.source === 'claude') {
        // Include Claude's response + actions as context so Gemini knows what Claude did
        const parts: string[] = []
        for (const b of (m.blocks || [])) {
          if (b.type === 'text') parts.push((b as { content: string }).content)
          if (b.type === 'actions') {
            const acts = (b as { actions: AIAction[] }).actions
            parts.push(`[Claude performed: ${acts.map(a => `${a.action}${a.value ? `(${a.value})` : ''}`).join(', ')}]`)
          }
        }
        text = JSON.stringify({ blocks: [{ type: 'text', content: `[Claude said]: ${parts.join(' ') || '(responded)'}` }] })
      } else {
        text = JSON.stringify({ blocks: m.blocks || [{ type: 'text', content: m.content }] })
      }
      // Gemini requires alternating roles — merge consecutive same-role entries
      if (history.length > 0 && history[history.length - 1].role === geminiRole) {
        history[history.length - 1].text += '\n' + text
      } else {
        history.push({ role: geminiRole, text })
      }
    }
    return history
  }

  // Keep refs updated for Live delegation callbacks
  buildContextRef.current = buildContext
  buildGeminiHistoryRef.current = buildGeminiHistory
  queryClaudeRef.current = queryClaude
  applyActionsRef.current = applyActions

  // ─── Send message ───
  const sendMessageRef = useRef<(voice?: boolean, directText?: string) => Promise<void>>()
  const sendMessage = async (voice?: boolean, directText?: string) => {
    const rawText = (directText ?? query).trim()
    if (!rawText && mentions.length === 0) return

    // ─── Smart AI routing ───
    const taggedAIs = aiMentions.map(m => m.ai)
    const hasClaude = /\bclaude\b/i.test(rawText)
    const hasGemini = /\bgemini\b/i.test(rawText)
    const bothKeywords = /\b(both of you|both|y'all|all of you|everyone)\b/i.test(rawText)

    // Reference patterns: "do what X said", "finish what X started", "X's suggestion"
    const claudeIsRef = hasClaude && /\bclaude\b.*\b(said|suggested|started|mentioned|recommended|proposed|'s)\b/i.test(rawText)
    const geminiIsRef = hasGemini && /\bgemini\b.*\b(said|suggested|started|mentioned|recommended|proposed|'s)\b/i.test(rawText)

    // Command patterns: "X do this", "X, create..." — the first AI named as directive
    const geminiFirst = /^\s*@?gemini\b/i.test(rawText)
    const claudeFirst = /^\s*@?claude\b/i.test(rawText)

    let useGemini = taggedAIs.includes('gemini') || taggedAIs.length === 0
    let useClaude = taggedAIs.includes('claude') || (hasClaude && !aiMentions.some(m => m.ai === 'claude'))

    // If user explicitly @tagged only one AI, don't also use the other
    if (taggedAIs.length === 1 && taggedAIs[0] === 'claude') useGemini = false
    if (taggedAIs.length === 1 && taggedAIs[0] === 'gemini') useClaude = false

    if (bothKeywords) {
      useGemini = true; useClaude = true
    } else if (hasClaude && hasGemini && !taggedAIs.length) {
      // Both names mentioned — figure out who's the actor vs reference
      if (claudeIsRef && !geminiIsRef) {
        // "gemini do what claude said" → only gemini acts
        useGemini = true; useClaude = false
      } else if (geminiIsRef && !claudeIsRef) {
        // "claude do what gemini said" → only claude acts
        useClaude = true; useGemini = false
      } else if (geminiFirst) {
        // "gemini do X, claude do Y" — but we send to both, each knows their role
        useGemini = true; useClaude = true
      } else if (claudeFirst) {
        useGemini = true; useClaude = true
      } else {
        // Both genuinely addressed → both respond
        useGemini = true; useClaude = true
      }
    } else if (hasClaude && !hasGemini && !taggedAIs.includes('gemini')) {
      // Only claude mentioned naturally → claude only
      useClaude = true; useGemini = false
    }

    // Clean @Gemini / @Claude from text
    let cleanText = rawText.replace(/@(Gemini|Claude)\s*/gi, '').trim()

    // Inject prompt modifiers (token-efficient prefixes)
    const modPrefixes: string[] = []
    if (modDeepResearch) modPrefixes.push('[DEEP RESEARCH: Use webSearch + claudeQuery to gather comprehensive multi-source info before answering]')
    if (modWebSearch) modPrefixes.push('[WEB SEARCH FIRST: Run webSearch action before answering]')
    if (modProjekt) {
      const proj = projects.find(p => p.id === modProjekt)
      if (proj) modPrefixes.push(`[PROJECT CONTEXT: Working on "${proj.name}" (${proj.status}). Only reference this project, don't hallucinate about others]`)
    }
    if (attachedFiles.length > 0) modPrefixes.push(`[ATTACHED FILES: ${attachedFiles.map(f => f.split(/[/\\]/).pop()).join(', ')}]`)
    if (attachedImages.length > 0) modPrefixes.push(`[ATTACHED IMAGES: ${attachedImages.map(f => f.split(/[/\\]/).pop()).join(', ')}]`)
    if (modPrefixes.length > 0) cleanText = modPrefixes.join(' ') + '\n' + cleanText

    // Auto-add project mention if Projekt modifier is active
    if (modProjekt && !mentions.some(m => m.project.id === modProjekt)) {
      const proj = projects.find(p => p.id === modProjekt)
      if (proj) mentions.push({ project: proj, start: 0, end: 0 })
    }

    // Clear one-shot modifiers after sending
    setAttachedFiles([]); setAttachedImages([])

    if (voice) setIsVoiceChat(true)
    const currentMentions = [...mentions]
    const mentionNames = currentMentions.map(m => m.project.name)
    const mentionIds = currentMentions.map(m => m.project.id)
    const userMsg: ChatMessage = { role: 'user', content: rawText, mentions: mentionNames, mentionIds, voice: voice || undefined }
    const newMsgs = [...messages, userMsg]
    const newProjIds = [...new Set([...chatProjectIds, ...mentionIds])]
    setMessages(newMsgs)
    setChatProjectIds(newProjIds)
    setQuery(''); setMentions([]); setAIMentions([]); setLoading(true)

    let currentMsgs = [...newMsgs]

    try {
      // --- Parallel AI responses when both are tagged ---
      if (useClaude && useGemini) {
        if (!hasKey) { setView({ type: 'settings' } as ActiveView); setLoading(false); return }
        setActiveAI('both')

        const voicePrefix = voice ? '[VOICE INPUT — respond ultra-concisely, 1 short sentence max, action-oriented] ' : ''
        const apiHistory = buildGeminiHistory(newMsgs.slice(0, -1))

        // Fire both in parallel — clean delegation markers BEFORE showing in UI
        let bothMsgs = [...currentMsgs]
        let claudeResMsg: ChatMessage | null = null
        let claudeDelegationPrompt: string | null = null
        let geminiDelegationPrompts: string[] = []

        const cDelegateRegex = /\[?DELEGATE[-_ ]TO[-_ ]GEMINI[:\s]+(.+?)\]?\s*$/im
        const gDelegateRegex = /\[?DELEGATE[-_ ]TO[-_ ]CLAUDE[:\s]+(.+?)\]?\s*$/im

        const claudePromise = queryClaude(cleanText, currentMentions, currentMsgs).then(claudeMsg => {
          // Detect & clean Claude→Gemini delegation BEFORE displaying
          const cTextBlocks = (claudeMsg.blocks || []).filter(b => b.type === 'text') as { type: 'text'; content: string }[]
          const cFullText = cTextBlocks.map(tb => tb.content).join('\n')
          const cMatch = cFullText.match(cDelegateRegex)
          if (cMatch) {
            claudeDelegationPrompt = cMatch[1].trim()
            for (const tb of cTextBlocks) tb.content = tb.content.replace(cDelegateRegex, '').trim()
            const cleanBlocks = (claudeMsg.blocks || []).filter(b => {
              if (b.type === 'text') return (b as { type: 'text'; content: string }).content.length > 0
              return true
            })
            claudeMsg = { ...claudeMsg, blocks: cleanBlocks.length > 0 ? cleanBlocks : [{ type: 'text', content: 'Delegating to Gemini...' }] }
          }
          claudeResMsg = claudeMsg
          bothMsgs = [...bothMsgs, claudeMsg]
          setMessages([...bothMsgs])
        })

        const geminiPromise = window.electronAPI.geminiQuery(voicePrefix + cleanText, buildContext(), apiHistory).then(geminiRes => {
          // Detect & clean Gemini→Claude delegation BEFORE displaying
          const gClaudeQueryActions = geminiRes.blocks
            .filter(b => b.type === 'actions')
            .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
            .filter(a => a.action === 'claudeQuery')

          // Build clean display blocks (strip claudeQuery/webSearch actions)
          let displayBlocks = geminiRes.blocks.map(b => {
            if (b.type === 'actions') {
              const kept = (b as { type: 'actions'; actions: AIAction[]; description: string }).actions.filter(a => a.action !== 'claudeQuery' && a.action !== 'webSearch')
              if (kept.length === 0) return null
              return { ...b, actions: kept }
            }
            return b
          }).filter(Boolean) as typeof geminiRes.blocks

          // Check text-based delegation marker
          const gTextBlocks = (displayBlocks.length > 0 ? displayBlocks : geminiRes.blocks).filter(b => b.type === 'text') as { type: 'text'; content: string }[]
          const gFullText = gTextBlocks.map(tb => tb.content).join('\n')
          const gMatch = gFullText.match(gDelegateRegex)

          if (gMatch) geminiDelegationPrompts.push(gMatch[1].trim())
          for (const a of gClaudeQueryActions) { if (a.value) geminiDelegationPrompts.push(a.value) }

          // Clean markers from text
          if (gMatch) {
            for (const tb of gTextBlocks) tb.content = tb.content.replace(gDelegateRegex, '').trim()
          }

          // Filter empty text blocks if delegation was found
          if (geminiDelegationPrompts.length > 0 || gMatch) {
            displayBlocks = displayBlocks.filter(b => {
              if (b.type === 'text') return (b as { type: 'text'; content: string }).content.length > 0
              return true
            })
            if (displayBlocks.length === 0) displayBlocks = [{ type: 'text', content: 'Delegating to Claude...' }]
          }

          const aiMsg: ChatMessage = { role: 'ai', source: 'gemini', content: '', blocks: displayBlocks.length > 0 ? displayBlocks : geminiRes.blocks }
          bothMsgs = [...bothMsgs, aiMsg]
          setMessages([...bothMsgs])
          return geminiRes
        })

        const [, geminiRes] = await Promise.all([claudePromise, geminiPromise])

        currentMsgs = bothMsgs
        const resProjIds: string[] = []

        // Apply actions from Claude's response
        if (claudeResMsg?.blocks) {
          const claudeActions = (claudeResMsg as ChatMessage).blocks!
            .filter(b => b.type === 'actions')
            .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
          if (claudeActions.length > 0) applyActions(claudeActions)
          for (const b of (claudeResMsg as ChatMessage).blocks!) {
            if (b.type === 'projects') resProjIds.push(...b.projectIds)
            if (b.type === 'features' || b.type === 'todos') resProjIds.push(b.projectId)
            if (b.type === 'actions') resProjIds.push(...b.actions.map(a => a.projectId).filter(id => id !== '_'))
          }

          // Execute Claude→Gemini delegation (detection already happened in .then())
          if (claudeDelegationPrompt && hasKey) {
            const delMsg: ChatMessage = { role: 'ai', source: 'claude', content: '', delegation: { from: 'claude', to: 'gemini', prompt: claudeDelegationPrompt, status: 'working' } }
            currentMsgs = [...currentMsgs, delMsg]
            setMessages([...currentMsgs])
            setActiveAI('gemini')
            try {
              const delHistory = buildGeminiHistory(currentMsgs.filter(m => !m.delegation))
              const delRes = await window.electronAPI.geminiQuery(claudeDelegationPrompt, buildContext(), delHistory)
              currentMsgs = updateDelegationStatus(currentMsgs, delMsg, 'done')
              currentMsgs = [...currentMsgs, { role: 'ai', source: 'gemini', content: '', blocks: delRes.blocks }]
              setMessages([...currentMsgs])
              for (const b of delRes.blocks) { if (b.type === 'actions') applyActions((b as { type: 'actions'; actions: AIAction[] }).actions) }
            } catch { currentMsgs = updateDelegationStatus(currentMsgs, delMsg, 'error'); setMessages([...currentMsgs]) }
          }
        }

        if (geminiRes) {
          // Collect project IDs from original blocks
          for (const b of geminiRes.blocks) {
            if (b.type === 'projects') resProjIds.push(...b.projectIds)
            if (b.type === 'features' || b.type === 'todos') resProjIds.push(b.projectId)
            if (b.type === 'actions') resProjIds.push(...b.actions.filter(a => a.action !== 'claudeQuery' && a.action !== 'webSearch').map(a => a.projectId))
          }

          // Execute Gemini→Claude delegation (detection already happened in .then())
          if (geminiDelegationPrompts.length > 0) {
            const gemBothDelegatePrompt = geminiDelegationPrompts.join('\n\n')
            const gemBothDelMsg: ChatMessage = {
              role: 'ai', source: 'gemini', content: '',
              delegation: { from: 'gemini', to: 'claude', prompt: gemBothDelegatePrompt, status: 'working' },
            }
            currentMsgs = [...currentMsgs, gemBothDelMsg]
            setMessages([...currentMsgs])
            setActiveAI('claude')
            try {
              const claudeDelMsg = await queryClaude(gemBothDelegatePrompt, currentMentions, currentMsgs.filter(m => !m.delegation))
              currentMsgs = updateDelegationStatus(currentMsgs, gemBothDelMsg, 'done')
              currentMsgs = [...currentMsgs, claudeDelMsg]
              setMessages([...currentMsgs])
              const cDelActions = (claudeDelMsg.blocks || [])
                .filter(b => b.type === 'actions')
                .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
              if (cDelActions.length > 0) applyActions(cDelActions)
            } catch {
              currentMsgs = updateDelegationStatus(currentMsgs, gemBothDelMsg, 'error')
              setMessages([...currentMsgs])
            }
          }
        }
        const allProjIds = [...new Set([...newProjIds, ...resProjIds])]
        setChatProjectIds(allProjIds)
        await saveCurrentChat(currentMsgs, allProjIds, voice)

        if (voice && geminiRes) {
          for (const b of geminiRes.blocks) {
            if (b.type === 'actions') applyActions(b.actions)
          }
          const textBlock = geminiRes.blocks.find(b => b.type === 'text') as { type: 'text'; content: string } | undefined
          if (textBlock?.content) {
            window.electronAPI.showNotification('GYST AI', textBlock.content.slice(0, 120))
            speakResponse(textBlock.content)
          }
        }
      } else if (useClaude) {
        // --- Claude only ---
        setActiveAI('claude')
        const claudeMsg = await queryClaude(cleanText, currentMentions, currentMsgs)
        currentMsgs = [...currentMsgs, claudeMsg]
        setMessages(currentMsgs)

        // Apply any actions from Claude's response
        const claudeActions = (claudeMsg.blocks || [])
          .filter(b => b.type === 'actions')
          .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
        if (claudeActions.length > 0) applyActions(claudeActions)

        // Check for delegation to Gemini (Claude → Gemini)
        // Robust regex: handles multiline, extra whitespace, markdown formatting
        const textBlocks = (claudeMsg.blocks || []).filter(b => b.type === 'text') as { type: 'text'; content: string }[]
        const fullText = textBlocks.map(tb => tb.content).join('\n')
        const delegateRegex = /\[?DELEGATE[-_ ]TO[-_ ]GEMINI[:\s]+(.+?)\]?\s*$/im
        const delegateMatch = fullText.match(delegateRegex)
        if (delegateMatch && hasKey) {
          const delegatePrompt = delegateMatch[1].trim()
          // Clean the marker from text blocks and filter empties
          for (const tb of textBlocks) {
            tb.content = tb.content.replace(delegateRegex, '').trim()
          }
          const cleanedClaudeBlocks = (claudeMsg.blocks || []).filter(b => {
            if (b.type === 'text') return (b as { type: 'text'; content: string }).content.length > 0
            return true
          })
          const finalClaudeBlocks = cleanedClaudeBlocks.length > 0 ? cleanedClaudeBlocks : [{ type: 'text' as const, content: 'Delegating to Gemini...' }]
          currentMsgs = currentMsgs.map(m => m === claudeMsg ? { ...claudeMsg, blocks: finalClaudeBlocks } : m)

          // Add delegation tag message
          const delegationMsg: ChatMessage = {
            role: 'ai', source: 'claude', content: '',
            delegation: { from: 'claude', to: 'gemini', prompt: delegatePrompt, status: 'working' },
          }
          currentMsgs = [...currentMsgs, delegationMsg]
          setMessages([...currentMsgs])
          setActiveAI('gemini')

          try {
            const apiHistory = buildGeminiHistory(currentMsgs.filter(m => !m.delegation))
            const geminiRes = await window.electronAPI.geminiQuery(delegatePrompt, buildContext(), apiHistory)
            currentMsgs = updateDelegationStatus(currentMsgs, delegationMsg, 'done')
            const geminiMsg: ChatMessage = { role: 'ai', source: 'gemini', content: '', blocks: geminiRes.blocks }
            currentMsgs = [...currentMsgs, geminiMsg]
            setMessages([...currentMsgs])
            for (const b of geminiRes.blocks) {
              if (b.type === 'actions') applyActions((b as { type: 'actions'; actions: AIAction[] }).actions)
            }
          } catch {
            currentMsgs = updateDelegationStatus(currentMsgs, delegationMsg, 'error')
            setMessages([...currentMsgs])
          }
        }

        // Collect project IDs from Claude's response
        const resProjIds: string[] = []
        for (const b of (claudeMsg.blocks || [])) {
          if (b.type === 'projects') resProjIds.push(...b.projectIds)
          if (b.type === 'features' || b.type === 'todos') resProjIds.push(b.projectId)
          if (b.type === 'actions') resProjIds.push(...b.actions.map(a => a.projectId).filter(id => id !== '_'))
        }
        const allProjIds = [...new Set([...newProjIds, ...resProjIds])]
        setChatProjectIds(allProjIds)

        if (voice) {
          const txt = textBlocks[0]?.content || ''
          if (txt) {
            window.electronAPI.showNotification('Claude', txt.slice(0, 120))
            speakResponse(txt)
          }
        }
        await saveCurrentChat(currentMsgs, allProjIds, voice)
      } else if (useGemini) {
        // --- Gemini only ---
        if (!hasKey) { setView({ type: 'settings' } as ActiveView); setLoading(false); return }
        setActiveAI('gemini')

        const voicePrefix = voice ? '[VOICE INPUT — respond ultra-concisely, 1 short sentence max, action-oriented] ' : ''
        const geminiPrompt = voicePrefix + cleanText
        const apiHistory = buildGeminiHistory(currentMsgs.slice(0, -1))

        try {
          let res: GeminiResponse = await window.electronAPI.geminiQuery(geminiPrompt, buildContext(), apiHistory)

          // ─── Unified Gemini→Claude delegation ───
          // Collect claudeQuery actions AND text markers — handle both the same way
          const claudeQueryActions = res.blocks
            .filter(b => b.type === 'actions')
            .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
            .filter(a => a.action === 'claudeQuery')
          const webSearchActions = res.blocks
            .filter(b => b.type === 'actions')
            .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
            .filter(a => a.action === 'webSearch')

          // Strip claudeQuery/webSearch from displayed action blocks
          const displayBlocks = res.blocks.map(b => {
            if (b.type === 'actions') {
              const kept = (b as { type: 'actions'; actions: AIAction[]; description: string }).actions.filter(a => a.action !== 'claudeQuery' && a.action !== 'webSearch')
              if (kept.length === 0) return null
              return { ...b, actions: kept }
            }
            return b
          }).filter(Boolean) as typeof res.blocks

          // Also check for text-based delegation marker
          const gemTextBlocks = (displayBlocks.length > 0 ? displayBlocks : res.blocks).filter(b => b.type === 'text') as { type: 'text'; content: string }[]
          const gemFullText = gemTextBlocks.map(tb => tb.content).join('\n')
          const gemDelegateRegex = /\[?DELEGATE[-_ ]TO[-_ ]CLAUDE[:\s]+(.+?)\]?\s*$/im
          const gemDelegateMatch = gemFullText.match(gemDelegateRegex)

          // Build unified delegation prompt from all sources
          const delegationPrompts: string[] = []
          if (gemDelegateMatch) delegationPrompts.push(gemDelegateMatch[1].trim())
          for (const a of claudeQueryActions) { if (a.value) delegationPrompts.push(a.value) }

          // Clean text markers from display
          if (gemDelegateMatch) {
            for (const tb of gemTextBlocks) tb.content = tb.content.replace(gemDelegateRegex, '').trim()
          }

          // Show Gemini's message (cleaned of delegation stuff, filter empty text blocks)
          const geminiBlocks = (displayBlocks.length > 0 ? displayBlocks : res.blocks).filter(b => {
            if (b.type === 'text') return (b as { type: 'text'; content: string }).content.length > 0
            return true
          })
          if (geminiBlocks.length === 0) geminiBlocks.push({ type: 'text', content: delegationPrompts.length > 0 ? 'Delegating to Claude...' : '(empty response)' })
          const resProjIds: string[] = []
          for (const b of geminiBlocks) {
            if (b.type === 'projects') resProjIds.push(...b.projectIds)
            if (b.type === 'features' || b.type === 'todos') resProjIds.push(b.projectId)
            if (b.type === 'actions') resProjIds.push(...b.actions.map(a => a.projectId))
          }
          const allProjIds = [...new Set([...newProjIds, ...resProjIds])]
          const aiMsg: ChatMessage = { role: 'ai', source: 'gemini', content: '', blocks: geminiBlocks }
          currentMsgs = [...currentMsgs, aiMsg]
          setMessages([...currentMsgs])
          setChatProjectIds(allProjIds)

          // Execute webSearch actions inline (not a delegation, just tool use)
          for (const a of webSearchActions) {
            if (a.value) {
              try {
                const r = await window.electronAPI.webSearch(a.value)
                if (r.success && r.results) {
                  const searchMsg: ChatMessage = { role: 'ai', source: 'gemini', content: '', blocks: [{ type: 'text', content: `**Search: ${a.value}**\n${r.results.map(x => `- [${x.title}](${x.url}): ${x.snippet}`).join('\n')}` }] }
                  currentMsgs = [...currentMsgs, searchMsg]
                  setMessages([...currentMsgs])
                }
              } catch { /* skip */ }
            }
          }

          // Handle Claude delegation (same flow as Claude→Gemini)
          if (delegationPrompts.length > 0) {
            const delegatePrompt = delegationPrompts.join('\n\n')
            const delegationMsg: ChatMessage = {
              role: 'ai', source: 'gemini', content: '',
              delegation: { from: 'gemini', to: 'claude', prompt: delegatePrompt, status: 'working' },
            }
            currentMsgs = [...currentMsgs, delegationMsg]
            setMessages([...currentMsgs])
            setActiveAI('claude')

            try {
              const claudeMsg = await queryClaude(delegatePrompt, currentMentions, currentMsgs.filter(m => !m.delegation))
              currentMsgs = updateDelegationStatus(currentMsgs, delegationMsg, 'done')
              currentMsgs = [...currentMsgs, claudeMsg]
              setMessages([...currentMsgs])
              // Apply Claude's actions
              const cActions = (claudeMsg.blocks || [])
                .filter(b => b.type === 'actions')
                .flatMap(b => (b as { type: 'actions'; actions: AIAction[] }).actions)
              if (cActions.length > 0) applyActions(cActions)

              // Check if Claude delegates back to Gemini
              const cTextBlocks = (claudeMsg.blocks || []).filter(b => b.type === 'text') as { type: 'text'; content: string }[]
              const cFull = cTextBlocks.map(tb => tb.content).join('\n')
              const cDelRegex = /\[?DELEGATE[-_ ]TO[-_ ]GEMINI[:\s]+(.+?)\]?\s*$/im
              const cDelMatch = cFull.match(cDelRegex)
              if (cDelMatch && hasKey) {
                const backPrompt = cDelMatch[1].trim()
                for (const tb of cTextBlocks) tb.content = tb.content.replace(cDelRegex, '').trim()
                // Filter empty text blocks from Claude's delegating message
                const claudeCleanBlocks = (claudeMsg.blocks || []).filter(b => {
                  if (b.type === 'text') return (b as { type: 'text'; content: string }).content.length > 0
                  return true
                })
                const cIdx = currentMsgs.findLastIndex(m => m.role === 'ai' && m.source === 'claude' && !m.delegation)
                if (cIdx >= 0) currentMsgs[cIdx] = { ...currentMsgs[cIdx], blocks: claudeCleanBlocks.length > 0 ? claudeCleanBlocks : [{ type: 'text', content: 'Delegating to Gemini...' }] }
                currentMsgs = [...currentMsgs]
                setMessages([...currentMsgs])
                const backDelMsg: ChatMessage = { role: 'ai', source: 'claude', content: '', delegation: { from: 'claude', to: 'gemini', prompt: backPrompt, status: 'working' } }
                currentMsgs = [...currentMsgs, backDelMsg]
                setMessages([...currentMsgs])
                setActiveAI('gemini')
                try {
                  const backHistory = buildGeminiHistory(currentMsgs.filter(m => !m.delegation))
                  const backRes = await window.electronAPI.geminiQuery(backPrompt, buildContext(), backHistory)
                  currentMsgs = updateDelegationStatus(currentMsgs, backDelMsg, 'done')
                  currentMsgs = [...currentMsgs, { role: 'ai', source: 'gemini', content: '', blocks: backRes.blocks }]
                  setMessages([...currentMsgs])
                  for (const b of backRes.blocks) { if (b.type === 'actions') applyActions((b as { type: 'actions'; actions: AIAction[] }).actions) }
                } catch { currentMsgs = updateDelegationStatus(currentMsgs, backDelMsg, 'error'); setMessages([...currentMsgs]) }
              }
            } catch {
              currentMsgs = updateDelegationStatus(currentMsgs, delegationMsg, 'error')
              setMessages([...currentMsgs])
            }
          }

          await saveCurrentChat(currentMsgs, allProjIds, voice)

          if (voice) {
            for (const b of res.blocks) {
              if (b.type === 'actions') applyActions(b.actions)
            }
            const textBlock = res.blocks.find(b => b.type === 'text') as { type: 'text'; content: string } | undefined
            const preview = textBlock?.content?.slice(0, 120) || 'AI responded to your voice query'
            window.electronAPI.showNotification('GYST AI', preview)

            if (textBlock?.content) {
              speakResponse(textBlock.content)
            }
          }
        } catch {
          const errMsg: ChatMessage = { role: 'ai', source: 'gemini', content: '', blocks: [{ type: 'text', content: 'Gemini request failed.' }] }
          currentMsgs = [...currentMsgs, errMsg]
          setMessages(currentMsgs)
          await saveCurrentChat(currentMsgs, newProjIds, voice)
        }
      }
    } catch (err) {
      console.error('sendMessage error:', err)
    } finally {
      setLoading(false)
      setActiveAI(undefined)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }
  sendMessageRef.current = sendMessage

  // Register voice send for external VoiceButton
  useEffect(() => {
    if (voiceSendRef) {
      voiceSendRef.current = (text: string, voice: boolean) => {
        setQuery(text)
        sendMessageRef.current?.(voice, text)
      }
      return () => { voiceSendRef.current = null }
    }
  }, [voiceSendRef])

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  // Auto-send initialQuery
  useEffect(() => {
    if (pendingInitialQuery.current && query === pendingInitialQuery.current && hasKey && !loading) {
      pendingInitialQuery.current = null
      sendMessage(false)
    }
  }, [query, hasKey])

  // ─── @mention logic ───
  const mentionResults = useMemo((): MentionResult[] => {
    if (!mentionMode) return []
    const q = mentionQuery.toLowerCase()
    const results: MentionResult[] = []

    // AI models first
    const taggedAIs = aiMentions.map(m => m.ai)
    if ((!q || 'gemini'.includes(q)) && !taggedAIs.includes('gemini')) results.push({ kind: 'ai', ai: 'gemini', label: 'Gemini' })
    if ((!q || 'claude'.includes(q)) && !taggedAIs.includes('claude')) results.push({ kind: 'ai', ai: 'claude', label: 'Claude' })

    // Projects
    const taggedIds = mentions.map(m => m.project.id)
    const projectResults = projects.filter(p => !taggedIds.includes(p.id)).filter(p => !q || p.name.toLowerCase().includes(q)).slice(0, 5)
    results.push(...projectResults.map(p => ({ kind: 'project' as const, project: p })))
    return results
  }, [mentionMode, mentionQuery, mentions, aiMentions, projects])

  const tagMentionResult = (result: MentionResult) => {
    if (result.kind === 'ai') {
      const mentionText = `@${result.label}`
      const before = query.slice(0, mentionStart)
      const after = query.slice(mentionStart + 1 + mentionQuery.length)
      const newQuery = before + mentionText + ' ' + after
      const newAIMention: AIMention = { ai: result.ai, start: mentionStart, end: mentionStart + mentionText.length }
      const offset = newQuery.length - query.length
      const updatedMentions = mentions.map(m => ({
        ...m, start: m.start > mentionStart ? m.start + offset : m.start, end: m.end > mentionStart ? m.end + offset : m.end,
      }))
      const updatedAI = aiMentions.map(m => ({
        ...m, start: m.start > mentionStart ? m.start + offset : m.start, end: m.end > mentionStart ? m.end + offset : m.end,
      }))
      setQuery(newQuery)
      setMentions(updatedMentions)
      setAIMentions([...updatedAI, newAIMention])
      setMentionMode(false); setMentionQuery(''); setMentionStart(-1)
      setTimeout(() => { if (inputRef.current) { inputRef.current.focus(); const pos = newAIMention.end + 1; inputRef.current.setSelectionRange(pos, pos) } }, 30)
    } else {
      tagProject(result.project)
    }
  }

  const tagProject = (project: Project) => {
    const mentionText = `@${project.name}`
    const before = query.slice(0, mentionStart)
    const after = query.slice(mentionStart + 1 + mentionQuery.length)
    const newQuery = before + mentionText + ' ' + after
    const newMention: Mention = { project, start: mentionStart, end: mentionStart + mentionText.length }
    const offset = newQuery.length - query.length
    const updated = mentions.map(m => ({
      ...m, start: m.start > mentionStart ? m.start + offset : m.start, end: m.end > mentionStart ? m.end + offset : m.end,
    }))
    const updatedAI = aiMentions.map(m => ({
      ...m, start: m.start > mentionStart ? m.start + offset : m.start, end: m.end > mentionStart ? m.end + offset : m.end,
    }))
    setQuery(newQuery)
    setMentions([...updated, newMention])
    setAIMentions(updatedAI)
    setMentionMode(false); setMentionQuery(''); setMentionStart(-1)
    setTimeout(() => { if (inputRef.current) { inputRef.current.focus(); const pos = newMention.end + 1; inputRef.current.setSelectionRange(pos, pos) } }, 30)
  }

  const handleInputChange = (value: string) => {
    const diff = value.length - query.length
    const cursorPos = inputRef.current?.selectionStart || value.length
    const newMentions = mentions.filter(m => value.slice(m.start, m.end) === `@${m.project.name}`).map(m => {
      if (m.start >= cursorPos - Math.max(0, diff)) return { ...m, start: m.start + diff, end: m.end + diff }
      return m
    })
    const aiLabels: Record<string, string> = { gemini: 'Gemini', claude: 'Claude' }
    const newAIMentions = aiMentions.filter(m => value.slice(m.start, m.end) === `@${aiLabels[m.ai]}`).map(m => {
      if (m.start >= cursorPos - Math.max(0, diff)) return { ...m, start: m.start + diff, end: m.end + diff }
      return m
    })
    setMentions(newMentions)
    setAIMentions(newAIMentions)
    setQuery(value)

    const pos = inputRef.current?.selectionStart || value.length
    const textBefore = value.slice(0, pos)
    const atIdx = textBefore.lastIndexOf('@')
    if (atIdx >= 0) {
      const charBefore = atIdx > 0 ? value[atIdx - 1] : ' '
      const afterAt = value.slice(atIdx + 1, pos)
      if ((charBefore === ' ' || atIdx === 0) && !afterAt.includes(' ')) {
        if (!newMentions.some(m => atIdx >= m.start && atIdx < m.end)) {
          setMentionMode(true); setMentionQuery(afterAt); setMentionStart(atIdx); setMentionSelIdx(0)
          return
        }
      }
    }
    if (mentionMode) { setMentionMode(false); setMentionQuery(''); setMentionStart(-1) }
  }

  const renderedOverlay = useMemo(() => {
    if (mentions.length === 0 && aiMentions.length === 0) return null
    // Merge all mentions into one sorted list
    const allMentions: { start: number; end: number; color: string; key: string }[] = [
      ...mentions.map(m => ({ start: m.start, end: m.end, color: 'var(--color-accent)', key: `m-${m.project.id}` })),
      ...aiMentions.map(m => ({ start: m.start, end: m.end, color: m.ai === 'claude' ? 'rgba(192,132,252,0.3)' : 'rgba(59,130,246,0.3)', key: `ai-${m.ai}` })),
    ].sort((a, b) => a.start - b.start)

    const parts: React.ReactNode[] = []
    let lastIdx = 0
    for (const m of allMentions) {
      if (m.start > lastIdx) parts.push(<span key={`t-${lastIdx}`} style={{ color: 'var(--color-foreground)' }}>{query.slice(lastIdx, m.start)}</span>)
      parts.push(<span key={m.key} style={{ color: 'var(--color-foreground)', fontWeight: 600, background: m.color, borderRadius: 3, padding: '0 2px' }}>{query.slice(m.start, m.end)}</span>)
      lastIdx = m.end
    }
    if (lastIdx < query.length) parts.push(<span key="t-end" style={{ color: 'var(--color-foreground)' }}>{query.slice(lastIdx)}</span>)
    return parts
  }, [query, mentions, aiMentions])

  const syncScroll = () => { if (overlayRef.current && inputRef.current) overlayRef.current.scrollLeft = inputRef.current.scrollLeft }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (mentionMode) { setMentionMode(false); return }
      return
    }
    if (mentionMode) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionSelIdx(i => Math.min(i + 1, mentionResults.length - 1)); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionSelIdx(i => Math.max(i - 1, 0)); return }
      if (e.key === 'Enter') { e.preventDefault(); const mr = mentionResults[mentionSelIdx]; if (mr) tagMentionResult(mr); return }
      if (e.key === 'Tab') { e.preventDefault(); const mr = mentionResults[mentionSelIdx]; if (mr) tagMentionResult(mr); return }
    }
    if (e.key === 'Enter' && !e.shiftKey && !mentionMode) { e.preventDefault(); sendMessage(false); return }
  }

  const filteredChats = savedChats
    .filter(c => !filterProjectId || c.projectIds.includes(filterProjectId))
    .filter(c => !filterVoice || c.voice)
  const projectsInChats = useMemo(() => {
    const ids = new Set(savedChats.flatMap(c => c.projectIds))
    return projects.filter(p => ids.has(p.id))
  }, [savedChats, projects])

  if (!isOpen) return null

  const isSidebar = mode === 'sidebar'

  const morphAnimation = morphDir === 'to-sidebar'
    ? 'ai-morph-to-sidebar 400ms cubic-bezier(0.4, 0, 0.2, 1)'
    : morphDir === 'to-float'
    ? 'ai-morph-to-float 400ms cubic-bezier(0.4, 0, 0.2, 1)'
    : undefined

  const containerStyle: React.CSSProperties = isSidebar
    ? {
        width: 380, height: '100%', borderLeft: '1px solid var(--color-border)',
        background: 'var(--color-card)', display: 'flex', flexDirection: 'column',
        overflow: 'hidden', flexShrink: 0, boxShadow: 'var(--card-shine)',
        animation: morphAnimation,
      }
    : {
        position: 'fixed', bottom: 16, right: 16, zIndex: 60,
        width: 420, height: 560, maxHeight: 'calc(100vh - 60px)',
        background: 'var(--color-card)', border: '1px solid var(--color-border)',
        borderRadius: 14, boxShadow: 'var(--card-shine), 0 20px 60px rgba(0,0,0,0.25)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        animation: morphAnimation,
      }

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={{
        padding: '10px 14px', borderBottom: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
      }}>
        {view === 'history' && (
          <button onClick={() => setLocalView('chat')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 0 }}>
            <ChevronLeft size={16} />
          </button>
        )}
        <Sparkles size={15} style={{ color: 'var(--color-foreground)' }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-foreground)', flex: 1 }}>
          {view === 'history' ? 'Chat History' : 'GYST AI'}
        </span>
        {view === 'chat' && (
          <>
            <button onClick={() => { loadHistory(); setLocalView('history') }} title="Chat History" style={{
              background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 2,
            }} onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-foreground)')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-muted-foreground)')}>
              <MessageSquare size={14} />
            </button>
            <button onClick={newChat} title="New Chat" style={{
              background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 2,
            }} onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-foreground)')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-muted-foreground)')}>
              <Plus size={14} />
            </button>
          </>
        )}
        <button onClick={onToggleMode} title={isSidebar ? 'Float mode' : 'Sidebar mode'} style={{
          background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 2,
        }} onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-foreground)')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-muted-foreground)')}>
          {isSidebar ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
        </button>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 2 }}>
          <X size={14} />
        </button>
      </div>

      {/* ─── History view ─── */}
      {view === 'history' && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            <Filter size={11} style={{ color: 'var(--color-muted-foreground)' }} />
            <button onClick={() => { setFilterProjectId(null); setFilterVoice(false) }} style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
              background: !filterProjectId && !filterVoice ? 'var(--color-foreground)' : 'var(--color-input)', color: !filterProjectId && !filterVoice ? 'var(--color-background)' : 'var(--color-muted-foreground)',
            }}>All</button>
            <button onClick={() => { setFilterVoice(!filterVoice); setFilterProjectId(null) }} style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
              background: filterVoice ? 'var(--color-foreground)' : 'var(--color-input)', color: filterVoice ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              display: 'flex', alignItems: 'center', gap: 3,
            }}><Mic size={9} /> Voice</button>
            {projectsInChats.map(p => (
              <button key={p.id} onClick={() => { setFilterProjectId(p.id); setFilterVoice(false) }} style={{
                fontSize: 10, padding: '2px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
                background: filterProjectId === p.id ? 'var(--color-foreground)' : 'var(--color-input)', color: filterProjectId === p.id ? 'var(--color-background)' : 'var(--color-muted-foreground)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120,
              }}>{p.name}</button>
            ))}
          </div>
          {filteredChats.map(chat => (
            <div key={chat.id} onClick={() => openChat(chat.id)} style={{
              padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--color-border)',
              display: 'flex', alignItems: 'center', gap: 8,
            }} onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-sidebar-accent)')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
              {chat.voice ? <Mic size={13} style={{ color: '#8b5cf6', flexShrink: 0 }} /> : <MessageSquare size={13} style={{ color: 'var(--color-muted-foreground)', flexShrink: 0 }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.title}</div>
                <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', display: 'flex', gap: 6, marginTop: 2 }}>
                  <span>{chat.messages.length} msgs</span>
                  <span>{new Date(chat.updatedAt).toLocaleDateString()}</span>
                  {chat.projectIds.length > 0 && <span>{chat.projectIds.length} projects</span>}
                </div>
              </div>
              <button onClick={e => { e.stopPropagation(); deleteChat(chat.id) }} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', display: 'flex', padding: 2, opacity: 0.5, flexShrink: 0,
              }} onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.opacity = '1' }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-muted-foreground)'; e.currentTarget.style.opacity = '0.5' }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          {filteredChats.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              {filterProjectId ? 'No chats for this project' : 'No chat history yet'}
            </div>
          )}
        </div>
      )}

      {/* ─── Chat view ─── */}
      {view === 'chat' && (
        <>
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            {messages.length === 0 && !loading && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '20px 0' }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={18} style={{ color: 'var(--color-foreground)' }} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-foreground)' }}>GYST AI Assistant</div>
                <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', textAlign: 'center', lineHeight: 1.5 }}>
                  Ask about your projects. Use <span style={{ color: 'var(--color-foreground)', fontWeight: 600 }}>@project</span> to mention, <span style={{ color: '#c084fc', fontWeight: 600 }}>@claude</span> or <span style={{ color: 'var(--color-foreground)', fontWeight: 600 }}>@gemini</span> to pick AI.
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginTop: 6 }}>
                  {["What's left to do?", "Show stalled projects", "List my resources", "Suggest features for my projects"].map(q => (
                    <button key={q} onClick={() => { setQuery(q); setTimeout(() => sendMessage(false), 50) }} style={{
                      padding: '5px 10px', borderRadius: 6, fontSize: 10, background: 'var(--color-input)',
                      border: '1px solid var(--color-border)', color: 'var(--color-muted-foreground)', cursor: 'pointer',
                      transition: 'border-color 120ms, color 120ms',
                    }} onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-foreground)'; e.currentTarget.style.color = 'var(--color-foreground)' }}
                       onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.color = 'var(--color-muted-foreground)' }}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => {
              // Check if this delegation should be inlined into the previous AI message
              if (msg.delegation) {
                const prevMsg = messages[i - 1]
                const isInline = prevMsg && prevMsg.role === 'ai' && prevMsg.source === msg.source && !prevMsg.delegation
                if (isInline) return null // rendered inline below
              }

              // Collect inline delegation tags that follow this AI message
              const inlineDelegations: NonNullable<import('../../types').ChatMessage['delegation']>[] = []
              if (msg.role === 'ai' && !msg.delegation) {
                for (let j = i + 1; j < messages.length; j++) {
                  const next = messages[j]
                  if (next.delegation && next.source === msg.source) {
                    inlineDelegations.push(next.delegation)
                  } else break
                }
              }

              return (
              <div key={i} style={{ animation: 'ai-fade-in 200ms ease' }}>
                {msg.role === 'user' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <div style={{ maxWidth: '85%', padding: '8px 12px', borderRadius: '12px 12px 2px 12px', background: 'var(--color-foreground)', color: 'var(--color-background)', fontSize: 13, lineHeight: 1.5 }}>
                      {msg.voice && <Mic size={10} style={{ display: 'inline', marginRight: 4, opacity: 0.6, verticalAlign: 'middle' }} />}
                      {renderMsgMentions(msg.content, msg.mentions || [])}
                    </div>
                  </div>
                ) : msg.delegation ? (
                  /* ─── Standalone delegation (not inlined — e.g. delayed/hook-triggered) ─── */
                  <DelegationTag delegation={msg.delegation} />
                ) : (
                  <div style={{ maxWidth: '95%', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                      {msg.source === 'claude' ? (
                        <>
                          <Globe size={9} style={{ color: AI_COLORS.claude }} />
                          <span style={{ fontSize: 9, fontWeight: 600, color: AI_COLORS.claude }}>Claude</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={9} style={{ color: AI_COLORS.gemini }} />
                          <span style={{ fontSize: 9, fontWeight: 600, color: AI_COLORS.gemini }}>Gemini</span>
                        </>
                      )}
                    </div>
                    <div style={{
                      display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px',
                      borderRadius: '2px 12px 12px 12px', background: 'var(--color-input)',
                      border: `1px solid ${msg.source === 'claude' ? `${AI_COLORS.claude}33` : `${AI_COLORS.gemini}33`}`,
                      overflow: 'hidden', minWidth: 0,
                    }}>
                      {(msg.blocks || []).map((block, j) => <BlockRenderer key={j} block={block} onNav={navToProject} onApplyActions={applyActions} />)}
                      {/* Inline delegation tags */}
                      {inlineDelegations.map((del, k) => <DelegationTag key={`del-${k}`} delegation={del} inline />)}
                    </div>
                  </div>
                )}
              </div>
              )
            })}

            {loading && activeAI === 'both' ? (
              /* Both AIs: show which is working vs which already responded */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '4px 0' }}>
                {(() => {
                  const claudeDone = messages.some(m => m.role === 'ai' && m.source === 'claude' && !m.delegation && messages.indexOf(m) > messages.map((msg, idx) => msg.role === 'user' ? idx : -1).filter(x => x >= 0).pop()!)
                  const geminiDone = messages.some(m => m.role === 'ai' && m.source === 'gemini' && !m.delegation && messages.indexOf(m) > messages.map((msg, idx) => msg.role === 'user' ? idx : -1).filter(x => x >= 0).pop()!)
                  return <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Globe size={10} style={{ color: AI_COLORS.claude }} />
                      <span style={{ fontSize: 9, fontWeight: 600, color: AI_COLORS.claude }}>Claude</span>
                      {claudeDone ? (
                        <CheckCircle2 size={10} style={{ color: '#22c55e' }} />
                      ) : (
                        <div style={{ display: 'flex', gap: 4 }}>
                          {[0, 0.2, 0.4].map(d => <div key={d} style={{ width: 5, height: 5, borderRadius: '50%', background: AI_COLORS.claude, animation: `pulse 1.2s ease-in-out ${d}s infinite` }} />)}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={10} style={{ color: AI_COLORS.gemini }} />
                      <span style={{ fontSize: 9, fontWeight: 600, color: AI_COLORS.gemini }}>Gemini</span>
                      {geminiDone ? (
                        <CheckCircle2 size={10} style={{ color: '#22c55e' }} />
                      ) : (
                        <div style={{ display: 'flex', gap: 4 }}>
                          {[0, 0.2, 0.4].map(d => <div key={d} style={{ width: 5, height: 5, borderRadius: '50%', background: AI_COLORS.gemini, animation: `pulse 1.2s ease-in-out ${d}s infinite` }} />)}
                        </div>
                      )}
                    </div>
                  </>
                })()}
              </div>
            ) : loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
                {activeAI === 'claude' ? <Globe size={10} style={{ color: AI_COLORS.claude }} /> : <Sparkles size={10} style={{ color: AI_COLORS.gemini }} />}
                <span style={{ fontSize: 9, fontWeight: 600, color: activeAI === 'claude' ? AI_COLORS.claude : AI_COLORS.gemini }}>
                  {activeAI === 'claude' ? 'Claude' : 'Gemini'}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[0, 0.2, 0.4].map(d => <div key={d} style={{ width: 5, height: 5, borderRadius: '50%', background: activeAI === 'claude' ? AI_COLORS.claude : AI_COLORS.gemini, animation: `pulse 1.2s ease-in-out ${d}s infinite` }} />)}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Mention dropdown */}
          {mentionMode && mentionResults.length > 0 && (
            <div style={{ borderTop: '1px solid var(--color-border)', maxHeight: 160, overflowY: 'auto', flexShrink: 0 }}>
              {mentionResults.map((r, i) => (
                <div key={r.kind === 'ai' ? r.ai : r.project.id} onClick={() => tagMentionResult(r)} style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', cursor: 'pointer',
                  background: i === mentionSelIdx ? 'var(--color-sidebar-accent)' : 'transparent', fontSize: 12,
                }} onMouseEnter={() => setMentionSelIdx(i)}>
                  {r.kind === 'ai' ? (
                    <>
                      {r.ai === 'claude' ? <Globe size={11} style={{ color: '#c084fc', flexShrink: 0 }} /> : <Sparkles size={11} style={{ color: '#3b82f6', flexShrink: 0 }} />}
                      <span style={{ fontWeight: 500, color: r.ai === 'claude' ? '#c084fc' : '#3b82f6', flex: 1 }}>{r.label}</span>
                      <span style={{ fontSize: 9, color: 'var(--color-muted-foreground)', fontWeight: 600 }}>AI</span>
                    </>
                  ) : (
                    <>
                      <AtSign size={11} style={{ color: 'var(--color-foreground)', flexShrink: 0 }} />
                      <span style={{ fontWeight: 500, color: 'var(--color-foreground)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.project.name}</span>
                      <span style={{ fontSize: 9, color: statusColors[r.project.status], fontWeight: 600 }}>{r.project.status}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Active modifiers pills */}
          {(modDeepResearch || modWebSearch || modProjekt || attachedFiles.length > 0 || attachedImages.length > 0) && (
            <div style={{ padding: '4px 12px', borderTop: '1px solid var(--color-border)', display: 'flex', flexWrap: 'wrap', gap: 4, flexShrink: 0 }}>
              {modDeepResearch && (
                <span onClick={() => setModDeepResearch(false)} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#8b5cf620', color: '#8b5cf6', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <BookOpen size={9} /> Deep Research <X size={8} />
                </span>
              )}
              {modWebSearch && (
                <span onClick={() => setModWebSearch(false)} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#3b82f620', color: '#3b82f6', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Search size={9} /> Web Search <X size={8} />
                </span>
              )}
              {modProjekt && (
                <span onClick={() => setModProjekt(null)} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#f59e0b20', color: '#f59e0b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <FolderKanban size={9} /> {projects.find(p => p.id === modProjekt)?.name || 'Project'} <X size={8} />
                </span>
              )}
              {attachedFiles.map((f, i) => (
                <span key={`f-${i}`} onClick={() => setAttachedFiles(prev => prev.filter((_, j) => j !== i))} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#22c55e20', color: '#22c55e', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Paperclip size={9} /> {f.split(/[/\\]/).pop()} <X size={8} />
                </span>
              ))}
              {attachedImages.map((f, i) => (
                <span key={`i-${i}`} onClick={() => setAttachedImages(prev => prev.filter((_, j) => j !== i))} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#ec489920', color: '#ec4899', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Image size={9} /> {f.split(/[/\\]/).pop()} <X size={8} />
                </span>
              ))}
            </div>
          )}

          {/* Hook creation mini-form */}
          {hookCreating && (
            <div style={{ padding: '8px 12px', borderTop: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0, background: 'var(--color-card)' }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-foreground)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Create Hook</span>
                <button onClick={() => setHookCreating(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', padding: 0 }}><X size={12} /></button>
              </div>
              <input value={hookTitle} onChange={e => setHookTitle(e.target.value)} placeholder="Hook title" style={{ fontSize: 11, padding: '4px 8px', borderRadius: 4, border: '1px solid var(--color-border)', background: 'var(--color-input)', color: 'var(--color-foreground)', outline: 'none' }} />
              <select value={hookTrigger} onChange={e => setHookTrigger(e.target.value)} style={{ fontSize: 11, padding: '4px 8px', borderRadius: 4, border: '1px solid var(--color-border)', background: 'var(--color-input)', color: 'var(--color-foreground)', outline: 'none' }}>
                <option value="custom">Custom</option>
                <option value="ai-limit-reached">AI Limit Reached</option>
                <option value="ai-error">AI Error</option>
                <option value="project-created">Project Created</option>
                <option value="project-done">Project Done</option>
                <option value="feature-done">Feature Done</option>
                <option value="ai-delegated">AI Delegated</option>
              </select>
              <input value={hookMessage} onChange={e => setHookMessage(e.target.value)} placeholder="Hook message" style={{ fontSize: 11, padding: '4px 8px', borderRadius: 4, border: '1px solid var(--color-border)', background: 'var(--color-input)', color: 'var(--color-foreground)', outline: 'none' }} />
              <button onClick={() => {
                if (!hookTitle.trim()) return
                addHook({ id: nanoid(), trigger: hookTrigger as 'custom', title: hookTitle, message: hookMessage, dismissible: true, createdAt: new Date().toISOString() })
                setHookTitle(''); setHookMessage(''); setHookTrigger('custom'); setHookCreating(false)
              }} disabled={!hookTitle.trim()} style={{
                fontSize: 11, padding: '4px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
                background: hookTitle.trim() ? 'var(--color-foreground)' : 'var(--color-input)',
                color: hookTitle.trim() ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              }}>Create</button>
            </div>
          )}

          {/* Input */}
          <div style={{ padding: '10px 12px', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {/* + Button */}
            <div style={{ position: 'relative', flexShrink: 0 }} ref={plusMenuRef}>
              <button onClick={() => { setPlusMenuOpen(!plusMenuOpen); setMoreMenuOpen(false) }} style={{
                width: 28, height: 28, borderRadius: 7, border: '1px solid var(--color-border)', cursor: 'pointer',
                background: plusMenuOpen ? 'var(--color-sidebar-accent)' : 'transparent',
                color: 'var(--color-muted-foreground)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 150ms',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebar-accent)'; e.currentTarget.style.color = 'var(--color-foreground)' }}
                onMouseLeave={e => { if (!plusMenuOpen) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-muted-foreground)' } }}
              >
                <Plus size={14} />
              </button>

              {/* Popup menu */}
              {plusMenuOpen && (
                <div style={{
                  position: 'absolute', bottom: '100%', left: 0, marginBottom: 6,
                  background: 'var(--color-card)', border: '1px solid var(--color-border)',
                  borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.3)', minWidth: 180,
                  overflow: 'hidden', animation: 'ai-fade-in 150ms ease', zIndex: 100,
                }}>
                  {/* Files/Folders */}
                  <button onClick={async () => {
                    const r = await window.electronAPI.pickFilesOrFolders()
                    if (r.paths.length > 0) setAttachedFiles(prev => [...prev, ...r.paths])
                    setPlusMenuOpen(false)
                  }} style={{
                    width: '100%', padding: '8px 12px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    background: 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                  }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                     onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <Paperclip size={13} style={{ color: '#22c55e' }} /> Files / Folders
                  </button>

                  {/* Images */}
                  <button onClick={async () => {
                    const r = await window.electronAPI.pickImagesForChat()
                    if (r.paths.length > 0) setAttachedImages(prev => [...prev, ...r.paths])
                    setPlusMenuOpen(false)
                  }} style={{
                    width: '100%', padding: '8px 12px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    background: 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                  }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                     onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <Image size={13} style={{ color: '#ec4899' }} /> Images
                  </button>

                  {/* Create Hook */}
                  <button onClick={() => { setHookCreating(true); setPlusMenuOpen(false) }} style={{
                    width: '100%', padding: '8px 12px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    background: 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                  }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                     onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <Webhook size={13} style={{ color: '#f59e0b' }} /> Create Hook
                  </button>

                  {/* Separator */}
                  <div style={{ height: 1, background: 'var(--color-border)', margin: '2px 0' }} />

                  {/* Projekt */}
                  <div style={{ position: 'relative' }}>
                    <button onClick={() => {
                      // If already have a project active, toggle off. Otherwise show project picker inline
                      if (modProjekt) { setModProjekt(null); setPlusMenuOpen(false); return }
                      // Auto-pick current project if viewing one
                      if (activeView.type === 'project' && activeView.projectId) {
                        setModProjekt(activeView.projectId); setPlusMenuOpen(false); return
                      }
                    }} style={{
                      width: '100%', padding: '8px 12px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                      background: modProjekt ? 'var(--color-sidebar-accent)' : 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                    }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                       onMouseLeave={e => { if (!modProjekt) e.currentTarget.style.background = 'transparent' }}>
                      <FolderKanban size={13} style={{ color: '#f59e0b' }} /> Projekt {modProjekt && <span style={{ fontSize: 9, color: '#22c55e', marginLeft: 'auto' }}>ON</span>}
                    </button>
                    {/* Quick project list if not currently on a project page */}
                    {!modProjekt && activeView.type !== 'project' && (
                      <div style={{ maxHeight: 120, overflowY: 'auto' }}>
                        {projects.filter(p => !p.archived).slice(0, 8).map(p => (
                          <button key={p.id} onClick={() => { setModProjekt(p.id); setPlusMenuOpen(false) }} style={{
                            width: '100%', padding: '5px 12px 5px 33px', border: 'none', cursor: 'pointer',
                            background: 'transparent', color: 'var(--color-muted-foreground)', fontSize: 11, textAlign: 'left',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }} onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebar-accent)'; e.currentTarget.style.color = 'var(--color-foreground)' }}
                             onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-muted-foreground)' }}>
                            {p.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Separator */}
                  <div style={{ height: 1, background: 'var(--color-border)', margin: '2px 0' }} />

                  {/* ...More */}
                  <button onClick={() => setMoreMenuOpen(!moreMenuOpen)} style={{
                    width: '100%', padding: '8px 12px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    background: moreMenuOpen ? 'var(--color-sidebar-accent)' : 'transparent', color: 'var(--color-muted-foreground)', fontSize: 12, textAlign: 'left',
                  }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                     onMouseLeave={e => { if (!moreMenuOpen) e.currentTarget.style.background = 'transparent' }}>
                    <MoreHorizontal size={13} /> More <ChevronRight size={10} style={{ marginLeft: 'auto' }} />
                  </button>

                  {/* More submenu */}
                  {moreMenuOpen && (
                    <div style={{ borderTop: '1px solid var(--color-border)' }}>
                      <button onClick={() => { setModDeepResearch(!modDeepResearch); setPlusMenuOpen(false); setMoreMenuOpen(false) }} style={{
                        width: '100%', padding: '8px 12px 8px 24px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                        background: modDeepResearch ? 'var(--color-sidebar-accent)' : 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                      }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                         onMouseLeave={e => { if (!modDeepResearch) e.currentTarget.style.background = 'transparent' }}>
                        <BookOpen size={13} style={{ color: '#8b5cf6' }} /> Deep Research {modDeepResearch && <span style={{ fontSize: 9, color: '#22c55e', marginLeft: 'auto' }}>ON</span>}
                      </button>
                      <button onClick={() => { setModWebSearch(!modWebSearch); setPlusMenuOpen(false); setMoreMenuOpen(false) }} style={{
                        width: '100%', padding: '8px 12px 8px 24px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                        background: modWebSearch ? 'var(--color-sidebar-accent)' : 'transparent', color: 'var(--color-foreground)', fontSize: 12, textAlign: 'left',
                      }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebar-accent)'}
                         onMouseLeave={e => { if (!modWebSearch) e.currentTarget.style.background = 'transparent' }}>
                        <Search size={13} style={{ color: '#3b82f6' }} /> Web Search {modWebSearch && <span style={{ fontSize: 9, color: '#22c55e', marginLeft: 'auto' }}>ON</span>}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
              {(mentions.length > 0 || aiMentions.length > 0) && (
                <div ref={overlayRef} style={{
                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none',
                  fontSize: 13, lineHeight: '20px', whiteSpace: 'pre', overflow: 'hidden', fontFamily: 'inherit',
                  display: 'flex', alignItems: 'center',
                }}>
                  <span>{renderedOverlay}</span>
                </div>
              )}
              <input
                ref={inputRef}
                value={query}
                onChange={e => handleInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onScroll={syncScroll}
                placeholder="Ask anything... (@project, @claude, @gemini)"
                data-voice-input
                style={{
                  width: '100%', border: 'none', outline: 'none',
                  background: 'transparent', fontSize: 13, lineHeight: '20px', fontFamily: 'inherit',
                  color: (mentions.length > 0 || aiMentions.length > 0) ? 'transparent' : 'var(--color-foreground)',
                  caretColor: 'var(--color-foreground)',
                }}
              />
            </div>
            <button onClick={() => sendMessage(false)} disabled={loading || (!query.trim() && mentions.length === 0)} style={{
              width: 30, height: 30, borderRadius: 8, border: 'none', cursor: 'pointer', flexShrink: 0,
              background: query.trim() || mentions.length ? 'var(--color-foreground)' : 'var(--color-input)',
              color: query.trim() || mentions.length ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: loading ? 0.5 : 1,
              transition: 'background 150ms, color 150ms',
            }}>
              <Send size={13} />
            </button>
            {/* Gemini Live voice button */}
            <button
              onClick={liveActive ? stopLive : startLive}
              disabled={liveConnecting}
              title={liveActive ? 'End live conversation' : 'Start Gemini Live voice'}
              style={{
                width: 30, height: 30, borderRadius: 8, border: 'none', cursor: 'pointer', flexShrink: 0,
                background: liveActive ? '#ef4444' : liveConnecting ? 'var(--color-input)' : 'var(--color-input)',
                color: liveActive ? '#fff' : 'var(--color-muted-foreground)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                opacity: liveConnecting ? 0.5 : 1,
                transition: 'background 150ms, color 150ms',
                animation: liveActive ? 'pulse 2s ease-in-out infinite' : undefined,
              }}
            >
              {liveActive ? <PhoneOff size={13} /> : liveConnecting ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Radio size={13} />}
            </button>
          </div>

          {/* Gemini Live overlay */}
          {liveActive && (
            <div style={{
              padding: '8px 12px', borderTop: '1px solid var(--color-border)',
              background: 'rgba(239, 68, 68, 0.05)', display: 'flex', flexDirection: 'column', gap: 4,
              maxHeight: 120, overflowY: 'auto',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', flexShrink: 0, animation: 'pulse 1.5s ease-in-out infinite' }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: '#ef4444' }}>Gemini Live</span>
                {liveDelegations.length > 0 && (
                  <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>
                    ({liveDelegations.length} task{liveDelegations.length > 1 ? 's' : ''} running)
                  </span>
                )}
                <button onClick={stopLive} style={{
                  marginLeft: 'auto', padding: '2px 8px', borderRadius: 4, border: '1px solid #ef4444',
                  background: 'transparent', color: '#ef4444', fontSize: 10, cursor: 'pointer', flexShrink: 0,
                }}>End</button>
              </div>
              {liveInputText && (
                <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', fontStyle: 'italic', lineHeight: 1.4 }}>
                  You: {liveInputText}
                </div>
              )}
              {liveOutputText && (
                <div style={{ fontSize: 11, color: 'var(--color-foreground)', lineHeight: 1.4 }}>
                  AI: {liveOutputText}
                </div>
              )}
              {liveDelegations.map((d, i) => (
                <div key={i} style={{ fontSize: 10, color: '#3b82f6', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Loader2 size={10} style={{ animation: 'spin 1s linear infinite' }} /> {d}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 0.3; transform: scale(0.8) } 50% { opacity: 1; transform: scale(1) } }
        @keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
        @keyframes ai-fade-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: translateY(0) } }
        @keyframes ai-morph-to-sidebar {
          0% { opacity: 0; transform: scale(0.88) translateX(-24px) translateY(50px); border-radius: 14px; filter: blur(6px); }
          35% { opacity: 0.7; filter: blur(2px); }
          100% { opacity: 1; transform: scale(1) translateX(0) translateY(0); border-radius: 0; filter: blur(0); }
        }
        @keyframes ai-morph-to-float {
          0% { opacity: 0; transform: scale(1.12) translateX(16px) translateY(-40px); border-radius: 0; filter: blur(6px); }
          35% { opacity: 0.7; filter: blur(2px); }
          100% { opacity: 1; transform: scale(1) translateX(0) translateY(0); border-radius: 14px; filter: blur(0); }
        }
      `}</style>
    </div>
  )
}
