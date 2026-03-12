import { useEffect, useState, useCallback, useRef } from 'react'
import { Sparkles } from 'lucide-react'
import { useProjectStore } from './stores/projectStore'
import Sidebar from './components/layout/Sidebar'
import TitleBar from './components/layout/TitleBar'
import ProjectList from './components/project/ProjectList'
import ProjectView from './components/project/ProjectView'
import GlobalResources from './components/resources/GlobalResources'
import Dashboard from './components/dashboard/Dashboard'
import TasksPage from './components/tasks/TasksPage'
import SettingsPage from './components/settings/SettingsPage'
import ActivityLog from './components/logs/ActivityLog'
import FileExplorer from './components/files/FileExplorer'
import CommandPalette from './components/palette/CommandPalette'
import AIPanel from './components/ai/AIPanel'
import VoiceButton from './components/ai/VoiceButton'
import HooksPanel from './components/hooks/HooksPanel'

export default function App() {
  const { init, loaded, activeView } = useProjectStore()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiMode, setAiMode] = useState<'float' | 'sidebar'>('float')
  const [aiInitialQuery, setAiInitialQuery] = useState<string | undefined>(undefined)
  const [maximized, setMaximized] = useState(false)

  // Voice send callback — AIPanel registers its sendMessage here
  const voiceSendRef = useRef<((text: string, voice: boolean) => void) | null>(null)

  const openPalette = useCallback(() => setPaletteOpen(true), [])
  const closePalette = useCallback(() => setPaletteOpen(false), [])
  const openAI = useCallback((query?: string) => { setAiInitialQuery(query); setAiOpen(true) }, [])
  const closeAI = useCallback(() => { setAiOpen(false); setAiInitialQuery(undefined) }, [])
  const toggleAI = useCallback(() => setAiOpen(p => !p), [])

  const handleVoiceTranscript = useCallback((text: string) => {
    setAiOpen(true)
    // Slight delay so AIPanel mounts before we try to use its input
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('[data-voice-input]')
      if (input) { input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })) }
    }, 100)
  }, [])

  const handleVoiceSendDirect = useCallback((text: string, voice: boolean) => {
    setAiOpen(true)
    // Wait for AIPanel to mount and register its send callback
    const trySend = () => {
      if (voiceSendRef.current) voiceSendRef.current(text, voice)
      else setTimeout(trySend, 100)
    }
    setTimeout(trySend, 50)
  }, [])

  // Track maximized state for border-radius
  useEffect(() => {
    window.electronAPI.windowIsMaximized().then(setMaximized)
    window.electronAPI.onMaximizedChange(setMaximized)
  }, [])

  // Global Ctrl+K listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setPaletteOpen(p => !p)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    init()
  }, [init])

  if (!loaded) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh',
        background: 'var(--color-background)', borderRadius: maximized ? 0 : 10, overflow: 'hidden',
      }}>
        <span style={{ color: 'var(--color-muted-foreground)', fontSize: 14 }}>Loading...</span>
      </div>
    )
  }

  const windowRadius = maximized ? 0 : 10

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100vh',
      background: 'var(--color-background)',
      borderRadius: windowRadius, overflow: 'hidden',
      transition: 'border-radius 200ms ease',
    }}>
      <CommandPalette isOpen={paletteOpen} onClose={closePalette} onOpenAI={openAI} />
      <TitleBar />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar onSearchClick={openPalette} />
        <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', transition: 'flex 250ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
          <div style={{ padding: '32px 40px', maxWidth: '100%' }}>
            {activeView.type === 'home' ? (
              <Dashboard />
            ) : activeView.type === 'tasks' ? (
              <TasksPage />
            ) : activeView.type === 'resources' ? (
              <GlobalResources />
            ) : activeView.type === 'settings' ? (
              <SettingsPage />
            ) : activeView.type === 'logs' ? (
              <ActivityLog />
            ) : activeView.type === 'files' ? (
              <FileExplorer onAskAI={(query) => { openAI(query) }} />
            ) : activeView.type === 'project' ? (
              <ProjectView projectId={activeView.projectId} />
            ) : (
              <ProjectList />
            )}
          </div>
        </main>
        <AIPanel isOpen={aiOpen} onClose={closeAI} mode={aiMode} onToggleMode={() => setAiMode(m => m === 'float' ? 'sidebar' : 'float')} initialQuery={aiInitialQuery} voiceSendRef={voiceSendRef} />
      </div>

      {/* Always-mounted voice listener (handles hotkey, glow, overlay) */}
      <VoiceButton onTranscript={handleVoiceTranscript} onSendDirect={handleVoiceSendDirect} />

      {/* Hooks notification panel */}
      <HooksPanel />

      {/* AI Floating Button */}
      {!aiOpen && (
        <button
          onClick={toggleAI}
          style={{
            position: 'fixed', bottom: 20, right: 20, zIndex: 55,
            width: 48, height: 48, borderRadius: 14, border: 'none', cursor: 'pointer',
            background: '#111', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
            transition: 'transform 150ms ease, box-shadow 150ms ease',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 6px 24px rgba(0,0,0,0.4)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.3)' }}
          title="Open AI Assistant"
        >
          <Sparkles size={22} />
        </button>
      )}
    </div>
  )
}
