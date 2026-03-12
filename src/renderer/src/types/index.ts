export type KanbanStatus = 'backlog' | 'planned' | 'in-progress' | 'done'
export type FeatureStatus = 'planned' | 'in-progress' | 'done'
export type FeatureKind = 'feature' | 'bug'

export interface Todo {
  id: string
  text: string
  done: boolean
}

export interface SubFeature {
  id: string
  name: string
  done: boolean
}

export interface Feature {
  id: string
  name: string
  description: string
  status: FeatureStatus
  kind: FeatureKind
  subFeatures?: SubFeature[]
}

export interface Resource {
  id: string
  url: string
  title: string
  description: string
  image: string | null    // OG image URL
  favicon: string | null  // favicon URL
  type: string            // user-created type e.g. "Documentation", "Tutorial"
  addedAt: string
}

export interface Project {
  id: string
  name: string
  description: string
  images: string[]
  links: string[]
  categories: string[]
  gitRepoUrl: string | null
  localPath: string | null
  starred: boolean
  archived: boolean
  status: KanbanStatus
  todos: Todo[]
  features: Feature[]
  resources: Resource[]
  linkedResourceIds: string[]
  createdAt: string
  updatedAt: string
  order: number
}

export interface AppData {
  projects: Project[]
  categories: string[]
  resourceTypes: string[]
  globalResources: GlobalResource[]
  theme: 'light' | 'dark'
  version: number
}

export interface GlobalResource {
  id: string
  url: string
  title: string
  description: string
  image: string | null
  favicon: string | null
  type: string
  addedAt: string
}

export type ActiveView =
  | { type: 'home' }
  | { type: 'all' }
  | { type: 'starred' }
  | { type: 'archived' }
  | { type: 'kanban' }
  | { type: 'tasks' }
  | { type: 'resources' }
  | { type: 'settings' }
  | { type: 'logs' }
  | { type: 'files' }
  | { type: 'project'; projectId: string }

export interface Tab {
  id: string
  view: ActiveView
}

export interface OgMetadata {
  title: string
  description: string
  image: string | null
  favicon: string | null
}

export interface AIAction {
  action: 'setStatus' | 'star' | 'unstar' | 'archive' | 'unarchive' | 'setGitRepo' | 'addLink' | 'removeLink'
    | 'addFeature' | 'deleteFeature' | 'updateFeature' | 'addBug'
    | 'addTodo' | 'updateTodo' | 'deleteTodo'
    | 'linkResource' | 'unlinkResource'
    | 'startProject' | 'navigate' | 'createProject' | 'createProjectWithFolder'
    | 'closeApp' | 'focusApp' | 'minimizeApp' | 'launchApp'
    | 'gitPush' | 'webSearch' | 'claudeQuery'
    | 'addSubFeature' | 'updateSubFeature'
    | 'updateName' | 'updateDescription' | 'updateLocalPath' | 'addCategory' | 'removeCategory'
    | 'createHook' | 'createTimedHook'
  projectId: string
  value?: string
  extra?: Record<string, string>
}

export type AIBlock =
  | { type: 'text'; content: string }
  | { type: 'projects'; title: string; projectIds: string[] }
  | { type: 'features'; projectId: string; projectName: string; features: { name: string; status: string; description: string; kind?: string }[] }
  | { type: 'todos'; projectId: string; projectName: string; todos: { text: string; done: boolean }[] }
  | { type: 'summary'; title: string; items: { label: string; value: string; color?: string }[] }
  | { type: 'actions'; description: string; actions: AIAction[] }
  | { type: 'resources'; title: string; resources: { title: string; url: string; type: string; description: string; favicon?: string | null }[] }
  | { type: 'featureSuggestions'; projectId: string; projectName: string; suggestions: FeatureSuggestion[] }
  | { type: 'checklist'; title: string; items: ChecklistItem[] }

export interface ChecklistItem {
  id: string
  text: string
  status: 'pending' | 'working' | 'done' | 'error'
}

export interface FeatureSuggestion {
  name: string
  description: string
  kind: FeatureKind
  reasoning: string
}

// Hooks system
export type HookTrigger = 'ai-limit-reached' | 'ai-error' | 'project-created' | 'project-done' | 'feature-done' | 'ai-delegated' | 'custom'
export interface AppHook {
  id: string
  trigger: HookTrigger
  title: string
  message: string
  dismissible: boolean
  createdAt: string
  dismissed?: boolean
  meta?: Record<string, string>
}

// Activity logging
export type ActivityAction =
  | 'project-created' | 'project-archived' | 'project-unarchived' | 'project-started' | 'project-done'
  | 'project-status-changed' | 'project-deleted' | 'project-starred' | 'project-unstarred'
  | 'feature-created' | 'feature-status-changed' | 'feature-done' | 'feature-deleted'
  | 'todo-created' | 'todo-done' | 'todo-deleted'
  | 'hook-fired' | 'hook-dismissed'

