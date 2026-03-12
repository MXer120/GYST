import { useState, useEffect, useRef } from 'react'
import { Key, ExternalLink, Eye, EyeOff, Check, Sparkles, Plus, Trash2, Sun, Moon, Power, Settings2, Mic, ChevronDown, RotateCcw, Server, FileText, Save, FolderOpen, Terminal } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { VoiceSettings, VoiceCommand, VoiceMode, MCPServer, ProjectSettings, GeminiModelConfig } from '../../types'
import { nanoid } from 'nanoid'
import { DEFAULT_VOICE_COMMANDS } from '../../lib/voiceCommands'

export default function SettingsPage() {
  const { theme, toggleTheme } = useProjectStore()
  const [keys, setKeys] = useState<string[]>([])
  const [showKeys, setShowKeys] = useState(false)
  const [saved, setSaved] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [autoStart, setAutoStart] = useState(false)
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({ mode: 'push-to-talk', commands: [], hotkey: 'Ctrl+Shift+V', autoSend: true, pttAutoSend: true, inputDeviceId: '', outputDeviceId: '', deepgramKey: '', ttsEnabled: false, ttsModel: 'aura-2-arcas-en', voiceProvider: 'deepgram' })
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [editingCmd, setEditingCmd] = useState<string | null>(null)
  const [newPhrase, setNewPhrase] = useState('')
  const [newAction, setNewAction] = useState('addFeature')
  const [mcpServers, setMcpServers] = useState<MCPServer[]>([])
  const [newMcpName, setNewMcpName] = useState('')
  const [newMcpCommand, setNewMcpCommand] = useState('')
  const [newMcpArgs, setNewMcpArgs] = useState('')
  const [systemPromptPath, setSystemPromptPath] = useState('')
  const [systemPromptContent, setSystemPromptContent] = useState('')
  const [systemPromptLoaded, setSystemPromptLoaded] = useState(false)
  const [systemPromptSaved, setSystemPromptSaved] = useState(false)
  const [projectSettings, setProjectSettings] = useState<ProjectSettings>({ ide: 'cursor', startClaude: true, workDirectory: '' })
  const [modelConfig, setModelConfig] = useState<GeminiModelConfig>({
    primary: 'gemini-3.1-flash-lite',
    backup1: 'gemini-2.5-flash',
    backup2: 'gemma-3-27b-it',
    voiceModel: 'gemini-2.5-flash-native-audio-dialog',
    useNativeAudio: false,
  })
  const [hotkeyError, setHotkeyError] = useState(false)
  const [activeSection, setActiveSection] = useState('general')
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [homeDir, setHomeDir] = useState('')

  const voiceActions = [
    { value: 'addFeature', label: 'Add Feature', vars: '{feature}, {project}' },
    { value: 'setStatus', label: 'Set Status', vars: '{project}, {status}' },
    { value: 'navigate', label: 'Navigate', vars: '{project}' },
    { value: 'star', label: 'Star', vars: '{project}' },
    { value: 'archive', label: 'Archive', vars: '{project}' },
    { value: 'addTodo', label: 'Add Todo', vars: '{text}, {project}' },
  ]

  useEffect(() => {
    window.electronAPI.getGeminiKeys().then(k => setKeys(k || []))
    window.electronAPI.getAutoStart().then(setAutoStart)
    window.electronAPI.getVoiceSettings().then(setVoiceSettings)
    window.electronAPI.getHomeDir().then(h => setHomeDir(h || ''))
    navigator.mediaDevices?.enumerateDevices().then(devices => setAudioDevices(devices)).catch(() => {})
    window.electronAPI.getMcpServers().then(s => setMcpServers(s || []))
    window.electronAPI.getProjectSettings().then(setProjectSettings)
    window.electronAPI.getGeminiModelConfig().then(setModelConfig)
  }, [])

  const saveVoiceSettings = async (updated: VoiceSettings) => {
    setVoiceSettings(updated)
    await window.electronAPI.setVoiceSettings(updated)
  }

  const saveProjectSettings = async (updated: ProjectSettings) => {
    setProjectSettings(updated)
    await window.electronAPI.setProjectSettings(updated)
  }

  const saveModelConfig = async (updated: GeminiModelConfig) => {
    setModelConfig(updated)
    await window.electronAPI.setGeminiModelConfig(updated)
  }

  const GEMINI_MODELS = [
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', desc: '15 RPM \u2022 500 RPD' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', desc: '10 RPM \u2022 20 RPD' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: '5 RPM \u2022 20 RPD' },
    { id: 'gemini-3-flash', name: 'Gemini 3 Flash', desc: '5 RPM \u2022 20 RPD' },
    { id: 'gemma-3-27b-it', name: 'Gemma 3 27B', desc: '30 RPM \u2022 14.4K RPD' },
    { id: 'gemma-3-12b-it', name: 'Gemma 3 12B', desc: '30 RPM \u2022 14.4K RPD' },
    { id: 'gemma-3-4b-it', name: 'Gemma 3 4B', desc: '30 RPM \u2022 14.4K RPD' },
    { id: 'gemma-3-2b-it', name: 'Gemma 3 2B', desc: '30 RPM \u2022 14.4K RPD' },
    { id: 'gemma-3-1b-it', name: 'Gemma 3 1B', desc: '30 RPM \u2022 14.4K RPD' },
  ]

  const addVoiceCommand = () => {
    if (!newPhrase.trim()) return
    const cmd: VoiceCommand = { id: nanoid(), phrase: newPhrase.trim(), action: newAction, parameters: {} }
    saveVoiceSettings({ ...voiceSettings, commands: [...voiceSettings.commands, cmd] })
    setNewPhrase(''); setNewAction('addFeature')
  }

  const removeVoiceCommand = (id: string) => {
    saveVoiceSettings({ ...voiceSettings, commands: voiceSettings.commands.filter(c => c.id !== id) })
  }

  const updateVoiceCommand = (id: string, updates: Partial<VoiceCommand>) => {
    saveVoiceSettings({
      ...voiceSettings,
      commands: voiceSettings.commands.map(c => c.id === id ? { ...c, ...updates } : c),
    })
  }

  const loadDefaultCommands = () => {
    const existingPhrases = new Set(voiceSettings.commands.map(c => c.phrase.toLowerCase()))
    const newCmds = DEFAULT_VOICE_COMMANDS.filter(c => !existingPhrases.has(c.phrase.toLowerCase()))
      .map(c => ({ ...c, id: nanoid() }))
    saveVoiceSettings({ ...voiceSettings, commands: [...voiceSettings.commands, ...newCmds] })
  }

  const [recordingHotkey, setRecordingHotkey] = useState(false)

  // Map browser key events to Electron accelerator strings — covers ALL keys including dead keys
  const keyToAccelerator = (e: KeyboardEvent): string | null => {
    const code = e.code
    const key = e.key
    // Modifier-only → wait
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return null

    // Physical key code mapping — most reliable, works for dead keys and non-US layouts
    const codeMap: Record<string, string> = {
      // German ^ key (dead key, physical Backquote) and < key (IntlBackslash)
      Backquote: '`', IntlBackslash: '\\',
      Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
      Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
      // Numpad
      Numpad0: 'num0', Numpad1: 'num1', Numpad2: 'num2', Numpad3: 'num3', Numpad4: 'num4',
      Numpad5: 'num5', Numpad6: 'num6', Numpad7: 'num7', Numpad8: 'num8', Numpad9: 'num9',
      NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult',
      NumpadDivide: 'numdiv', NumpadDecimal: 'numdec', NumpadEnter: 'Return',
      // Navigation & special
      Space: 'Space', Enter: 'Return', Backspace: 'Backspace', Tab: 'Tab',
      Escape: 'Escape', Delete: 'Delete', Insert: 'Insert',
      Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      CapsLock: 'Capslock', NumLock: 'Numlock', ScrollLock: 'Scrolllock',
      PrintScreen: 'PrintScreen', Pause: 'Pause', ContextMenu: 'ContextMenu',
    }
    // Dead keys or unidentified → always use code map
    if (key === 'Dead' || key === 'Unidentified' || key === '^' || key === '<') {
      return codeMap[code] || code
    }
    if (codeMap[code] && !code.startsWith('Key') && !code.startsWith('Digit')) return codeMap[code]
    // F keys
    const fMatch = code.match(/^F(\d+)$/)
    if (fMatch) return `F${fMatch[1]}`
    // Media keys (use key name directly)
    const mediaMap: Record<string, string> = {
      AudioVolumeUp: 'VolumeUp', AudioVolumeDown: 'VolumeDown', AudioVolumeMute: 'VolumeMute',
      MediaTrackNext: 'MediaNextTrack', MediaTrackPrevious: 'MediaPreviousTrack',
      MediaStop: 'MediaStop', MediaPlayPause: 'MediaPlayPause',
    }
    if (mediaMap[key] || mediaMap[code]) return mediaMap[key] || mediaMap[code]
    // Letters & digits — use the physical key code for layout independence
    if (code.startsWith('Key')) return code.slice(3) // KeyA → A
    if (code.startsWith('Digit')) return code.slice(5) // Digit1 → 1
    // Single printable character
    if (key.length === 1) return key.toUpperCase()
    return key
  }

  // Hotkey recorder
  useEffect(() => {
    if (!recordingHotkey) return
    const handler = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const keyName = keyToAccelerator(e)
      if (!keyName) return
      const parts: string[] = []
      if (e.ctrlKey) parts.push('Ctrl')
      if (e.shiftKey) parts.push('Shift')
      if (e.altKey) parts.push('Alt')
      if (e.metaKey) parts.push('Super')
      parts.push(keyName)
      const accelerator = parts.join('+')
      setRecordingHotkey(false)
      setHotkeyError(false)
      window.electronAPI.registerVoiceHotkey(accelerator).then(ok => {
        if (ok) {
          saveVoiceSettings({ ...voiceSettings, hotkey: accelerator })
        } else {
          setHotkeyError(true)
          setTimeout(() => setHotkeyError(false), 4000)
        }
      })
    }
    // Use keydown + keyup to catch keys the browser normally blocks
    const upHandler = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation() }
    window.addEventListener('keydown', handler, true)
    window.addEventListener('keyup', upHandler, true)
    return () => { window.removeEventListener('keydown', handler, true); window.removeEventListener('keyup', upHandler, true) }
  }, [recordingHotkey, voiceSettings])

  // Fallback dropdown keys for keys the browser can't capture
  const fallbackKeys = [
    { value: '', label: 'Or pick key...' },
    { value: '`', label: '^ / ` (Backtick / DE caret)' },
    { value: '\\', label: '< / \\ (IntlBackslash / DE less-than)' },
    { value: 'PrintScreen', label: 'Print Screen' },
    { value: 'Pause', label: 'Pause / Break' },
    { value: 'Scrolllock', label: 'Scroll Lock' },
    { value: 'ContextMenu', label: 'Context Menu' },
    ...Array.from({ length: 24 }, (_, i) => ({ value: `F${i + 1}`, label: `F${i + 1}` })),
    { value: 'VolumeUp', label: 'Volume Up' }, { value: 'VolumeDown', label: 'Volume Down' },
    { value: 'VolumeMute', label: 'Volume Mute' },
    { value: 'MediaNextTrack', label: 'Media Next' }, { value: 'MediaPreviousTrack', label: 'Media Prev' },
    { value: 'MediaStop', label: 'Media Stop' }, { value: 'MediaPlayPause', label: 'Media Play/Pause' },
    { value: 'num0', label: 'Numpad 0' }, { value: 'num1', label: 'Numpad 1' }, { value: 'num2', label: 'Numpad 2' },
    { value: 'num3', label: 'Numpad 3' }, { value: 'num4', label: 'Numpad 4' }, { value: 'num5', label: 'Numpad 5' },
    { value: 'num6', label: 'Numpad 6' }, { value: 'num7', label: 'Numpad 7' }, { value: 'num8', label: 'Numpad 8' },
    { value: 'num9', label: 'Numpad 9' },
  ]

  const [hkMods, setHkMods] = useState<{ ctrl: boolean; shift: boolean; alt: boolean }>({ ctrl: false, shift: false, alt: false })

  const applyHotkeyFromPicker = (key: string) => {
    if (!key) return
    const parts: string[] = []
    if (hkMods.ctrl) parts.push('Ctrl')
    if (hkMods.shift) parts.push('Shift')
    if (hkMods.alt) parts.push('Alt')
    parts.push(key)
    const accelerator = parts.join('+')
    setHotkeyError(false)
    window.electronAPI.registerVoiceHotkey(accelerator).then(ok => {
      if (ok) {
        saveVoiceSettings({ ...voiceSettings, hotkey: accelerator })
      } else {
        setHotkeyError(true)
        setTimeout(() => setHotkeyError(false), 4000)
      }
    })
  }

  const saveKeys = async (updated: string[]) => {
    const filtered = updated.filter(k => k.trim())
    await window.electronAPI.setGeminiKeys(filtered)
    setKeys(filtered)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const addKey = () => {
    if (!newKey.trim()) return
    const updated = [...keys, newKey.trim()]
    saveKeys(updated)
    setNewKey('')
  }

  const removeKey = (idx: number) => {
    const updated = keys.filter((_, i) => i !== idx)
    saveKeys(updated)
  }

  const sectionStyle: React.CSSProperties = {
    background: 'var(--color-card)',
    border: '1px solid var(--color-border)',
    borderRadius: 10,
    padding: '20px 24px',
    boxShadow: 'var(--card-glow)',
  }

  const labelStyle: React.CSSProperties = {
    fontSize: 13, fontWeight: 500,
    color: 'var(--color-foreground)',
    marginBottom: 4,
  }

  const descStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'var(--color-muted-foreground)',
    marginBottom: 12,
    lineHeight: 1.5,
  }

  const sections = [
    { id: 'general', label: 'General', icon: <Settings2 size={13} /> },
    { id: 'projects', label: 'Projects', icon: <FolderOpen size={13} /> },
    { id: 'ai', label: 'AI', icon: <Sparkles size={13} /> },
    { id: 'voice', label: 'Voice', icon: <Mic size={13} /> },
    { id: 'mcp', label: 'MCP', icon: <Server size={13} /> },
    { id: 'external', label: 'External AI', icon: <FileText size={13} /> },
  ]

  const scrollToSection = (id: string) => {
    setActiveSection(id)
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div style={{ maxWidth: 600, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--color-foreground)', marginBottom: 0 }}>
        Settings
      </h1>

      {/* Section nav */}
      <div style={{
        display: 'flex', gap: 4, flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 10,
        background: 'var(--color-background)', paddingBottom: 8, paddingTop: 4,
      }}>
        {sections.map(s => (
          <button key={s.id} onClick={() => scrollToSection(s.id)} style={{
            display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 6,
            border: activeSection === s.id ? '1px solid var(--color-ring)' : '1px solid var(--color-border)',
            background: activeSection === s.id ? 'var(--color-foreground)' : 'transparent',
            color: activeSection === s.id ? 'var(--color-background)' : 'var(--color-muted-foreground)',
            cursor: 'pointer', fontSize: 11, fontWeight: 500, transition: 'all 150ms',
          }}>
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      {/* General */}
      <div ref={el => { sectionRefs.current['general'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Settings2 size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>
            General
          </span>
        </div>

        {/* Theme toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={labelStyle}>Appearance</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Switch between light and dark mode
            </div>
          </div>
          <button
            onClick={toggleTheme}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px', borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'transparent', cursor: 'pointer',
              fontSize: 12, fontWeight: 500,
              color: 'var(--color-foreground)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        {/* Divider */}
        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Auto-start */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={labelStyle}>Auto-start</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Launch app on system startup
            </div>
          </div>
          <button
            onClick={async () => {
              const result = await window.electronAPI.setAutoStart(!autoStart)
              setAutoStart(result)
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px', borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'transparent', cursor: 'pointer',
              fontSize: 12, fontWeight: 500,
              color: autoStart ? 'var(--success)' : 'var(--color-muted-foreground)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Power size={14} />
            {autoStart ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Projects */}
      <div ref={el => { sectionRefs.current['projects'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <FolderOpen size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>Projects</span>
        </div>

        {/* IDE */}
        <div style={{ marginBottom: 14 }}>
          <div style={labelStyle}>IDE / Editor</div>
          <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
            Application launched when starting a project
          </div>
          <div style={{ position: 'relative' }}>
            <select
              value={projectSettings.ide}
              onChange={e => saveProjectSettings({ ...projectSettings, ide: e.target.value })}
              style={{
                width: '100%', padding: '8px 32px 8px 12px', fontSize: 13, fontWeight: 500,
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 8, color: 'var(--color-foreground)', outline: 'none',
                appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer',
                transition: 'border-color 0.15s, box-shadow 0.15s',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-primary)'; e.currentTarget.style.boxShadow = '0 0 0 2px rgba(59,130,246,0.15)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.boxShadow = 'none' }}
            >
              <option value="cursor">Cursor</option>
              <option value="code">VS Code</option>
              <option value="windsurf">Windsurf</option>
              <option value="webstorm">WebStorm</option>
              <option value="idea">IntelliJ IDEA</option>
              <option value="notepad++">Notepad++</option>
              <option value="sublime_text">Sublime Text</option>
              <option value="">None (don't open editor)</option>
            </select>
            <ChevronDown size={14} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted-foreground)', pointerEvents: 'none' }} />
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Start Claude */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={labelStyle}>Start Claude CLI</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Open a Claude session in project directory on launch
            </div>
          </div>
          <button
            onClick={() => saveProjectSettings({ ...projectSettings, startClaude: !projectSettings.startClaude })}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px', borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'transparent', cursor: 'pointer',
              fontSize: 12, fontWeight: 500,
              color: projectSettings.startClaude ? 'var(--success)' : 'var(--color-muted-foreground)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Terminal size={14} />
            {projectSettings.startClaude ? 'ON' : 'OFF'}
          </button>
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Work directory */}
        <div>
          <div style={labelStyle}>Work Directory</div>
          <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
            Base folder where new project folders are created (.work)
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <div style={{
              flex: 1, padding: '6px 10px', fontSize: 11, fontFamily: 'monospace',
              background: 'var(--color-input)', border: '1px solid var(--color-border)',
              borderRadius: 6, color: 'var(--color-muted-foreground)', overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: '20px',
            }}>
              {projectSettings.workDirectory || 'Loading...'}
            </div>
            <button onClick={async () => {
              const folder = await window.electronAPI.pickFolder()
              if (folder) saveProjectSettings({ ...projectSettings, workDirectory: folder })
            }} style={{
              padding: '6px 12px', fontSize: 11, fontWeight: 500, borderRadius: 6, border: 'none',
              background: 'var(--color-foreground)', color: 'var(--color-background)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0,
            }}>
              <FolderOpen size={12} /> Change
            </button>
          </div>
        </div>
      </div>

      {/* AI Integration */}
      <div ref={el => { sectionRefs.current['ai'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Sparkles size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>
            AI Integration
          </span>
          {keys.length > 0 && (
            <span style={{
              fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4,
              background: 'rgba(34,197,94,0.15)', color: '#22c55e', marginLeft: 'auto',
            }}>
              {keys.length} key{keys.length > 1 ? 's' : ''} active
            </span>
          )}
        </div>

        <div style={labelStyle}>Gemini API Keys</div>
        <div style={descStyle}>
          Add multiple keys for automatic failover. Keys and models are tried in sequence until one succeeds.
        </div>

        {/* Existing keys */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {keys.map((key, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                flex: 1, padding: '6px 10px', fontSize: 12, fontFamily: 'monospace',
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 6, color: 'var(--color-muted-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {showKeys ? key : key.slice(0, 8) + '•'.repeat(Math.max(0, key.length - 12)) + key.slice(-4)}
              </div>
              <span style={{ fontSize: 9, color: 'var(--color-muted-foreground)', flexShrink: 0, fontWeight: 600 }}>
                {i === 0 ? 'PRIMARY' : `BACKUP ${i}`}
              </span>
              <button onClick={() => removeKey(i)} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                display: 'flex', padding: 2, flexShrink: 0,
              }} onMouseEnter={e => (e.currentTarget.style.color = '#ef4444')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-muted-foreground)')}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        {/* Add new key */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Key size={14} style={{
              position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
              color: 'var(--color-muted-foreground)',
            }} />
            <input
              value={newKey}
              onChange={e => setNewKey(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addKey() }}
              type={showKeys ? 'text' : 'password'}
              placeholder="AIzaSy..."
              style={{
                width: '100%', padding: '8px 36px 8px 32px', fontSize: 13,
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 8, color: 'var(--color-foreground)', outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            <button
              onClick={() => setShowKeys(s => !s)}
              style={{
                position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--color-muted-foreground)', display: 'flex',
              }}
            >
              {showKeys ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>

          <button
            onClick={addKey}
            disabled={!newKey.trim()}
            style={{
              padding: '8px 14px', fontSize: 13, fontWeight: 500,
              background: saved ? '#22c55e' : 'var(--color-foreground)', color: 'var(--color-background)',
              border: 'none', borderRadius: 8, cursor: newKey.trim() ? 'pointer' : 'default',
              display: 'flex', alignItems: 'center', gap: 6,
              transition: 'background 200ms ease',
              flexShrink: 0, opacity: newKey.trim() ? 1 : 0.5,
            }}
          >
            {saved ? <><Check size={14} /> Added</> : <><Plus size={14} /> Add</>}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            onClick={() => window.electronAPI.openExternal('https://aistudio.google.com/apikey')}
            style={{
              fontSize: 12, color: 'var(--color-muted-foreground)', cursor: 'pointer', textDecoration: 'underline',
              display: 'flex', alignItems: 'center', gap: 4,
            }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--color-foreground)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--color-muted-foreground)'}
          >
            Get a free API key <ExternalLink size={11} />
          </span>
          <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>
            Tip: Create keys in separate Google Cloud projects for separate quotas
          </span>
        </div>

        {/* Model Fallback */}
        <div style={{ borderTop: '1px solid var(--color-border)', marginTop: 16, paddingTop: 16 }}>
          <div style={labelStyle}>Model Fallback</div>
          <div style={descStyle}>
            Primary model is tried first. If rate-limited, backup models are used. After all 3, remaining models are tried automatically.
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            {(['primary', 'backup1', 'backup2'] as const).map((field, idx) => (
              <div key={field} style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', marginBottom: 4, fontWeight: 600 }}>
                  {idx === 0 ? 'PRIMARY' : `BACKUP ${idx}`}
                </div>
                <select
                  value={modelConfig[field]}
                  onChange={e => saveModelConfig({ ...modelConfig, [field]: e.target.value })}
                  style={{
                    width: '100%', padding: '6px 8px', fontSize: 11,
                    background: 'var(--color-input)', border: '1px solid var(--color-border)',
                    borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
                  }}
                >
                  {GEMINI_MODELS.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.desc})</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* Voice */}
      <div ref={el => { sectionRefs.current['voice'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Mic size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>Voice</span>
        </div>

        {/* Voice Provider toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={labelStyle}>Voice Provider</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              {voiceSettings.voiceProvider === 'gemini' ? 'Uses Gemini for STT + TTS — talks back automatically (no Deepgram key needed)' : 'Uses Deepgram for live STT + TTS (enable TTS toggle below)'}
            </div>
          </div>
          <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--color-border)' }}>
            {(['deepgram', 'gemini'] as const).map(p => (
              <button key={p} onClick={() => saveVoiceSettings({ ...voiceSettings, voiceProvider: p })} style={{
                padding: '5px 12px', fontSize: 11, fontWeight: 500, border: 'none', cursor: 'pointer',
                background: (voiceSettings.voiceProvider || 'deepgram') === p ? 'var(--color-foreground)' : 'var(--color-input)',
                color: (voiceSettings.voiceProvider || 'deepgram') === p ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              }}>
                {p === 'deepgram' ? 'Deepgram' : 'Gemini'}
              </button>
            ))}
          </div>
        </div>

        {/* Mode toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={labelStyle}>Input Mode</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              {voiceSettings.mode === 'push-to-talk' ? 'Hold mic button to speak' : 'Click to toggle listening on/off'}
            </div>
          </div>
          <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--color-border)' }}>
            {(['push-to-talk', 'open-mic'] as VoiceMode[]).map(m => (
              <button key={m} onClick={() => saveVoiceSettings({ ...voiceSettings, mode: m })} style={{
                padding: '5px 12px', fontSize: 11, fontWeight: 500, border: 'none', cursor: 'pointer',
                background: voiceSettings.mode === m ? 'var(--color-foreground)' : 'var(--color-input)',
                color: voiceSettings.mode === m ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              }}>
                {m === 'push-to-talk' ? 'Push-to-talk' : 'Open mic'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Hotkey */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div>
              <div style={labelStyle}>Mic Hotkey</div>
              <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                Global shortcut — works even when app is not focused
              </div>
            </div>
            {voiceSettings.hotkey && (
              <span style={{ fontSize: 12, fontFamily: 'monospace', fontWeight: 600, color: 'var(--color-foreground)',
                padding: '4px 10px', borderRadius: 6, background: 'var(--color-input)', border: '1px solid var(--color-border)',
              }}>
                {voiceSettings.hotkey}
              </span>
            )}
          </div>

          {/* Record button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <button
              onClick={() => setRecordingHotkey(!recordingHotkey)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 14px', borderRadius: 6,
                border: recordingHotkey ? '2px solid #ef4444' : '1px solid var(--color-border)',
                background: recordingHotkey ? 'rgba(239,68,68,0.08)' : 'transparent', cursor: 'pointer',
                fontSize: 12, fontWeight: 500, color: recordingHotkey ? '#ef4444' : 'var(--color-foreground)',
              }}
            >
              {recordingHotkey ? 'Press any key...' : 'Record hotkey'}
            </button>

            {/* Fallback: modifier toggles + key dropdown for keys browser can't capture */}
            <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>or</span>
            {(['ctrl', 'shift', 'alt'] as const).map(mod => (
              <button key={mod} onClick={() => setHkMods(m => ({ ...m, [mod]: !m[mod] }))} style={{
                padding: '3px 8px', fontSize: 10, fontWeight: 600, borderRadius: 4, cursor: 'pointer',
                border: hkMods[mod] ? '1px solid var(--color-ring)' : '1px solid var(--color-border)',
                background: hkMods[mod] ? 'var(--color-foreground)' : 'transparent',
                color: hkMods[mod] ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              }}>
                {mod.charAt(0).toUpperCase() + mod.slice(1)}
              </button>
            ))}
            <select
              value=""
              onChange={e => { if (e.target.value) applyHotkeyFromPicker(e.target.value) }}
              style={{
                padding: '3px 6px', fontSize: 10, background: 'var(--color-input)',
                border: '1px solid var(--color-border)', borderRadius: 4,
                color: 'var(--color-foreground)', outline: 'none',
              }}
            >
              {fallbackKeys.map(k => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </div>

          {hotkeyError && (
            <div style={{ fontSize: 11, color: '#ef4444', marginTop: 6 }}>
              Failed to register. Key may be reserved by the OS or another app.
            </div>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Auto-send */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={labelStyle}>Auto-send</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Automatically send to AI after speech recognition
            </div>
          </div>
          <button
            onClick={() => saveVoiceSettings({ ...voiceSettings, autoSend: !voiceSettings.autoSend })}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px', borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'transparent', cursor: 'pointer',
              fontSize: 12, fontWeight: 500,
              color: voiceSettings.autoSend ? 'var(--success)' : 'var(--color-muted-foreground)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <Power size={14} />
            {voiceSettings.autoSend ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* PTT auto-send on release */}
        {voiceSettings.mode === 'push-to-talk' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div>
              <div style={labelStyle}>Send on release</div>
              <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                Auto-send when you stop pressing the mic key
              </div>
            </div>
            <button
              onClick={() => saveVoiceSettings({ ...voiceSettings, pttAutoSend: !voiceSettings.pttAutoSend })}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 14px', borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'transparent', cursor: 'pointer',
                fontSize: 12, fontWeight: 500,
                color: voiceSettings.pttAutoSend ? 'var(--success)' : 'var(--color-muted-foreground)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <Power size={14} />
              {voiceSettings.pttAutoSend ? 'ON' : 'OFF'}
            </button>
          </div>
        )}

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Audio devices */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={labelStyle}>Microphone</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
              Input device for voice recognition
            </div>
            <select
              value={voiceSettings.inputDeviceId || ''}
              onChange={e => saveVoiceSettings({ ...voiceSettings, inputDeviceId: e.target.value })}
              style={{
                width: '100%', padding: '6px 8px', fontSize: 12, background: 'var(--color-input)',
                border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
              }}
            >
              <option value="">System default</option>
              {audioDevices.filter(d => d.kind === 'audioinput').map(d => (
                <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${d.deviceId.slice(0, 8)}`}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={labelStyle}>Speaker</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
              Output device for audio feedback
            </div>
            <select
              value={voiceSettings.outputDeviceId || ''}
              onChange={e => saveVoiceSettings({ ...voiceSettings, outputDeviceId: e.target.value })}
              style={{
                width: '100%', padding: '6px 8px', fontSize: 12, background: 'var(--color-input)',
                border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
              }}
            >
              <option value="">System default</option>
              {audioDevices.filter(d => d.kind === 'audiooutput').map(d => (
                <option key={d.deviceId} value={d.deviceId}>{d.label || `Speaker ${d.deviceId.slice(0, 8)}`}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Deepgram API Key */}
        <div style={{ marginBottom: 14 }}>
          <div style={labelStyle}>Deepgram API Key</div>
          <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
            Free real-time speech-to-text — <span
              onClick={() => window.electronAPI.openExternal('https://console.deepgram.com/signup')}
              style={{ textDecoration: 'underline', cursor: 'pointer' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--color-foreground)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--color-muted-foreground)'}
            >get free key ($200 credit)</span>
          </div>
          <input
            value={voiceSettings.deepgramKey || ''}
            onChange={e => saveVoiceSettings({ ...voiceSettings, deepgramKey: e.target.value.trim() })}
            type="password"
            placeholder="Enter Deepgram API key..."
            style={{
              width: '100%', padding: '6px 10px', fontSize: 12, fontFamily: 'monospace',
              background: 'var(--color-input)', border: '1px solid var(--color-border)',
              borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
            }}
          />
          {voiceSettings.deepgramKey && (
            <span style={{ fontSize: 10, color: '#22c55e', fontWeight: 600, marginTop: 4, display: 'block' }}>
              Key configured
            </span>
          )}
        </div>

        {/* Text-to-Speech */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={labelStyle}>AI Voice Response (TTS)</div>
              <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                AI speaks back its answers using Deepgram Aura-2
              </div>
            </div>
            <button
              onClick={() => saveVoiceSettings({ ...voiceSettings, ttsEnabled: !voiceSettings.ttsEnabled })}
              style={{
                width: 40, height: 22, borderRadius: 11, border: 'none', cursor: 'pointer', padding: 0,
                background: voiceSettings.ttsEnabled ? '#22c55e' : 'var(--color-border)',
                position: 'relative', transition: 'background 200ms',
              }}
            >
              <div style={{
                width: 18, height: 18, borderRadius: '50%', background: '#fff',
                position: 'absolute', top: 2, transition: 'left 200ms',
                left: voiceSettings.ttsEnabled ? 20 : 2,
              }} />
            </button>
          </div>
          {voiceSettings.ttsEnabled && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', marginBottom: 4 }}>Voice Model</div>
              <select
                value={voiceSettings.ttsModel || 'aura-2-arcas-en'}
                onChange={e => saveVoiceSettings({ ...voiceSettings, ttsModel: e.target.value })}
                style={{
                  width: '100%', padding: '6px 10px', fontSize: 12,
                  background: 'var(--color-input)', border: '1px solid var(--color-border)',
                  borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
                }}
              >
                <option value="aura-2-arcas-en">Arcas (Male, Deep)</option>
                <option value="aura-2-thalia-en">Thalia (Female, Warm)</option>
                <option value="aura-2-andromeda-en">Andromeda (Female, Clear)</option>
                <option value="aura-2-orpheus-en">Orpheus (Male, Smooth)</option>
                <option value="aura-2-luna-en">Luna (Female, Gentle)</option>
                <option value="aura-2-athena-en">Athena (Female, Professional)</option>
                <option value="aura-2-helios-en">Helios (Male, Energetic)</option>
                <option value="aura-2-zeus-en">Zeus (Male, Authoritative)</option>
              </select>
            </div>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: 14 }} />

        {/* Commands */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <div style={labelStyle}>Voice Commands</div>
          <button onClick={loadDefaultCommands} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 4,
            border: '1px solid var(--color-border)', background: 'transparent', cursor: 'pointer',
            fontSize: 10, fontWeight: 500, color: 'var(--color-muted-foreground)',
          }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
             onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            <RotateCcw size={10} /> Load defaults
          </button>
        </div>
        <div style={descStyle}>
          Trigger phrases with variables: {'{feature}'}, {'{project}'}, {'{status}'}, {'{text}'}. Fuzzy matching — no exact sentence needed.
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {voiceSettings.commands.map(cmd => (
            <div key={cmd.id} style={{
              padding: '8px 10px', borderRadius: 6, background: 'var(--color-input)',
              border: '1px solid var(--color-border)',
            }}>
              {editingCmd === cmd.id ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input value={cmd.phrase} onChange={e => updateVoiceCommand(cmd.id, { phrase: e.target.value })} style={{
                    width: '100%', padding: '4px 8px', fontSize: 12, background: 'var(--color-card)',
                    border: '1px solid var(--color-border)', borderRadius: 4, color: 'var(--color-foreground)', outline: 'none',
                  }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <select value={cmd.action} onChange={e => updateVoiceCommand(cmd.id, { action: e.target.value })} style={{
                      padding: '4px 8px', fontSize: 11, background: 'var(--color-card)',
                      border: '1px solid var(--color-border)', borderRadius: 4, color: 'var(--color-foreground)', outline: 'none',
                    }}>
                      {voiceActions.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </select>
                    <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)' }}>
                      Vars: {voiceActions.find(a => a.value === cmd.action)?.vars}
                    </span>
                    <div style={{ flex: 1 }} />
                    <button onClick={() => setEditingCmd(null)} style={{
                      padding: '3px 10px', fontSize: 10, borderRadius: 4, border: 'none',
                      background: 'var(--color-foreground)', color: 'var(--color-background)', cursor: 'pointer',
                    }}>Done</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--color-foreground)', flex: 1, fontFamily: 'monospace' }}>
                    "{cmd.phrase}"
                  </span>
                  <span style={{
                    fontSize: 9, padding: '2px 6px', borderRadius: 4,
                    background: 'rgba(139,92,246,0.12)', color: '#8b5cf6', fontWeight: 600, flexShrink: 0,
                  }}>
                    {voiceActions.find(a => a.value === cmd.action)?.label || cmd.action}
                  </span>
                  <button onClick={() => setEditingCmd(cmd.id)} style={{
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                    display: 'flex', padding: 2, fontSize: 10,
                  }}>edit</button>
                  <button onClick={() => removeVoiceCommand(cmd.id)} style={{
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                    display: 'flex', padding: 2, flexShrink: 0,
                  }} onMouseEnter={e => (e.currentTarget.style.color = '#ef4444')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-muted-foreground)')}>
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add command */}
        <div style={{ display: 'flex', gap: 6 }}>
          <input value={newPhrase} onChange={e => setNewPhrase(e.target.value)}
            placeholder='e.g. "add feature {feature} to {project}"'
            onKeyDown={e => { if (e.key === 'Enter') addVoiceCommand() }}
            style={{
              flex: 1, padding: '6px 10px', fontSize: 12,
              background: 'var(--color-input)', border: '1px solid var(--color-border)',
              borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
            }} />
          <select value={newAction} onChange={e => setNewAction(e.target.value)} style={{
            padding: '6px 8px', fontSize: 11, background: 'var(--color-input)',
            border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
          }}>
            {voiceActions.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
          <button onClick={addVoiceCommand} disabled={!newPhrase.trim()} style={{
            padding: '6px 12px', fontSize: 11, fontWeight: 500, borderRadius: 6, border: 'none',
            background: 'var(--color-foreground)', color: 'var(--color-background)', cursor: newPhrase.trim() ? 'pointer' : 'default',
            display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, opacity: newPhrase.trim() ? 1 : 0.5,
          }}>
            <Plus size={12} /> Add
          </button>
        </div>

        {voiceSettings.commands.length === 0 && (
          <div style={{ marginTop: 8, fontSize: 11, color: 'var(--color-muted-foreground)', lineHeight: 1.5 }}>
            No commands yet. Click "Load defaults" to add pre-built commands, or add your own. If no command matches, speech is sent to AI.
          </div>
        )}

      </div>

      {/* MCP Servers */}
      <div ref={el => { sectionRefs.current['mcp'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Server size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>MCP Servers</span>
        </div>
        <div style={descStyle}>
          Model Context Protocol servers provide tools and resources to AI assistants.
        </div>

        {/* Existing servers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {mcpServers.map(s => (
            <div key={s.id} style={{
              padding: '8px 10px', borderRadius: 6, background: 'var(--color-input)',
              border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <button onClick={() => {
                const updated = mcpServers.map(srv => srv.id === s.id ? { ...srv, enabled: !srv.enabled } : srv)
                setMcpServers(updated)
                window.electronAPI.setMcpServers(updated)
              }} style={{
                width: 32, height: 18, borderRadius: 9, border: 'none', cursor: 'pointer', padding: 0,
                background: s.enabled ? '#22c55e' : 'var(--color-border)', position: 'relative', transition: 'background 200ms', flexShrink: 0,
              }}>
                <div style={{
                  width: 14, height: 14, borderRadius: '50%', background: '#fff',
                  position: 'absolute', top: 2, transition: 'left 200ms',
                  left: s.enabled ? 16 : 2,
                }} />
              </button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-foreground)' }}>{s.name}</div>
                <div style={{ fontSize: 10, color: 'var(--color-muted-foreground)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.command} {s.args.join(' ')}
                </div>
              </div>
              <button onClick={() => {
                const updated = mcpServers.filter(srv => srv.id !== s.id)
                setMcpServers(updated)
                window.electronAPI.setMcpServers(updated)
              }} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)',
                display: 'flex', padding: 2, flexShrink: 0,
              }} onMouseEnter={e => e.currentTarget.style.color = '#ef4444'} onMouseLeave={e => e.currentTarget.style.color = 'var(--color-muted-foreground)'}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>

        {/* Add server */}
        <div style={{ display: 'flex', gap: 6 }}>
          <input value={newMcpName} onChange={e => setNewMcpName(e.target.value)} placeholder="Name" style={{
            width: 120, padding: '6px 10px', fontSize: 12, background: 'var(--color-input)',
            border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
          }} />
          <input value={newMcpCommand} onChange={e => setNewMcpCommand(e.target.value)} placeholder="Command (e.g. npx)" style={{
            flex: 1, padding: '6px 10px', fontSize: 12, background: 'var(--color-input)',
            border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
          }} />
          <input value={newMcpArgs} onChange={e => setNewMcpArgs(e.target.value)} placeholder="Args (space-separated)" style={{
            flex: 1, padding: '6px 10px', fontSize: 12, background: 'var(--color-input)',
            border: '1px solid var(--color-border)', borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
          }} />
          <button onClick={() => {
            if (!newMcpName.trim() || !newMcpCommand.trim()) return
            const server: MCPServer = { id: nanoid(), name: newMcpName.trim(), command: newMcpCommand.trim(), args: newMcpArgs.trim().split(/\s+/).filter(Boolean), enabled: true }
            const updated = [...mcpServers, server]
            setMcpServers(updated)
            window.electronAPI.setMcpServers(updated)
            setNewMcpName(''); setNewMcpCommand(''); setNewMcpArgs('')
          }} disabled={!newMcpName.trim() || !newMcpCommand.trim()} style={{
            padding: '6px 12px', fontSize: 11, fontWeight: 500, borderRadius: 6, border: 'none',
            background: 'var(--color-foreground)', color: 'var(--color-background)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0,
            opacity: (newMcpName.trim() && newMcpCommand.trim()) ? 1 : 0.5,
          }}>
            <Plus size={12} /> Add
          </button>
        </div>
      </div>

      {/* External AI Config */}
      <div ref={el => { sectionRefs.current['external'] = el }} style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <FileText size={18} style={{ color: 'var(--color-foreground)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-foreground)' }}>External AI Config</span>
        </div>
        <div style={descStyle}>
          Edit system prompts, memory files, or CLAUDE.md for external AI tools. Changes take effect on next AI session.
        </div>

        {/* Quick paths */}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
          {[
            ...(homeDir ? [
              { label: 'Claude CLAUDE.md', path: homeDir + '\\.claude\\CLAUDE.md' },
            ] : []),
          ].map(q => (
            <button key={q.path} onClick={async () => {
              setSystemPromptPath(q.path)
              const r = await window.electronAPI.readFile(q.path)
              if (r.success) { setSystemPromptContent(r.content || ''); setSystemPromptLoaded(true); setSystemPromptSaved(false) }
            }} style={{
              padding: '4px 10px', fontSize: 10, borderRadius: 4, border: '1px solid var(--color-border)',
              background: systemPromptPath === q.path ? 'var(--color-foreground)' : 'transparent',
              color: systemPromptPath === q.path ? 'var(--color-background)' : 'var(--color-muted-foreground)',
              cursor: 'pointer',
            }}>
              {q.label}
            </button>
          ))}
        </div>

        {/* Custom path */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <input value={systemPromptPath} onChange={e => { setSystemPromptPath(e.target.value); setSystemPromptLoaded(false) }}
            placeholder="Path to file..." style={{
            flex: 1, padding: '6px 10px', fontSize: 12, fontFamily: 'monospace',
            background: 'var(--color-input)', border: '1px solid var(--color-border)',
            borderRadius: 6, color: 'var(--color-foreground)', outline: 'none',
          }} />
          <button onClick={async () => {
            if (!systemPromptPath) return
            const r = await window.electronAPI.readFile(systemPromptPath)
            if (r.success) { setSystemPromptContent(r.content || ''); setSystemPromptLoaded(true); setSystemPromptSaved(false) }
            else { setSystemPromptContent(`Error: ${r.error}`); setSystemPromptLoaded(false) }
          }} style={{
            padding: '6px 12px', fontSize: 11, fontWeight: 500, borderRadius: 6, border: 'none',
            background: 'var(--color-foreground)', color: 'var(--color-background)', cursor: 'pointer', flexShrink: 0,
          }}>Load</button>
        </div>

        {/* Editor */}
        {systemPromptLoaded && (
          <>
            <textarea value={systemPromptContent} onChange={e => { setSystemPromptContent(e.target.value); setSystemPromptSaved(false) }}
              style={{
                width: '100%', height: 200, padding: '10px 12px', fontSize: 12, fontFamily: 'monospace',
                background: 'var(--color-input)', border: '1px solid var(--color-border)',
                borderRadius: 6, color: 'var(--color-foreground)', outline: 'none', resize: 'vertical', lineHeight: 1.5,
              }} />
            <button onClick={async () => {
              const r = await window.electronAPI.writeFile(systemPromptPath, systemPromptContent)
              if (r.success) { setSystemPromptSaved(true); setTimeout(() => setSystemPromptSaved(false), 2000) }
            }} style={{
              marginTop: 6, padding: '6px 14px', fontSize: 12, fontWeight: 500, borderRadius: 6, border: 'none',
              background: systemPromptSaved ? '#22c55e' : 'var(--color-foreground)',
              color: systemPromptSaved ? '#fff' : 'var(--color-background)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              {systemPromptSaved ? <><Check size={13} /> Saved</> : <><Save size={13} /> Save</>}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
