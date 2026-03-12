import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  onMaximizedChange: (callback: (maximized: boolean) => void) => {
    ipcRenderer.on('window-maximized-changed', (_e, maximized) => callback(maximized))
  },
  getVersion: () => ipcRenderer.invoke('get-version'),
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (data: unknown) => ipcRenderer.invoke('save-data', data),
  pickImages: (projectId: string) => ipcRenderer.invoke('pick-images', projectId),
  deleteImage: (path: string) => ipcRenderer.invoke('delete-image', path),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  getImagePath: (relativePath: string) => ipcRenderer.invoke('get-image-path', relativePath),
  fetchOgMetadata: (url: string) => ipcRenderer.invoke('fetch-og-metadata', url),
  getAutoStart: () => ipcRenderer.invoke('get-auto-start'),
  setAutoStart: (enabled: boolean) => ipcRenderer.invoke('set-auto-start', enabled),
  selfUpdate: () => ipcRenderer.invoke('self-update'),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  createFolder: (folderPath: string) => ipcRenderer.invoke('create-folder', folderPath),
  startProject: (localPath: string, step: 'ide' | 'claude') => ipcRenderer.invoke('start-project', localPath, step),
  getStartSteps: () => ipcRenderer.invoke('get-start-steps'),
  getGeminiKeys: () => ipcRenderer.invoke('get-gemini-keys'),
  setGeminiKeys: (keys: string[]) => ipcRenderer.invoke('set-gemini-keys', keys),
  geminiQuery: (prompt: string, projectContext: string, history: { role: string; text: string }[]) => ipcRenderer.invoke('gemini-query', prompt, projectContext, history),
  geminiGenerateDescription: (featureName: string, projectContext: string) => ipcRenderer.invoke('gemini-generate-description', featureName, projectContext),
  geminiTranscribeAudio: (audioBase64: string, mimeType: string) => ipcRenderer.invoke('gemini-transcribe-audio', audioBase64, mimeType),
  getVoiceSettings: () => ipcRenderer.invoke('get-voice-settings'),
  setVoiceSettings: (settings: unknown) => ipcRenderer.invoke('set-voice-settings', settings),
  registerVoiceHotkey: (accelerator: string) => ipcRenderer.invoke('register-voice-hotkey', accelerator),
  unregisterVoiceHotkey: () => ipcRenderer.invoke('unregister-voice-hotkey'),
  onVoiceHotkey: (callback: () => void) => {
    ipcRenderer.on('voice-hotkey-pressed', () => callback())
  },
  onVoiceHotkeyDown: (callback: () => void) => {
    ipcRenderer.on('voice-hotkey-down', () => callback())
  },
  onVoiceHotkeyUp: (callback: () => void) => {
    ipcRenderer.on('voice-hotkey-up', () => callback())
  },
  showNotification: (title: string, body: string) => ipcRenderer.invoke('show-notification', title, body),
  voiceOverlayShow: () => ipcRenderer.invoke('voice-overlay-show'),
  voiceOverlayUpdate: (text: string) => ipcRenderer.invoke('voice-overlay-update', text),
  voiceOverlayHide: () => ipcRenderer.invoke('voice-overlay-hide'),
  listChats: () => ipcRenderer.invoke('list-chats'),
  loadChat: (id: string) => ipcRenderer.invoke('load-chat', id),
  saveChat: (chat: unknown) => ipcRenderer.invoke('save-chat', chat),
  deleteChat: (id: string) => ipcRenderer.invoke('delete-chat', id),
  // OS Control
  osCloseApp: (appName: string) => ipcRenderer.invoke('os-close-app', appName),
  osFocusApp: (appName: string) => ipcRenderer.invoke('os-focus-app', appName),
  osMinimizeApp: (appName: string) => ipcRenderer.invoke('os-minimize-app', appName),
  osListApps: () => ipcRenderer.invoke('os-list-apps'),
  // Git
  gitPush: (localPath: string, commitMessage?: string) => ipcRenderer.invoke('git-push', localPath, commitMessage),
  gitStatus: (localPath: string) => ipcRenderer.invoke('git-status', localPath),
  // Web Search
  webSearch: (query: string) => ipcRenderer.invoke('web-search', query),
  // Ghost Claude CLI (streams chunks via claude-stream-chunk event)
  claudeQuery: (prompt: string, model?: string, cwd?: string) => ipcRenderer.invoke('claude-query', prompt, model, cwd),
  onClaudeStreamChunk: (callback: (chunk: string) => void) => {
    const handler = (_e: unknown, chunk: string) => callback(chunk)
    ipcRenderer.on('claude-stream-chunk', handler)
    return () => { ipcRenderer.removeListener('claude-stream-chunk', handler) }
  },
  // TTS
  ttsSpeak: (text: string) => ipcRenderer.invoke('tts-speak', text),
  // Hooks
  getHooks: () => ipcRenderer.invoke('get-hooks'),
  saveHooks: (hooks: unknown) => ipcRenderer.invoke('save-hooks', hooks),
  // Activity log
  getActivityLog: (limit?: number) => ipcRenderer.invoke('get-activity-log', limit),
  addActivityLog: (entry: unknown) => ipcRenderer.invoke('add-activity-log', entry),
  // Launch apps
  osLaunchApp: (appPath: string) => ipcRenderer.invoke('os-launch-app', appPath),
  // File read/write (system prompt editing)
  readFile: (filePath: string) => ipcRenderer.invoke('read-file', filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke('write-file', filePath, content),
  // File explorer
  listDirectory: (dirPath: string) => ipcRenderer.invoke('list-directory', dirPath),
  openPath: (filePath: string) => ipcRenderer.invoke('open-path', filePath),
  showItemInFolder: (filePath: string) => ipcRenderer.invoke('show-item-in-folder', filePath),
  pickFile: () => ipcRenderer.invoke('pick-file'),
  pickFilesOrFolders: () => ipcRenderer.invoke('pick-files-or-folders'),
  pickImagesForChat: () => ipcRenderer.invoke('pick-images-for-chat'),
  getHomeDir: () => ipcRenderer.invoke('get-home-dir'),
  getQuickDirs: () => ipcRenderer.invoke('get-quick-dirs'),
  setQuickDirs: (dirs: string[]) => ipcRenderer.invoke('set-quick-dirs', dirs),
  readFileContent: (filePath: string, maxBytes?: number) => ipcRenderer.invoke('read-file-content', filePath, maxBytes),
  // MCP
  getMcpServers: () => ipcRenderer.invoke('get-mcp-servers'),
  setMcpServers: (servers: unknown) => ipcRenderer.invoke('set-mcp-servers', servers),
  // Project settings
  getProjectSettings: () => ipcRenderer.invoke('get-project-settings'),
  setProjectSettings: (settings: unknown) => ipcRenderer.invoke('set-project-settings', settings),
  getWorkDirectory: () => ipcRenderer.invoke('get-work-directory'),
  getGeminiModelConfig: () => ipcRenderer.invoke('get-gemini-model-config'),
  setGeminiModelConfig: (config: unknown) => ipcRenderer.invoke('set-gemini-model-config', config),
  geminiNativeAudio: (audioBase64: string, mimeType: string, systemPrompt: string, history: { role: string; text: string }[]) => ipcRenderer.invoke('gemini-native-audio', audioBase64, mimeType, systemPrompt, history),
  // Gemini Live API
  geminiLiveStart: (systemPrompt: string) => ipcRenderer.invoke('gemini-live-start', systemPrompt),
  geminiLiveSendAudio: (audioBase64: string) => ipcRenderer.invoke('gemini-live-send-audio', audioBase64),
  geminiLiveSendText: (text: string) => ipcRenderer.invoke('gemini-live-send-text', text),
  geminiLiveStop: () => ipcRenderer.invoke('gemini-live-stop'),
  onGeminiLiveAudio: (callback: (wavBase64: string) => void) => {
    const handler = (_e: unknown, data: string) => callback(data)
    ipcRenderer.on('gemini-live-audio', handler)
    return () => { ipcRenderer.removeListener('gemini-live-audio', handler) }
  },
  onGeminiLiveTranscript: (callback: (data: { type: string; text: string; finished: boolean }) => void) => {
    const handler = (_e: unknown, data: { type: string; text: string; finished: boolean }) => callback(data)
    ipcRenderer.on('gemini-live-transcript', handler)
    return () => { ipcRenderer.removeListener('gemini-live-transcript', handler) }
  },
  onGeminiLiveTurnComplete: (callback: () => void) => {
    ipcRenderer.on('gemini-live-turn-complete', () => callback())
  },
  onGeminiLiveInterrupted: (callback: () => void) => {
    ipcRenderer.on('gemini-live-interrupted', () => callback())
  },
  onGeminiLiveEnded: (callback: () => void) => {
    ipcRenderer.on('gemini-live-ended', () => callback())
  },
  onGeminiLiveError: (callback: (error: string) => void) => {
    ipcRenderer.on('gemini-live-error', (_e, err) => callback(err))
  },
})
