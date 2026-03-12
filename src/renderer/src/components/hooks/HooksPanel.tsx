import { useState, useEffect } from 'react'
import { X, Trash2, Bell, AlertTriangle, Zap, Clock } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { AppHook } from '../../types'

const triggerColors: Record<string, string> = {
  'ai-limit-reached': '#ef4444',
  'ai-error': '#f59e0b',
  'project-created': '#3b82f6',
  'project-done': '#22c55e',
  'feature-done': '#22c55e',
  'custom': '#8b5cf6',
}

const triggerIcons: Record<string, React.ReactNode> = {
  'ai-limit-reached': <AlertTriangle size={12} />,
  'ai-error': <AlertTriangle size={12} />,
  'project-created': <Zap size={12} />,
  'project-done': <Zap size={12} />,
  'feature-done': <Zap size={12} />,
  'custom': <Bell size={12} />,
}

export default function HooksPanel() {
  const { hooks, dismissHook, removeHook } = useProjectStore()
  const activeHooks = hooks.filter(h => !h.dismissed)

  if (activeHooks.length === 0) return null

  return (
    <div style={{
      position: 'fixed', bottom: 16, left: 16, zIndex: 55,
      display: 'flex', flexDirection: 'column-reverse', gap: 6,
      maxHeight: 'calc(100vh - 100px)', overflowY: 'auto',
      pointerEvents: 'auto',
    }}>
      {activeHooks.slice(-5).map((hook) => {
        const color = triggerColors[hook.trigger] || '#8b5cf6'
        return (
          <div key={hook.id} style={{
            width: 300, padding: '10px 12px', borderRadius: 8,
            background: 'var(--color-card)', border: '1px solid var(--color-border)',
            borderLeft: `3px solid ${color}`,
            boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
            animation: 'hook-slide-in 300ms ease',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ color }}>{triggerIcons[hook.trigger] || <Bell size={12} />}</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-foreground)', flex: 1 }}>{hook.title}</span>
              <span style={{ fontSize: 9, color: 'var(--color-muted-foreground)' }}>
                {new Date(hook.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              {hook.dismissible && (
                <button onClick={() => dismissHook(hook.id)} style={{
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                  padding: 2, display: 'flex',
                }} onMouseEnter={e => e.currentTarget.style.color = 'var(--color-foreground)'}
                   onMouseLeave={e => e.currentTarget.style.color = 'var(--color-muted-foreground)'}>
                  <X size={12} />
                </button>
              )}
              <button onClick={() => removeHook(hook.id)} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                padding: 2, display: 'flex', opacity: 0.5,
              }} onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.opacity = '1' }}
                 onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-muted-foreground)'; e.currentTarget.style.opacity = '0.5' }}>
                <Trash2 size={10} />
              </button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', lineHeight: 1.4 }}>{hook.message}</div>
            {hook.meta?.continueAt && (
              <div style={{ fontSize: 10, color, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Clock size={9} /> Continues: {hook.meta.continueAt}
              </div>
            )}
          </div>
        )
      })}
      <style>{`
        @keyframes hook-slide-in { from { opacity: 0; transform: translateX(-20px) } to { opacity: 1; transform: translateX(0) } }
      `}</style>
    </div>
  )
}