export interface ActivityLogEntry {
  id: string
  action: ActivityAction
  projectId?: string
  projectName?: string
  entityId?: string
  entityName?: string
  details?: string
  timestamp: string
}

// AI routing
export type AITarget = 'gemini' | 'claude' | 'both'

// Project launch settings
export interface ProjectSettings {
  ide: string              // IDE command to use (e.g. 'code', 'antigravity', 'cursor')
  startClaude: boolean     // whether to start Claude CLI session
  workDirectory: string    // base directory for new project folders
}

// MCP settings
export interface MCPServer {
  id: string
  name: string
  command: string
  args: string[]
  enabled: boolean
}

// Voice types
export type VoiceMode = 'push-to-talk' | 'open-mic'

export interface VoiceCommand {
  id: string
  phrase: string
  action: string
  parameters: Record<string, string>
}

export type VoiceProvider = 'deepgram' | 'gemini'

export interface VoiceSettings {
  mode: VoiceMode
  commands: VoiceCommand[]
  hotkey: string            // e.g. 'Ctrl+Shift+V'
  autoSend: boolean         // auto-send after recognition (open-mic)
  pttAutoSend: boolean      // auto-send when PTT key released
  inputDeviceId: string     // selected mic device ID
  outputDeviceId: string    // selected speaker device ID
  deepgramKey: string       // Deepgram API key for live STT
  ttsEnabled: boolean       // enable AI voice responses via Deepgram TTS
  ttsModel: string          // Deepgram TTS model ID (e.g. 'aura-2-arcas-en')
  voiceProvider: VoiceProvider // 'deepgram' or 'gemini' — which provider for STT + TTS
}

export interface GeminiModelConfig {
  primary: string
  backup1: string
  backup2: string
  voiceModel: string
  useNativeAudio: boolean
}

export interface GeminiResponse {
  blocks: AIBlock[]
}

export type AISource = 'gemini' | 'claude'

export interface ChatMessage {
  role: 'user' | 'ai'
  source?: AISource         // which AI responded (gemini or claude)
  content: string
  blocks?: AIBlock[]
  mentions?: string[]       // project names mentioned
  mentionIds?: string[]     // project IDs mentioned
  voice?: boolean           // was this sent via voice input
  delegation?: {            // delegation metadata
    from: AISource
    to: AISource
    prompt: string
    status: 'pending' | 'working' | 'done' | 'error'
  }
}

export interface SavedChat {
  id: string
  title: string
  messages: ChatMessage[]
  projectIds: string[]      // all projects referenced in this chat
  voice?: boolean           // chat initiated via voice
  createdAt: string
  updatedAt: string
}

export interface FileEntry {
  name: string
  isDirectory: boolean
  path: string
  size: number
  modified: string
}

export interface ElectronAPI {
  windowMinimize: () => Promise<void>
  windowMaximize: () => Promise<void>
  windowClose: () => Promise<void>
  windowIsMaximized: () => Promise<boolean>
  onMaximizedChange: (callback: (maximized: boolean) => void) => void
  getVersion: () => Promise<string>
  loadData: () => Promise<AppData>
  saveData: (data: AppData) => Promise<{ success: boolean; error?: string }>
  pickImages: (projectId: string) => Promise<string[]>
  deleteImage: (path: string) => Promise<void>
  openExternal: (url: string) => Promise<void>
  getImagePath: (relativePath: string) => Promise<string>
  fetchOgMetadata: (url: string) => Promise<OgMetadata>
  getAutoStart: () => Promise<boolean>
  setAutoStart: (enabled: boolean) => Promise<boolean>
  selfUpdate: () => Promise<{ success: boolean; error?: string; noUpdate?: boolean }>
  pickFolder: () => Promise<string | null>
  createFolder: (folderPath: string) => Promise<{ success: boolean; path?: string; error?: string }>
  startProject: (localPath: string, step: 'ide' | 'claude') => Promise<{ success: boolean; error?: string; skipped?: boolean }>
  getStartSteps: () => Promise<{ id: 'ide' | 'claude'; label: string }[]>
  getGeminiKeys: () => Promise<string[]>
  setGeminiKeys: (keys: string[]) => Promise<void>
  geminiQuery: (prompt: string, projectContext: string, history: { role: string; text: string }[]) => Promise<GeminiResponse>
  geminiGenerateDescription: (featureName: string, projectContext: string) => Promise<string>
  geminiTranscribeAudio: (audioBase64: string, mimeType: string) => Promise<string>
  getVoiceSettings: () => Promise<VoiceSettings>
  setVoiceSettings: (settings: VoiceSettings) => Promise<void>
  registerVoiceHotkey: (accelerator: string) => Promise<boolean>
  unregisterVoiceHotkey: () => Promise<void>
  onVoiceHotkey: (callback: () => void) => void
  onVoiceHotkeyDown: (callback: () => void) => void
  onVoiceHotkeyUp: (callback: () => void) => void
  showNotification: (title: string, body: string) => Promise<void>
  voiceOverlayShow: () => Promise<void>
  voiceOverlayUpdate: (text: string) => Promise<void>
  voiceOverlayHide: () => Promise<void>
  listChats: () => Promise<SavedChat[]>
  loadChat: (id: string) => Promise<SavedChat | null>
  saveChat: (chat: SavedChat) => Promise<void>
  deleteChat: (id: string) => Promise<void>
  // OS Control
  osCloseApp: (appName: string) => Promise<{ success: boolean; error?: string }>
  osFocusApp: (appName: string) => Promise<{ success: boolean; error?: string }>
  osMinimizeApp: (appName: string) => Promise<{ success: boolean; error?: string }>
  osListApps: () => Promise<{ ProcessName: string; MainWindowTitle: string }[]>
  // Git
  gitPush: (localPath: string, commitMessage?: string) => Promise<{ success: boolean; error?: string; message?: string }>
  gitStatus: (localPath: string) => Promise<{ success: boolean; status?: string; error?: string }>
  // Web Search
  webSearch: (query: string) => Promise<{ success: boolean; results?: { title: string; snippet: string; url: string }[]; error?: string }>
  // Ghost Claude CLI
  claudeQuery: (prompt: string, model?: string, cwd?: string) => Promise<{ success: boolean; response?: string; error?: string; timedOut?: boolean }>
  onClaudeStreamChunk: (callback: (chunk: string) => void) => () => void
  // TTS
  ttsSpeak: (text: string) => Promise<{ success: boolean; audioBase64?: string; mimeType?: string; error?: string }>
  // Hooks
  getHooks: () => Promise<AppHook[]>
  saveHooks: (hooks: AppHook[]) => Promise<void>
  // Activity log
  getActivityLog: (limit?: number) => Promise<ActivityLogEntry[]>
  addActivityLog: (entry: ActivityLogEntry) => Promise<void>
  // Launch apps
  osLaunchApp: (appPath: string) => Promise<{ success: boolean; error?: string }>
  // System prompt editing for external AIs
  readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>
  writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
  // File explorer
  listDirectory: (dirPath: string) => Promise<{ success: boolean; items: FileEntry[]; error?: string }>
  openPath: (filePath: string) => Promise<string>
  showItemInFolder: (filePath: string) => Promise<{ success: boolean }>
  pickFile: () => Promise<{ paths: string[] }>
  pickFilesOrFolders: () => Promise<{ paths: string[] }>
  pickImagesForChat: () => Promise<{ paths: string[] }>
  getHomeDir: () => Promise<string>
  getQuickDirs: () => Promise<string[] | null>
  setQuickDirs: (dirs: string[]) => Promise<void>
  readFileContent: (filePath: string, maxBytes?: number) => Promise<{ success: boolean; content?: string; truncated?: boolean; totalSize?: number; error?: string }>
  // MCP
  getMcpServers: () => Promise<MCPServer[]>
  setMcpServers: (servers: MCPServer[]) => Promise<void>
  // Project settings
  getProjectSettings: () => Promise<ProjectSettings>
  setProjectSettings: (settings: ProjectSettings) => Promise<void>
  getWorkDirectory: () => Promise<string>
  getGeminiModelConfig: () => Promise<GeminiModelConfig>
  setGeminiModelConfig: (config: GeminiModelConfig) => Promise<void>
  geminiNativeAudio: (audioBase64: string, mimeType: string, systemPrompt: string, history: { role: string; text: string }[]) => Promise<{ success: boolean; audioBase64?: string; mimeType?: string; textResponse?: string; error?: string }>
  // Gemini Live API
  geminiLiveStart: (systemPrompt: string) => Promise<{ success: boolean; error?: string }>
  geminiLiveSendAudio: (audioBase64: string) => Promise<{ success: boolean; error?: string }>
  geminiLiveSendText: (text: string) => Promise<{ success: boolean; error?: string }>
  geminiLiveStop: () => Promise<{ success: boolean }>
  onGeminiLiveAudio: (callback: (wavBase64: string) => void) => () => void
  onGeminiLiveTranscript: (callback: (data: { type: string; text: string; finished: boolean }) => void) => () => void
  onGeminiLiveTurnComplete: (callback: () => void) => void
  onGeminiLiveInterrupted: (callback: () => void) => void
  onGeminiLiveEnded: (callback: () => void) => void
  onGeminiLiveError: (callback: (error: string) => void) => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
