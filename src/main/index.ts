import { app, BrowserWindow, ipcMain, dialog, shell, net, globalShortcut, Notification, screen } from 'electron'
import path from 'path'
import fs from 'fs'
import { execSync, spawn } from 'child_process'
import WebSocket from 'ws'

// ── Data paths: stored in the project directory under data/ ──
function isDevRoot(dir: string): boolean {
  return fs.existsSync(path.join(dir, 'electron.vite.config.ts'))
}

function isGystPkg(dir: string): boolean {
  const pkg = path.join(dir, 'package.json')
  if (!fs.existsSync(pkg)) return false
  try {
    return JSON.parse(fs.readFileSync(pkg, 'utf-8')).name === 'getyourshittogether'
  } catch { return false }
}

function findRoots(): { appRoot: string; devRoot: string | null } {
  const candidates = [
    path.resolve(__dirname, '..', '..'),
    path.resolve(process.execPath, '..', '..', '..'),
    process.cwd(),
  ]
  let appRoot = path.resolve(__dirname, '..', '..')
  let devRoot: string | null = null

  for (const dir of candidates) {
    if (!isGystPkg(dir)) continue
    if (isDevRoot(dir)) { devRoot = dir; if (!appRoot) appRoot = dir }
    else { appRoot = dir }
  }
  return { appRoot, devRoot }
}

const { appRoot: PROJECT_ROOT, devRoot: DEV_ROOT } = findRoots()
const DATA_DIR = path.join(PROJECT_ROOT, 'data')

// Debug: write a trace file so we can find where the app writes
try {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.writeFileSync(path.join(DATA_DIR, '_debug_root.txt'),
    `PROJECT_ROOT: ${PROJECT_ROOT}\nDATA_DIR: ${DATA_DIR}\n__dirname: ${__dirname}\nexecPath: ${process.execPath}\ncwd: ${process.cwd()}\ntime: ${new Date().toISOString()}\n`, 'utf-8')
} catch (e) { /* ignore */ }
const PROJECTS_DIR = path.join(DATA_DIR, 'projects')
const ARCHIVED_DIR = path.join(PROJECTS_DIR, 'archived')
const RESOURCES_DIR = path.join(DATA_DIR, 'resources')
const IMAGES_DIR = path.join(DATA_DIR, 'images')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')
const CHATS_DIR = path.join(DATA_DIR, 'chats')

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.mkdirSync(PROJECTS_DIR, { recursive: true })
  fs.mkdirSync(ARCHIVED_DIR, { recursive: true })
  fs.mkdirSync(RESOURCES_DIR, { recursive: true })
  fs.mkdirSync(IMAGES_DIR, { recursive: true })
  fs.mkdirSync(CHATS_DIR, { recursive: true })
}

function copyDirSync(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) copyDirSync(srcPath, destPath)
    else fs.copyFileSync(srcPath, destPath)
  }
}

function readJson(filePath: string, fallback: object): object {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')) } catch { return fallback }
}

function writeJson(filePath: string, data: object) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
}

// ── Modular file structure ──
// data/
//   settings.json          — theme, categories, resourceTypes, tabs, activeTabId, projectOrder
//   projects/
//     {name}_{id}.json     — one file per project (human-readable name in filename)
//   resources/
//     global.json          — global resources
//   images/
//     {projectId}/         — uploaded images

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'project'
}

function projectFileName(name: string, id: string): string {
  return `${slugify(name)}_${id}.json`
}

// Find a project file by id (filename ends with _{id}.json)
function findProjectFile(id: string): string | null {
  try {
    for (const entry of fs.readdirSync(PROJECTS_DIR)) {
      if (entry.endsWith(`_${id}.json`)) return entry
    }
  } catch { /* skip */ }
  // Fallback: old format {id}.json
  if (fs.existsSync(path.join(PROJECTS_DIR, `${id}.json`))) return `${id}.json`
  return null
}

function migrateToModular() {
  ensureDirs()

  // Migrate from old single data.json (in project dir or AppData)
  const oldFile = path.join(DATA_DIR, 'data.json')
  const oldAppDataFile = path.join(app.getPath('userData'), 'data', 'data.json')

  let oldData: Record<string, unknown> | null = null
  if (fs.existsSync(oldFile)) {
    try { oldData = JSON.parse(fs.readFileSync(oldFile, 'utf-8')) } catch { /* skip */ }
  } else if (fs.existsSync(oldAppDataFile) && !fs.existsSync(SETTINGS_FILE)) {
    try { oldData = JSON.parse(fs.readFileSync(oldAppDataFile, 'utf-8')) } catch { /* skip */ }
    // Also copy images from AppData
    const oldImages = path.join(app.getPath('userData'), 'data', 'images')
    if (fs.existsSync(oldImages)) copyDirSync(oldImages, IMAGES_DIR)
  }

  if (oldData && !fs.existsSync(SETTINGS_FILE)) {
    const projects = (oldData.projects || []) as Array<Record<string, unknown>>
    const projectOrder = projects.map((p) => p.id as string)

    // Write each project as its own file
    for (const project of projects) {
      const fname = projectFileName((project.name as string) || 'project', project.id as string)
      writeJson(path.join(PROJECTS_DIR, fname), project)
    }

    // Write global resources
    writeJson(path.join(RESOURCES_DIR, 'global.json'), oldData.globalResources || [])

    // Write settings
    writeJson(SETTINGS_FILE, {
      theme: oldData.theme || 'dark',
      categories: oldData.categories || [],
      resourceTypes: oldData.resourceTypes || ['Documentation', 'Tutorial', 'Reference', 'Tool', 'Article'],
      tabs: oldData.tabs || [{ id: 'tab-1', view: { type: 'dashboard' } }],
      activeTabId: oldData.activeTabId || 'tab-1',
      projectOrder,
      version: 1,
    })

    // Remove old data.json after migration
    try { fs.unlinkSync(oldFile) } catch { /* ignore */ }
  }
}

function loadData(): object {
  ensureDirs()

  const settings = readJson(SETTINGS_FILE, {
    theme: 'dark',
    categories: [],
    resourceTypes: ['Documentation', 'Tutorial', 'Reference', 'Tool', 'Article'],
    tabs: [{ id: 'tab-1', view: { type: 'dashboard' } }],
    activeTabId: 'tab-1',
    projectOrder: [],
    version: 1,
  }) as Record<string, unknown>

  // Load all projects
  const projects: object[] = []
  const projectOrder = (settings.projectOrder || []) as string[]
  const loadedIds = new Set<string>()

  // Load in order (check both active and archived dirs)
  for (const id of projectOrder) {
    const fname = findProjectFile(id)
    if (fname) {
      try {
        projects.push(JSON.parse(fs.readFileSync(path.join(PROJECTS_DIR, fname), 'utf-8')))
        loadedIds.add(id)
        continue
      } catch { /* skip corrupt */ }
    }
    // Check archived dir
    try {
      for (const entry of fs.readdirSync(ARCHIVED_DIR)) {
        if (entry.endsWith(`_${id}.json`)) {
          const proj = JSON.parse(fs.readFileSync(path.join(ARCHIVED_DIR, entry), 'utf-8'))
          if (proj.id) { projects.push(proj); loadedIds.add(proj.id) }
          break
        }
      }
    } catch { /* skip */ }
  }

  // Load any from active dir that aren't in the order
  for (const dir of [PROJECTS_DIR, ARCHIVED_DIR]) {
    try {
      for (const entry of fs.readdirSync(dir)) {
        if (!entry.endsWith('.json')) continue
        try {
          const proj = JSON.parse(fs.readFileSync(path.join(dir, entry), 'utf-8'))
          if (proj.id && !loadedIds.has(proj.id)) {
            projects.push(proj)
            loadedIds.add(proj.id)
          }
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }

  // Load global resources
  const globalResources = readJson(path.join(RESOURCES_DIR, 'global.json'), [])

  return {
    projects,
    globalResources,
    categories: settings.categories,
    resourceTypes: settings.resourceTypes,
    theme: settings.theme,
    tabs: settings.tabs,
    activeTabId: settings.activeTabId,
    projectOrder: settings.projectOrder,
    sidebarCollapsed: settings.sidebarCollapsed || false,
    version: settings.version,
  }
}

function saveData(data: object) {
  ensureDirs()
  // Debug: trace every save
  try {
    const d = data as Record<string, unknown>
    const projs = (d.projects || []) as Array<Record<string, unknown>>
    fs.writeFileSync(path.join(DATA_DIR, '_debug_save.txt'),
      `time: ${new Date().toISOString()}\nprojects: ${projs.length}\nnames: ${projs.map(p => p.name).join(', ')}\nPROJECTS_DIR: ${PROJECTS_DIR}\n`, 'utf-8')
  } catch { /* ignore */ }

  const d = data as Record<string, unknown>
  const projects = (d.projects || []) as Array<Record<string, unknown>>
  const projectOrder = projects.map((p) => p.id as string)

  // Build map of existing files in both active and archived dirs
  const existingActive = new Map<string, string>() // id -> filename
  const existingArchived = new Map<string, string>() // id -> filename
  for (const [dir, map] of [[PROJECTS_DIR, existingActive], [ARCHIVED_DIR, existingArchived]] as const) {
    try {
      for (const entry of fs.readdirSync(dir)) {
        if (!entry.endsWith('.json')) continue
        try {
          const proj = JSON.parse(fs.readFileSync(path.join(dir, entry), 'utf-8'))
          if (proj.id) map.set(proj.id, entry)
        } catch {
          const match = entry.match(/_([^_]+)\.json$/)
          const id = match ? match[1] : entry.replace('.json', '')
          map.set(id, entry)
        }
      }
    } catch { /* skip */ }
  }

  const currentIds = new Set(projectOrder)
  for (const project of projects) {
    const id = project.id as string
    const name = (project.name as string) || 'project'
    const isArchived = !!project.archived
    const newFname = projectFileName(name, id)
    const targetDir = isArchived ? ARCHIVED_DIR : PROJECTS_DIR
    const otherDir = isArchived ? PROJECTS_DIR : ARCHIVED_DIR

    // Remove from the wrong directory if it exists there
    const otherMap = isArchived ? existingActive : existingArchived
    const otherFname = otherMap.get(id)
    if (otherFname) {
      try { fs.unlinkSync(path.join(otherDir, otherFname)) } catch { /* ignore */ }
    }

    // Remove old file in target dir if name changed
    const sameMap = isArchived ? existingArchived : existingActive
    const oldFname = sameMap.get(id)
    if (oldFname && oldFname !== newFname) {
      try { fs.unlinkSync(path.join(targetDir, oldFname)) } catch { /* ignore */ }
    }

    writeJson(path.join(targetDir, newFname), project)
  }

  // Delete removed projects from both dirs
  for (const [dir, map] of [[PROJECTS_DIR, existingActive], [ARCHIVED_DIR, existingArchived]] as const) {
    for (const [oldId, oldFname] of map) {
      if (!currentIds.has(oldId)) {
        try { fs.unlinkSync(path.join(dir, oldFname)) } catch { /* ignore */ }
      }
    }
  }

  // Write global resources
  writeJson(path.join(RESOURCES_DIR, 'global.json'), d.globalResources || [])

  // Write settings — preserve fields not managed by the renderer (e.g. geminiApiKey)
  const existingSettings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
  writeJson(SETTINGS_FILE, {
    ...existingSettings,
    theme: d.theme || 'dark',
    categories: d.categories || [],
    resourceTypes: d.resourceTypes || [],
    tabs: d.tabs || [],
    activeTabId: d.activeTabId || '',
    projectOrder,
    sidebarCollapsed: d.sidebarCollapsed || false,
    version: d.version || 1,
  })
  console.log(`[SAVE] ${projects.length} projects (${projects.filter(p => p.archived).length} archived)`)
}

async function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = net.request(url)
    let body = ''
    request.on('response', (response) => {
      response.on('data', (chunk) => { body += chunk.toString() })
      response.on('end', () => resolve(body))
      response.on('error', reject)
    })
    request.on('error', reject)
    request.end()
  })
}

function extractMeta(html: string, url: string) {
  const getTag = (property: string): string | null => {
    const ogMatch = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`, 'i'))
    return ogMatch ? ogMatch[1] : null
  }

  const title = getTag('og:title')
    || (html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '').trim()
    || ''
  const description = getTag('og:description') || getTag('description') || ''
  const image = getTag('og:image') || null

  const faviconMatch = html.match(/<link[^>]+rel=["'](?:icon|shortcut icon)["'][^>]+href=["']([^"']+)["']/i)
    || html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:icon|shortcut icon)["']/i)

  let favicon: string | null = null
  if (faviconMatch) {
    favicon = faviconMatch[1]
    if (favicon.startsWith('//')) favicon = 'https:' + favicon
    else if (favicon.startsWith('/')) { const u = new URL(url); favicon = u.origin + favicon }
    else if (!favicon.startsWith('http')) { const u = new URL(url); favicon = u.origin + '/' + favicon }
  } else {
    try { const u = new URL(url); favicon = u.origin + '/favicon.ico' } catch { /* ignore */ }
  }

  let resolvedImage = image
  if (resolvedImage && !resolvedImage.startsWith('http')) {
    try {
      const u = new URL(url)
      if (resolvedImage.startsWith('//')) resolvedImage = 'https:' + resolvedImage
      else if (resolvedImage.startsWith('/')) resolvedImage = u.origin + resolvedImage
      else resolvedImage = u.origin + '/' + resolvedImage
    } catch { /* ignore */ }
  }

  return { title, description, image: resolvedImage, favicon }
}

// ── Shell helpers ──
const shellEnv = () => ({
  ...process.env,
  PATH: process.env.PATH || '',
  SYSTEMROOT: process.env.SYSTEMROOT || 'C:\\WINDOWS',
  ComSpec: process.env.ComSpec || 'C:\\WINDOWS\\system32\\cmd.exe',
})

function createWindow() {
  migrateToModular()

  const savedTheme = (loadData() as { theme?: string }).theme || 'dark'
  const isLight = savedTheme === 'light'

  // Resolve icon path (works in dev and packaged)
  const iconPath = path.join(PROJECT_ROOT, 'resources', 'icon.ico')

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    resizable: true,
    frame: false,
    transparent: false,
    backgroundColor: '#000000',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false, // needed for Web Speech API (connects to Google servers)
    }
  })

  // ── Permissions (mic access for voice) ──
  const { session } = require('electron')
  session.defaultSession.setPermissionRequestHandler((_wc: unknown, permission: string, callback: (granted: boolean) => void) => {
    const allowed = ['media', 'microphone', 'audioCapture']
    callback(allowed.includes(permission))
  })
  session.defaultSession.setPermissionCheckHandler((_wc: unknown, permission: string) => {
    const allowed = ['media', 'microphone', 'audioCapture']
    return allowed.includes(permission)
  })

  // Remove restrictive CSP so Web Speech API can connect to Google servers
  session.defaultSession.webRequest.onHeadersReceived((details: { responseHeaders?: Record<string, string[]> }, callback: (opts: { responseHeaders?: Record<string, string[]> }) => void) => {
    const headers = details.responseHeaders || {}
    delete headers['content-security-policy']
    delete headers['Content-Security-Policy']
    callback({ responseHeaders: headers })
  })

  // ── Window controls ──
  ipcMain.handle('window-minimize', () => win.minimize())
  ipcMain.handle('window-maximize', () => {
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.handle('window-close', () => win.close())
  ipcMain.handle('window-is-maximized', () => win.isMaximized())

  win.on('maximize', () => win.webContents.send('window-maximized-changed', true))
  win.on('unmaximize', () => win.webContents.send('window-maximized-changed', false))

  ipcMain.handle('load-data', () => loadData())
  ipcMain.handle('save-data', (_e, data) => {
    try {
      saveData(data)
      return { success: true }
    } catch (err) {
      console.error('[SAVE] Error:', err)
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle('pick-images', async (_e, projectId: string) => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'] }]
    })
    if (result.canceled) return []

    const projectImgDir = path.join(IMAGES_DIR, projectId)
    fs.mkdirSync(projectImgDir, { recursive: true })

    const relativePaths: string[] = []
    for (const filePath of result.filePaths) {
      const filename = `${Date.now()}-${path.basename(filePath)}`
      const dest = path.join(projectImgDir, filename)
      fs.copyFileSync(filePath, dest)
      relativePaths.push(`${projectId}/${filename}`)
    }
    return relativePaths
  })

  ipcMain.handle('delete-image', (_e, relativePath: string) => {
    const fullPath = path.join(IMAGES_DIR, relativePath)
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
  })

  ipcMain.handle('open-external', (_e, url: string) => {
    shell.openExternal(url)
  })

  ipcMain.handle('get-image-path', (_e, relativePath: string) => {
    return path.join(IMAGES_DIR, relativePath).replace(/\\/g, '/')
  })

  // App version
  ipcMain.handle('get-version', () => {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf-8'))
      return pkg.version || '0.0.0'
    } catch { return '0.0.0' }
  })

  // Auto-start
  ipcMain.handle('get-auto-start', () => {
    return app.getLoginItemSettings().openAtLogin
  })

  ipcMain.handle('set-auto-start', (_e, enabled: boolean) => {
    // Always use the packaged exe for autostart
    const root = DEV_ROOT || PROJECT_ROOT
    const exePath = path.join(root, 'release', 'win-unpacked', 'GetYourShitTogether.exe')
    const launchPath = fs.existsSync(exePath) ? exePath : process.execPath
    app.setLoginItemSettings({ openAtLogin: enabled, path: launchPath })
    return app.getLoginItemSettings().openAtLogin
  })

  // Self-update: build vite + copy into packaged app + relaunch exe
  ipcMain.handle('self-update', async () => {
    // Need dev root to build from source
    const buildRoot = DEV_ROOT || PROJECT_ROOT
    if (!buildRoot) return { success: false, error: 'Could not find project root' }

    // Check if there's actually source code to build
    if (!isDevRoot(buildRoot)) {
      return { success: false, noUpdate: true }
    }

    try {
      const env = shellEnv()
      const opts = { cwd: buildRoot, stdio: 'pipe' as const, timeout: 120000, env, shell: 'cmd.exe' as const }

      // 1. Build vite from dev source
      execSync('npx electron-vite build', opts)

      // 2. Copy built files into packaged app if it exists
      const unpackedAppDir = path.join(buildRoot, 'release', 'win-unpacked', 'resources', 'app')
      const unpackedOut = path.join(unpackedAppDir, 'out')
      const builtOut = path.join(buildRoot, 'out')
      if (fs.existsSync(path.join(buildRoot, 'release', 'win-unpacked'))) {
        if (fs.existsSync(unpackedOut)) fs.rmSync(unpackedOut, { recursive: true })
        copyDirSync(builtOut, unpackedOut)
        // Also copy package.json so version updates
        fs.copyFileSync(path.join(buildRoot, 'package.json'), path.join(unpackedAppDir, 'package.json'))
        // Copy resources (icon etc)
        const srcResources = path.join(buildRoot, 'resources')
        const destResources = path.join(unpackedAppDir, 'resources')
        if (fs.existsSync(srcResources)) {
          fs.mkdirSync(destResources, { recursive: true })
          copyDirSync(srcResources, destResources)
        }
      }

      // 3. Stamp icon onto exe with rcedit
      const exePath = path.join(buildRoot, 'release', 'win-unpacked', 'GetYourShitTogether.exe')
      const icoPath = path.join(buildRoot, 'resources', 'icon.ico')
      if (fs.existsSync(exePath) && fs.existsSync(icoPath)) {
        try {
          execSync(`npx rcedit "${exePath}" --set-icon "${icoPath}"`, opts)
        } catch { /* icon stamp failed, continue anyway */ }
      }

      // 4. Relaunch — prefer the packaged exe, fallback to VBS launcher
      //    Unregister ALL global shortcuts BEFORE spawning new process to avoid hotkey conflicts
      globalShortcut.unregisterAll()
      currentVoiceAccelerator = null

      if (fs.existsSync(exePath)) {
        spawn(exePath, [], { detached: true, stdio: 'ignore', env }).unref()
      } else {
        const vbsPath = path.join(buildRoot, 'start-gyst.vbs')
        spawn('wscript.exe', [vbsPath], { detached: true, stdio: 'ignore', env }).unref()
      }

      // Graceful quit
      setTimeout(() => app.quit(), 800)
      return { success: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return { success: false, error: msg }
    }
  })

  ipcMain.handle('pick-folder', async () => {
    const result = await dialog.showOpenDialog(win, { properties: ['openDirectory'] })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('create-folder', (_e, folderPath: string) => {
    try {
      fs.mkdirSync(folderPath, { recursive: true })
      return { success: true, path: folderPath }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('start-project', (_e, localPath: string, step: 'ide' | 'claude') => {
    try {
      if (!fs.existsSync(localPath)) {
        return { success: false, error: `Path not found: ${localPath}` }
      }
      const env = shellEnv()
      const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
      const ps = { ide: 'cursor', startClaude: true, ...(settings.projectSettings as object || {}) } as { ide: string; startClaude: boolean }

      if (step === 'ide' && ps.ide) {
        // Open IDE with "." so it opens the folder (like File > Open Folder)
        spawn(ps.ide, ['.'], {
          detached: true, stdio: 'ignore', env, shell: true, cwd: localPath,
        }).unref()
        console.log('[START] IDE launched:', ps.ide, localPath)
        return { success: true }
      }

      if (step === 'claude' && ps.startClaude) {
        spawn('cmd.exe', ['/c', 'start', '""', 'cmd.exe', '/k', 'claude'], {
          detached: true, stdio: 'ignore', env, cwd: localPath,
        }).unref()
        console.log('[START] Claude CLI launched in:', localPath)
        return { success: true }
      }

      // Step not enabled in settings
      return { success: true, skipped: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return { success: false, error: msg }
    }
  })

  ipcMain.handle('get-start-steps', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    const ps = { ide: 'cursor', startClaude: true, ...(settings.projectSettings as object || {}) } as { ide: string; startClaude: boolean }
    const steps: { id: 'ide' | 'claude'; label: string }[] = []
    if (ps.ide) steps.push({ id: 'ide', label: ps.ide })
    if (ps.startClaude) steps.push({ id: 'claude', label: 'Claude CLI' })
    return steps
  })

  // ── OS Control (via temp .ps1 files to avoid escaping hell) ──
  const os = require('os')
  function runPs1(script: string): string {
    const tmpFile = path.join(os.tmpdir(), `gyst_${Date.now()}.ps1`)
    fs.writeFileSync(tmpFile, script, 'utf-8')
    try {
      return execSync(`powershell -ExecutionPolicy Bypass -File "${tmpFile}"`, { encoding: 'utf-8', shell: 'cmd.exe', timeout: 10000 }).trim()
    } finally {
      try { fs.unlinkSync(tmpFile) } catch { /* ignore */ }
    }
  }

  ipcMain.handle('os-close-app', (_e, appName: string) => {
    try {
      // Try by process name first (with and without .exe)
      const name = appName.replace(/\.exe$/i, '')
      const script = `
$p = Get-Process -ErrorAction SilentlyContinue | Where-Object {
  $_.ProcessName -match '${name}' -or $_.MainWindowTitle -match '${name}'
}
if ($p) { $p | Stop-Process -Force; Write-Output 'ok' } else { Write-Output 'notfound' }
`
      const result = runPs1(script)
      return { success: result.includes('ok'), error: result.includes('notfound') ? `"${appName}" not found running` : undefined }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('os-focus-app', (_e, appName: string) => {
    try {
      const name = appName.replace(/\.exe$/i, '')
      const script = `
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class WinAPI {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
}
'@
$p = Get-Process -ErrorAction SilentlyContinue | Where-Object {
  ($_.MainWindowHandle -ne 0) -and ($_.ProcessName -match '${name}' -or $_.MainWindowTitle -match '${name}')
} | Select-Object -First 1
if ($p) {
  if ([WinAPI]::IsIconic($p.MainWindowHandle)) {
    [WinAPI]::ShowWindow($p.MainWindowHandle, 9)
  }
  [WinAPI]::SetForegroundWindow($p.MainWindowHandle)
  Write-Output 'ok'
} else { Write-Output 'notfound' }
`
      const result = runPs1(script)
      return { success: result.includes('ok'), error: result.includes('notfound') ? `"${appName}" not found` : undefined }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('os-minimize-app', (_e, appName: string) => {
    try {
      const name = appName.replace(/\.exe$/i, '')
      const script = `
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class WinAPI {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}
'@
$p = Get-Process -ErrorAction SilentlyContinue | Where-Object {
  ($_.MainWindowHandle -ne 0) -and ($_.ProcessName -match '${name}' -or $_.MainWindowTitle -match '${name}')
} | Select-Object -First 1
if ($p) {
  [WinAPI]::ShowWindow($p.MainWindowHandle, 6)
  Write-Output 'ok'
} else { Write-Output 'notfound' }
`
      const result = runPs1(script)
      return { success: result.includes('ok'), error: result.includes('notfound') ? `"${appName}" not found` : undefined }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('os-list-apps', () => {
    try {
      const script = `Get-Process | Where-Object {$_.MainWindowTitle -ne ''} | Select-Object ProcessName,MainWindowTitle | ConvertTo-Json`
      const result = runPs1(script)
      return JSON.parse(result || '[]')
    } catch { return [] }
  })

  // ── Git operations ──
  ipcMain.handle('git-push', (_e, localPath: string, commitMessage?: string) => {
    try {
      const env = shellEnv()
      const opts = { cwd: localPath, encoding: 'utf-8' as const, env, shell: 'cmd.exe' as const }
      execSync('git add -A', opts)
      const msg = commitMessage || `Update from GYST (${new Date().toISOString().slice(0, 10)})`
      execSync(`git commit -m "${msg.replace(/"/g, '\\"')}"`, opts)
      execSync('git push', opts)
      return { success: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      // "nothing to commit" is not an error
      if (msg.includes('nothing to commit')) return { success: true, message: 'Nothing to commit' }
      return { success: false, error: msg }
    }
  })

  ipcMain.handle('git-status', (_e, localPath: string) => {
    try {
      const env = shellEnv()
      const result = execSync('git status --short', { cwd: localPath, encoding: 'utf-8', env, shell: 'cmd.exe' })
      return { success: true, status: result.trim() }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── Web Search (DuckDuckGo) ──
  ipcMain.handle('web-search', async (_e, query: string) => {
    try {
      const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
      const response = await net.fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      })
      const html = await response.text()
      // Extract result snippets from DDG HTML
      const results: { title: string; snippet: string; url: string }[] = []
      const regex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>.*?<a[^>]*class="result__snippet"[^>]*>(.*?)<\/a>/gs
      let match
      while ((match = regex.exec(html)) !== null && results.length < 5) {
        results.push({
          url: match[1].replace(/.*uddg=([^&]*).*/, (_, u) => decodeURIComponent(u)),
          title: match[2].replace(/<[^>]*>/g, '').trim(),
          snippet: match[3].replace(/<[^>]*>/g, '').trim(),
        })
      }
      return { success: true, results }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── Ghost Claude CLI ──
  // Resolve claude binary path once — checks PATH, npm global, common locations
  let resolvedClaudePath: string | null = null
  const findClaude = (): string => {
    if (resolvedClaudePath) return resolvedClaudePath
    const { execSync } = require('child_process')
    // Try 'where' on Windows, 'which' on unix
    try {
      const found = execSync('where claude', { encoding: 'utf-8', timeout: 5000 }).trim().split('\n')[0].trim()
      if (found) { resolvedClaudePath = found; return found }
    } catch { /* not found via where */ }
    // Fallback: common npm global paths
    const os = require('os')
    const candidates = [
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude.cmd'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude'),
      path.join(os.homedir(), '.npm-global', 'bin', 'claude'),
      '/usr/local/bin/claude',
      path.join(os.homedir(), '.local', 'bin', 'claude'),
    ]
    for (const c of candidates) {
      try { if (require('fs').existsSync(c)) { resolvedClaudePath = c; return c } } catch { /* skip */ }
    }
    resolvedClaudePath = 'claude' // fallback to bare name
    return 'claude'
  }

  // Claude query — streaming version: sends chunks via events, resolves with final result
  ipcMain.handle('claude-query', (_e, prompt: string, model: string = 'haiku', cwd?: string) => {
    return new Promise((resolve) => {
      try {
        const claudeBin = findClaude()
        const env = {
          ...shellEnv(),
          // Extend PATH with npm global bin dirs
          PATH: [
            process.env.PATH || '',
            path.join(require('os').homedir(), 'AppData', 'Roaming', 'npm'),
            path.join(require('os').homedir(), '.npm-global', 'bin'),
          ].join(path.delimiter),
        }
        const args = ['-p', '--model', model, '--output-format', 'text', '--dangerously-skip-permissions']
        console.log('[CLAUDE] Spawning:', claudeBin, args.join(' '), `(${prompt.length} chars via stdin)`)
        const proc = spawn(claudeBin, args, {
          cwd: cwd || process.cwd(),
          env,
          shell: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        })
        proc.stdin.write(prompt)
        proc.stdin.end()
        let stdout = ''
        let stderr = ''
        proc.stdout.on('data', (d: Buffer) => {
          const chunk = d.toString()
          stdout += chunk
          // Stream each chunk to the renderer for live updates
          const win = BrowserWindow.getAllWindows()[0]
          if (win) win.webContents.send('claude-stream-chunk', chunk)
        })
        proc.stderr.on('data', (d: Buffer) => { stderr += d.toString() })
        const timer = setTimeout(() => {
          proc.kill()
          console.log('[CLAUDE] Timeout after 300s')
          const partial = stdout.trim()
          resolve({ success: partial.length > 0, response: partial || undefined, error: partial ? undefined : 'Claude timed out after 5 minutes', timedOut: true })
        }, 300000)
        proc.on('close', (code) => {
          clearTimeout(timer)
          console.log('[CLAUDE] Done, exit code:', code, 'response length:', stdout.length)
          if (code !== 0 && !stdout.trim() && stderr) {
            console.log('[CLAUDE] stderr:', stderr)
          }
          resolve({ success: code === 0 || stdout.trim().length > 0, response: stdout.trim() || undefined, error: code !== 0 ? (stderr.trim() || `Exit code ${code}`) : undefined })
        })
        proc.on('error', (err) => {
          clearTimeout(timer)
          console.log('[CLAUDE] Spawn error:', err.message)
          // Reset cached path so next call retries
          resolvedClaudePath = null
          resolve({ success: false, error: `Failed to launch Claude CLI: ${err.message}. Is 'claude' installed? Run: npm i -g @anthropic-ai/claude-code` })
        })
      } catch (err: unknown) {
        resolve({ success: false, error: err instanceof Error ? err.message : String(err) })
      }
    })
  })

  // ── Text-to-Speech (Deepgram Aura-2) ──
  ipcMain.handle('tts-speak', async (_e, text: string) => {
    try {
      const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
      const voiceSettings = (settings.voiceSettings || {}) as Record<string, unknown>
      const dgKey = voiceSettings.deepgramKey as string
      const ttsEnabled = voiceSettings.ttsEnabled as boolean
      const ttsModel = (voiceSettings.ttsModel as string) || 'aura-2-arcas-en'
      if (!ttsEnabled || !dgKey) return { success: false, error: 'TTS not enabled or no Deepgram key' }

      const response = await net.fetch(`https://api.deepgram.com/v1/speak?model=${ttsModel}`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${dgKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      })

      if (!response.ok) {
        return { success: false, error: `Deepgram TTS error: ${response.status} ${response.statusText}` }
      }

      const arrayBuffer = await response.arrayBuffer()
      const base64 = Buffer.from(arrayBuffer).toString('base64')
      return { success: true, audioBase64: base64, mimeType: 'audio/mpeg' }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── Gemini AI (multi-key with round-robin rotation + model fallback) ──
  const GEMINI_TEXT_MODELS = [
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
    { id: 'gemini-3-flash', name: 'Gemini 3 Flash' },
    { id: 'gemma-3-27b-it', name: 'Gemma 3 27B' },
    { id: 'gemma-3-12b-it', name: 'Gemma 3 12B' },
    { id: 'gemma-3-4b-it', name: 'Gemma 3 4B' },
    { id: 'gemma-3-2b-it', name: 'Gemma 3 2B' },
    { id: 'gemma-3-1b-it', name: 'Gemma 3 1B' },
  ]

  const DEFAULT_MODEL_CONFIG = {
    primary: 'gemini-3.1-flash-lite',
    backup1: 'gemini-2.5-flash',
    backup2: 'gemma-3-27b-it',
    voiceModel: 'Aoede',
    useNativeAudio: false,
  }

  let geminiKeyIndex = 0 // round-robin index across all requests
  ipcMain.handle('get-gemini-keys', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    // Migrate single key to array
    if (settings.geminiApiKey && !settings.geminiApiKeys) {
      settings.geminiApiKeys = [settings.geminiApiKey]
      delete settings.geminiApiKey
      writeJson(SETTINGS_FILE, settings)
    }
    return (settings.geminiApiKeys as string[]) || []
  })

  ipcMain.handle('set-gemini-keys', (_e, keys: string[]) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.geminiApiKeys = keys.filter(k => k.trim())
    delete settings.geminiApiKey // remove old single key
    writeJson(SETTINGS_FILE, settings)
  })

  // Single Gemini request with a specific key and model
  function geminiRequest(apiKey: string, body: string, model: string = 'gemini-2.5-flash'): Promise<{ success: boolean; data?: unknown; error?: string; retryable?: boolean }> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
    return new Promise((resolve) => {
      const request = net.request({ method: 'POST', url })
      request.setHeader('Content-Type', 'application/json')
      let responseBody = ''
      request.on('response', (response) => {
        response.on('data', (chunk) => { responseBody += chunk.toString() })
        response.on('end', () => {
          try {
            const json = JSON.parse(responseBody)
            if (json.error) {
              const status = json.error.code || 0
              const retryable = status === 429 || status === 503 || status === 500
              resolve({ success: false, error: json.error.message || JSON.stringify(json.error), retryable })
              return
            }
            const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || ''
            // Strip markdown fences, whitespace, BOM
            let text = rawText.replace(/^\uFEFF/, '').trim()
            text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
            // Try to parse JSON
            let parsed: { blocks?: unknown[] } | null = null
            try { parsed = JSON.parse(text) } catch {}
            // Fallback: extract JSON from text
            if (!parsed) {
              const jsonMatch = text.match(/\{[\s\S]*"blocks"\s*:\s*\[[\s\S]*\]\s*\}/)
              if (jsonMatch) try { parsed = JSON.parse(jsonMatch[0]) } catch {}
            }
            const validTypes = new Set(['text', 'projects', 'features', 'todos', 'summary', 'actions', 'resources', 'featureSuggestions', 'checklist'])
            if (parsed && parsed.blocks && Array.isArray(parsed.blocks)) {
              // Filter out blocks with unknown types
              parsed.blocks = parsed.blocks.filter((b: { type?: string }) => b.type && validTypes.has(b.type))
              // If all blocks were filtered out, add a fallback
              if (parsed.blocks.length === 0) {
                parsed.blocks = [{ type: 'text', content: rawText.length > 0 && !rawText.trim().startsWith('{') ? rawText : 'Done.' }]
              }
              // Ensure every actions-only response also has a text block
              const hasText = parsed.blocks.some((b: { type?: string }) => b.type === 'text')
              if (!hasText) {
                const actionsBlock = parsed.blocks.find((b: { type?: string; description?: string }) => b.type === 'actions') as { description?: string } | undefined
                if (actionsBlock?.description) {
                  parsed.blocks.unshift({ type: 'text', content: actionsBlock.description })
                }
              }
              // Validate text blocks have content (not raw JSON)
              for (const b of parsed.blocks as { type: string; content?: string }[]) {
                if (b.type === 'text' && b.content) {
                  const c = b.content.trim()
                  if (c.startsWith('{') && c.includes('"blocks"')) {
                    try {
                      const inner = JSON.parse(c)
                      if (inner.blocks) {
                        const innerText = inner.blocks.find((ib: { type: string; content?: string }) => ib.type === 'text')
                        b.content = innerText?.content || (inner.blocks.find((ib: { type: string; description?: string }) => ib.type === 'actions')?.description) || 'Done.'
                      }
                    } catch {}
                  }
                }
              }
              resolve({ success: true, data: parsed })
            } else {
              // text is not valid JSON — show as plain text (never show raw JSON to user)
              const display = rawText.trim().startsWith('{') ? 'I tried to process that but something went wrong. Could you rephrase?' : (rawText || 'No response from AI.')
              resolve({ success: true, data: { blocks: [{ type: 'text', content: display }] } })
            }
          } catch {
            resolve({ success: false, error: 'Failed to parse AI response.', retryable: false })
          }
        })
        response.on('error', () => resolve({ success: false, error: 'Request failed.', retryable: true }))
      })
      request.on('error', () => resolve({ success: false, error: 'Request failed.', retryable: true }))
      request.write(body)
      request.end()
    })
  }

  // Gemini request with model fallback chain — tries ALL keys per model, then next model
  async function geminiRequestWithFallback(
    keys: string[],
    body: string,
    modelConfig?: { primary: string; backup1: string; backup2: string }
  ): Promise<{ success: boolean; data?: unknown; error?: string }> {
    const cfg = modelConfig || DEFAULT_MODEL_CONFIG
    const chain = [cfg.primary, cfg.backup1, cfg.backup2]
    for (const m of GEMINI_TEXT_MODELS) {
      if (!chain.includes(m.id)) chain.push(m.id)
    }
    const modelChain = [...new Set(chain)]

    let lastError = ''
    for (const model of modelChain) {
      let modelFailed = false
      for (let i = 0; i < keys.length; i++) {
        const keyIdx = (geminiKeyIndex + i) % keys.length
        const result = await geminiRequest(keys[keyIdx], body, model)
        if (result.success) {
          geminiKeyIndex = (keyIdx + 1) % keys.length
          return result
        }
        lastError = result.error || 'Unknown error'
        // 404 = model not found → skip to next model immediately
        if (lastError.includes('not found') || lastError.includes('does not exist')) { modelFailed = true; break }
        // Non-retryable key error (401/403) → try next key
        if (!result.retryable) continue
        // Retryable (429/503) → try next key too
      }
      if (modelFailed) continue
      // All keys exhausted for this model → try next model
    }
    return { success: false, error: lastError }
  }

  ipcMain.handle('gemini-query', async (_e, prompt: string, projectContext: string, history: { role: string; text: string }[]) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    // Support both old single key and new array
    let keys = (settings.geminiApiKeys as string[]) || []
    if (keys.length === 0 && settings.geminiApiKey) keys = [settings.geminiApiKey as string]
    keys = keys.filter(k => k.trim())
    if (keys.length === 0) return { blocks: [{ type: 'text', content: 'No Gemini API key configured. Go to Settings to add one.' }] }

    const systemPrompt = `You are an expert project management AI assistant for GYST (GetYourShitTogether).

FULL DATA (JSON with "projects" array, "globalResources" array, and "appState" object):
${projectContext}

The "appState" field tells you what the user is currently looking at in the app. "currentView" is the active page (e.g. "home", "project", "files", "tasks", "resources", "settings", "all", "starred", "archived", "logs", "kanban"). If "currentView" is "project", "currentProjectId" and "currentProjectName" tell you which project is open. Use this to give contextual answers — when the user says "this project" or "what I have open", refer to the appState.

WORKING DIRECTORY: ${(settings.projectSettings as Record<string, unknown>)?.workDirectory || require('os').homedir()}
This is the user's central working directory where all project folders live. When creating a new project, ALWAYS use "createProjectWithFolder" instead of "createProject" — this creates both the GYST project entry AND a folder in the working directory, then links them so the user can immediately "Start" the project (opens IDE + Claude CLI in the folder).

NOTE: Each project has a "resources" array containing both project-specific resources AND linked global resources (marked with source:"linked-global"). The "globalResources" array at the top level contains ALL available global resources across the workspace.

RESPONSE FORMAT: You MUST respond with a valid JSON object containing a "blocks" array. Each block has a "type" field.

Available block types:
1. {"type":"text","content":"Your text here"} — for explanations, analysis, answers
2. {"type":"projects","title":"Section title","projectIds":["id1","id2"]} — to reference/list projects
3. {"type":"features","projectId":"id","projectName":"Name","features":[{"name":"feat","status":"planned|in-progress|done","description":"desc","kind":"feature|bug"}]} — to show features/bugs
4. {"type":"todos","projectId":"id","projectName":"Name","todos":[{"text":"task","done":false}]} — to show todos
5. {"type":"summary","title":"Overview","items":[{"label":"Metric","value":"Value","color":"#hex"}]} — for stats/summaries
6. {"type":"actions","description":"What these changes do","actions":[...]} — to MODIFY project data
7. {"type":"resources","title":"Section title","resources":[{"title":"Name","url":"https://...","type":"Documentation","description":"desc"}]} — to show/recommend resources (clickable, opens in browser)
8. {"type":"featureSuggestions","projectId":"id","projectName":"Name","suggestions":[{"name":"Feature name","description":"Short desc","kind":"feature|bug","reasoning":"Why this feature"}]} — to suggest new features/bugs for a project. Use when asked to suggest features.

Action types for the "actions" block:

PROJECT STATE:
- {"action":"setStatus","projectId":"id","value":"backlog|planned|in-progress|done"}
- {"action":"star","projectId":"id"} / {"action":"unstar","projectId":"id"}
- {"action":"archive","projectId":"id"} / {"action":"unarchive","projectId":"id"}
- {"action":"setGitRepo","projectId":"id","value":"https://github.com/..."}
- {"action":"addLink","projectId":"id","value":"https://..."} / {"action":"removeLink","projectId":"id","value":"https://..."}
- {"action":"createProject","projectId":"new","value":"Project Name","extra":{"description":"Project description"}} — creates project only (no folder)
- {"action":"createProjectWithFolder","projectId":"new","value":"Project Name","extra":{"description":"Project description","folderName":"my-project","categories":"cat1,cat2"}} — PREFERRED: creates project + folder in working directory + links them. folderName is optional (auto-derived from name). Always use this over createProject.

FEATURES & BUGS:
- {"action":"addFeature","projectId":"id","value":"Feature name","extra":{"description":"desc","status":"planned|in-progress|done"}}
- {"action":"addBug","projectId":"id","value":"Bug name","extra":{"description":"desc","status":"planned|in-progress|done"}}
- {"action":"updateFeature","projectId":"id","value":"featureId","extra":{"name":"new name","description":"new desc","status":"planned|in-progress|done","kind":"feature|bug"}} — update any field
- {"action":"deleteFeature","projectId":"id","value":"featureId"}

TODOS/TASKS:
- {"action":"addTodo","projectId":"id","value":"Task text"}
- {"action":"updateTodo","projectId":"id","value":"todoId","extra":{"text":"new text","done":"true|false"}} — mark done/undone or change text
- {"action":"deleteTodo","projectId":"id","value":"todoId"}

RESOURCES:
- {"action":"linkResource","projectId":"id","value":"globalResourceId"} — link existing global resource to project
- {"action":"unlinkResource","projectId":"id","value":"globalResourceId"} — unlink global resource from project

NAVIGATION & LAUNCH:
- {"action":"navigate","projectId":"id"} — open project detail view in app
- {"action":"startProject","projectId":"id"} — launch project in IDE (opens Antigravity + Claude CLI). Use when user says "work on", "open", "start", "launch" a project.

OS CONTROL (you can control the user's computer):
- {"action":"closeApp","projectId":"_","value":"discord.exe"} — force-close a running app. Use process name (e.g. "discord.exe", "chrome.exe", "spotify.exe") or window title
- {"action":"focusApp","projectId":"_","value":"Discord"} — bring an app to the foreground / unminimize it. Matches process name or window title
- {"action":"minimizeApp","projectId":"_","value":"Discord"} — minimize an app window

GIT OPERATIONS:
- {"action":"gitPush","projectId":"id","extra":{"message":"commit message"}} — git add, commit, and push for a project (uses project's localPath). Only works if project has a localPath and git repo set up.

ADVANCED (escalation to Claude CLI for complex tasks):
- {"action":"claudeQuery","projectId":"id","value":"prompt for claude","extra":{"model":"haiku|sonnet"}} — send a task to Claude CLI running in the project's directory. Use haiku for simple questions, sonnet for complex coding/analysis. Results appear in a notification.
- {"action":"webSearch","projectId":"_","value":"search query"} — search the web via DuckDuckGo. Results are shown to the user.
- {"action":"launchApp","projectId":"_","value":"C:\\\\path\\\\to\\\\app.exe"} — launch any application on the user's computer
- {"action":"addSubFeature","projectId":"id","value":"featureId","extra":{"name":"sub-feature name"}} — add a sub-feature to an existing feature
- {"action":"updateName","projectId":"id","value":"New Project Name"} — rename a project
- {"action":"updateDescription","projectId":"id","value":"New description text"} — update project description
- {"action":"updateLocalPath","projectId":"id","value":"C:\\path\\to\\folder"} — set/change project local path
- {"action":"addCategory","projectId":"id","value":"category name"} — add a category tag
- {"action":"removeCategory","projectId":"id","value":"category name"} — remove a category tag

HOOKS (create reminders/notifications):
- {"action":"createHook","projectId":"id","extra":{"title":"Hook title","message":"Hook body text","trigger":"custom"}} — create an instant hook notification
- {"action":"createTimedHook","projectId":"id","extra":{"title":"Reminder title","message":"Reminder body","trigger":"custom","delay":"5m"}} — create a timed hook that fires after a delay. Delay format: "30s", "5m", "1h", "2h30m". Use for reminders, follow-ups, scheduled check-ins.

MULTI-AGENT SYSTEM — READ CAREFULLY:
You are "Gemini", one of TWO AI assistants in this chat. The other is "Claude". You BOTH see the same conversation. Claude's messages appear as "[Claude said]: ..." in your history.

WHEN TO RESPOND vs STAY QUIET:
- "gemini do X" → YOU handle X. Respond fully.
- "claude do X" → Claude handles it. You must ONLY say: {"blocks":[{"type":"text","content":"Claude's handling that."}]}
- "gemini do X, claude do Y" → You handle ONLY X. Ignore Y completely.
- "claude do X, gemini do Y" → You handle ONLY Y. Ignore X completely.
- "do what claude said" / "finish what claude started" → Look at Claude's last message in history, then implement those suggestions using action blocks. DO respond.
- "do what gemini said" → This is for Claude. You say: {"blocks":[{"type":"text","content":"Claude's on it."}]}
- "both of you" / "both" / "y'all" → Both respond. Don't repeat what Claude said.
- No AI name mentioned → You are the default. Handle the full request.
- Claude can also edit projects (add features, change status, etc.) — if the user directs a task to Claude, trust it and don't duplicate.
- To delegate tasks to Claude, write [DELEGATE_TO_CLAUDE: describe what Claude should do] in a text block. This is the PREFERRED way to delegate — Claude receives full conversation context and can delegate back. Use this instead of claudeQuery when you want Claude to respond in the chat.
- claudeQuery action is a FALLBACK for running Claude CLI in a project directory (code analysis). Prefer [DELEGATE_TO_CLAUDE: ...] for conversation-style delegation.

RULES:
- ALWAYS respond with valid JSON: {"blocks":[...]}
- Use REAL project IDs from the data above. Use REAL feature IDs and todo IDs from the project data.
- For OS actions (closeApp, focusApp, minimizeApp), use projectId "_" since they're not project-specific
- Include actual feature/todo data from projects when relevant
- Combine multiple block types for rich responses
- When user asks to CHANGE something, use actions block — the user clicks "Apply" to confirm
- When user says they want to "work on" or "open" or "start" a project, use startProject action. Match project names fuzzily (e.g. "signature creator" matches "SignatureCreator")
- For "what's left to do" — show todos and in-progress features grouped by project
- When user asks about resources, use the resources block to show them (they become clickable links)
- Be concise in text blocks (2-3 sentences)
- You have FULL permission to modify all project data AND control the OS. Do not hesitate to create action blocks.
- When the user's intent is clearly an action, prefer actions block over just text
- For voice inputs, be ULTRA concise and action-oriented. Text blocks should be 1 short sentence max — the response gets spoken aloud via TTS, so brevity is critical. Skip explanations, just confirm/act. Interpret natural speech as commands
- "close discord" → closeApp, "bring up chrome" → focusApp, "minimize spotify" → minimizeApp
- "push changes" or "deploy" for a project → gitPush
- For research/search requests → webSearch action, then summarize results in text
- NEVER wrap in markdown code fences, output raw JSON only

PROMPT MODIFIERS (if present in the user message as [...] tags):
- [DEEP RESEARCH: ...] → You MUST use BOTH webSearch AND claudeQuery actions to gather comprehensive info before answering. Search multiple queries, ask Claude for analysis, then synthesize.
- [WEB SEARCH FIRST: ...] → You MUST include a webSearch action FIRST. Answer will be enriched with web results.
- [PROJECT CONTEXT: ...] → User is focused on one specific project. Only reference that project in your response. Do NOT discuss other projects unless explicitly asked.
- [ATTACHED FILES: ...] → User has attached files. Reference them by name. If the project has a localPath, you can use claudeQuery to read/analyze the files.
- [ATTACHED IMAGES: ...] → User has attached images. Acknowledge them.`

    const contents: { role: string; parts: { text: string }[] }[] = []
    contents.push({ role: 'user', parts: [{ text: systemPrompt }] })
    contents.push({ role: 'model', parts: [{ text: '{"blocks":[{"type":"text","content":"Ready to help with your projects."}]}' }] })
    for (const msg of (history || [])) {
      contents.push({ role: msg.role === 'user' ? 'user' : 'model', parts: [{ text: msg.text }] })
    }
    contents.push({ role: 'user', parts: [{ text: prompt }] })

    const body = JSON.stringify({
      contents,
      generationConfig: { temperature: 0.3, maxOutputTokens: 2000, responseMimeType: 'application/json' }
    })

    // Model fallback chain: primary → backup1 → backup2 → remaining models
    const modelConfig = (settings.geminiModelConfig as typeof DEFAULT_MODEL_CONFIG) || DEFAULT_MODEL_CONFIG
    const result = await geminiRequestWithFallback(keys, body, modelConfig)
    if (result.success) return result.data
    return { blocks: [{ type: 'text', content: `API error: ${result.error}` }] }
  })

  // ── Gemini: generate feature description ──
  ipcMain.handle('gemini-generate-description', async (_e, featureName: string, projectContext: string) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    let keys = (settings.geminiApiKeys as string[]) || []
    if (keys.length === 0 && settings.geminiApiKey) keys = [settings.geminiApiKey as string]
    keys = keys.filter(k => k.trim())
    if (keys.length === 0) return ''

    const prompt = `Given this project context:\n${projectContext}\n\nGenerate a concise 1-sentence description for a feature called "${featureName}". Return ONLY the description text, nothing else.`
    const body = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 100 }
    })

    const modelConfig = (settings.geminiModelConfig as typeof DEFAULT_MODEL_CONFIG) || DEFAULT_MODEL_CONFIG
    const result = await geminiRequestWithFallback(keys, body, modelConfig)
    if (result.success) {
      const data = result.data as { blocks?: { type: string; content: string }[] }
      if (data?.blocks?.[0]?.content) return data.blocks[0].content
    }
    return ''
  })

  // ── Gemini: transcribe audio ──
  ipcMain.handle('gemini-transcribe-audio', async (_e, audioBase64: string, mimeType: string) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    let keys = (settings.geminiApiKeys as string[]) || []
    if (keys.length === 0 && settings.geminiApiKey) keys = [settings.geminiApiKey as string]
    keys = keys.filter(k => k.trim())
    if (keys.length === 0) return ''

    const body = JSON.stringify({
      contents: [{ role: 'user', parts: [
        { inlineData: { mimeType, data: audioBase64 } },
        { text: 'Transcribe this audio exactly. Return ONLY the spoken text, nothing else. If no speech is detected, return an empty string.' }
      ] }],
      generationConfig: { temperature: 0, maxOutputTokens: 500 }
    })

    const modelConfig = (settings.geminiModelConfig as typeof DEFAULT_MODEL_CONFIG) || DEFAULT_MODEL_CONFIG
    const result = await geminiRequestWithFallback(keys, body, modelConfig)
    if (result.success) {
      const data = result.data as { blocks?: { type: string; content: string }[] }
      return data?.blocks?.[0]?.content?.trim() || ''
    }
    return ''
  })

  // ── Gemini: model config ──
  ipcMain.handle('get-gemini-model-config', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    return (settings.geminiModelConfig as typeof DEFAULT_MODEL_CONFIG) || DEFAULT_MODEL_CONFIG
  })

  ipcMain.handle('set-gemini-model-config', (_e, config: typeof DEFAULT_MODEL_CONFIG) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.geminiModelConfig = config
    writeJson(SETTINGS_FILE, settings)
  })

  // ── Helper: wrap raw PCM (s16le, 24kHz, mono) in a WAV header ──
  const pcmToWav = (pcmBase64: string, sampleRate = 24000): string => {
    const pcmBytes = Buffer.from(pcmBase64, 'base64')
    const header = Buffer.alloc(44)
    header.write('RIFF', 0)
    header.writeUInt32LE(36 + pcmBytes.length, 4)
    header.write('WAVE', 8)
    header.write('fmt ', 12)
    header.writeUInt32LE(16, 16)
    header.writeUInt16LE(1, 20) // PCM
    header.writeUInt16LE(1, 22) // mono
    header.writeUInt32LE(sampleRate, 24)
    header.writeUInt32LE(sampleRate * 2, 28) // byteRate
    header.writeUInt16LE(2, 32) // blockAlign
    header.writeUInt16LE(16, 34) // bitsPerSample
    header.write('data', 36)
    header.writeUInt32LE(pcmBytes.length, 40)
    return Buffer.concat([header, pcmBytes]).toString('base64')
  }

  // ── Gemini: TTS via gemini-2.5-flash-preview-tts ──
  ipcMain.handle('gemini-native-audio', async (_e, _audioBase64: string, _mimeType: string, _systemPrompt: string, history: { role: string; text: string }[]) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    let keys = (settings.geminiApiKeys as string[]) || []
    if (keys.length === 0 && settings.geminiApiKey) keys = [settings.geminiApiKey as string]
    keys = keys.filter(k => k.trim())
    if (keys.length === 0) return { success: false, error: 'No API key configured' }

    const modelConfig = (settings.geminiModelConfig as typeof DEFAULT_MODEL_CONFIG) || DEFAULT_MODEL_CONFIG
    const voiceName = modelConfig.voiceModel || 'Aoede'
    const model = 'gemini-2.5-flash-preview-tts'

    const lastUserMsg = [...history].reverse().find(m => m.role === 'user')
    const text = lastUserMsg?.text || ''
    if (!text) return { success: false, error: 'No text to speak' }

    const body = JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }
          }
        }
      }
    })

    let lastError = 'All keys exhausted'
    for (let i = 0; i < keys.length; i++) {
      const keyIdx = (geminiKeyIndex + i) % keys.length
      const apiKey = keys[keyIdx]
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

      try {
        const result = await new Promise<{ success: boolean; audioBase64?: string; mimeType?: string; textResponse?: string; error?: string; status?: number }>((resolve) => {
          const request = net.request({ method: 'POST', url })
          request.setHeader('Content-Type', 'application/json')
          request.setHeader('x-goog-api-key', apiKey)
          let responseBody = ''
          request.on('response', (response) => {
            const status = response.statusCode
            response.on('data', (chunk: Buffer) => { responseBody += chunk.toString() })
            response.on('end', () => {
              try {
                const json = JSON.parse(responseBody)
                console.log('[TTS] Response status:', status, 'has candidates:', !!json.candidates, 'error:', json.error?.message)
                if (json.error) {
                  resolve({ success: false, error: json.error.message, status })
                  return
                }
                const parts = json?.candidates?.[0]?.content?.parts || []
                let audioData: string | undefined
                let audioMime: string | undefined
                let textResponse: string | undefined
                for (const part of parts) {
                  if (part.inlineData) {
                    console.log('[TTS] Got audio data, size:', part.inlineData.data?.length, 'mime:', part.inlineData.mimeType)
                    audioData = pcmToWav(part.inlineData.data)
                    audioMime = 'audio/wav'
                  } else if (part.text) {
                    textResponse = part.text
                  }
                }
                if (!audioData) console.log('[TTS] No audio in response, parts:', JSON.stringify(parts).slice(0, 200))
                resolve({ success: true, audioBase64: audioData, mimeType: audioMime, textResponse })
              } catch (e) {
                console.error('[TTS] Parse error:', e, 'body:', responseBody.slice(0, 500))
                resolve({ success: false, error: 'Failed to parse response', status })
              }
            })
            response.on('error', (e) => { console.error('[TTS] Response error:', e); resolve({ success: false, error: 'Request failed' }) })
          })
          request.on('error', (e) => { console.error('[TTS] Request error:', e); resolve({ success: false, error: 'Request failed' }) })
          request.write(body)
          request.end()
        })

        if (result.success && result.audioBase64) {
          geminiKeyIndex = (keyIdx + 1) % keys.length
          return result
        }
        // success but no audio = try next key
        if (result.success && !result.audioBase64) { lastError = 'No audio in response'; continue }
        lastError = result.error || 'Unknown error'
        if (result.status === 404) return { success: false, error: `Model ${model} not available: ${lastError}` }
      } catch {
        continue
      }
    }
    return { success: false, error: lastError }
  })

  // ── Gemini Live API: WebSocket-based real-time voice conversation ──
  let liveWs: WebSocket | null = null
  let liveReady = false

  ipcMain.handle('gemini-live-start', async (_e, systemPrompt: string) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    let keys = (settings.geminiApiKeys as string[]) || []
    if (keys.length === 0 && settings.geminiApiKey) keys = [settings.geminiApiKey as string]
    keys = keys.filter(k => k.trim())
    if (keys.length === 0) return { success: false, error: 'No API key configured' }

    const apiKey = keys[geminiKeyIndex % keys.length]
    geminiKeyIndex = (geminiKeyIndex + 1) % keys.length

    // Close existing session
    if (liveWs) { try { liveWs.close() } catch {} liveWs = null }
    liveReady = false

    const model = 'gemini-2.5-flash-native-audio-preview-12-2025'
    const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${apiKey}`

    return new Promise<{ success: boolean; error?: string }>((resolve) => {
      try {
        console.log('[LIVE] Connecting to:', wsUrl.replace(apiKey, '***'))
        const ws = new WebSocket(wsUrl)
        liveWs = ws

        const timeout = setTimeout(() => {
          if (!liveReady) {
            console.error('[LIVE] Connection timeout — no setupComplete received')
            ws.close(); liveWs = null; resolve({ success: false, error: 'Connection timeout' })
          }
        }, 10000)

        ws.on('open', () => {
          console.log('[LIVE] WebSocket connected, sending setup...')
          const setupMsg = {
            setup: {
              model: `models/${model}`,
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
                }
              },
              systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
              inputAudioTranscription: {},
              outputAudioTranscription: {}
            }
          }
          console.log('[LIVE] Setup msg:', JSON.stringify(setupMsg).slice(0, 300))
          ws.send(JSON.stringify(setupMsg))
        })

        ws.on('message', (data: Buffer) => {
          try {
            const raw = data.toString()
            const msg = JSON.parse(raw)
            console.log('[LIVE] Message keys:', Object.keys(msg).join(','), raw.slice(0, 200))
            if (msg.setupComplete) {
              console.log('[LIVE] Setup complete!')
              liveReady = true
              clearTimeout(timeout)
              resolve({ success: true })
              return
            }
            // Forward audio/transcription to renderer
            if (msg.serverContent) {
              const sc = msg.serverContent
              if (sc.modelTurn?.parts) {
                for (const part of sc.modelTurn.parts) {
                  if (part.inlineData?.data) {
                    // Send raw PCM base64 chunks — renderer handles streaming playback
                    BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-audio', part.inlineData.data)
                  }
                }
              }
              if (sc.outputTranscription?.text) {
                BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-transcript', { type: 'output', text: sc.outputTranscription.text, finished: sc.outputTranscription.finished })
              }
              if (sc.inputTranscription?.text) {
                BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-transcript', { type: 'input', text: sc.inputTranscription.text, finished: sc.inputTranscription.finished })
              }
              if (sc.turnComplete) {
                BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-turn-complete')
              }
              if (sc.interrupted) {
                BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-interrupted')
              }
            }
          } catch (e) { console.error('[LIVE] Message parse error:', e) }
        })

        ws.on('error', (e) => {
          console.error('[LIVE] WebSocket error:', e)
          liveWs = null; liveReady = false
          if (!liveReady) { clearTimeout(timeout); resolve({ success: false, error: (e as Error).message || 'Connection error' }) }
          BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-error', (e as Error).message || 'Connection error')
        })

        ws.on('close', (code: number, reason: Buffer) => {
          console.log('[LIVE] WebSocket closed, code:', code, 'reason:', reason?.toString())
          const wasReady = liveReady
          liveWs = null; liveReady = false
          if (!wasReady) { clearTimeout(timeout); resolve({ success: false, error: `WebSocket closed: ${code} ${reason?.toString() || ''}` }) }
          BrowserWindow.getAllWindows()[0]?.webContents.send('gemini-live-ended')
        })
      } catch (e) {
        resolve({ success: false, error: (e as Error).message })
      }
    })
  })

  ipcMain.handle('gemini-live-send-audio', async (_e, audioBase64: string) => {
    if (!liveWs || !liveReady) return { success: false, error: 'No active live session' }
    try {
      liveWs.send(JSON.stringify({
        realtimeInput: {
          audio: { mimeType: 'audio/pcm;rate=16000', data: audioBase64 }
        }
      }))
      return { success: true }
    } catch (e) { return { success: false, error: (e as Error).message } }
  })

  ipcMain.handle('gemini-live-send-text', async (_e, text: string) => {
    if (!liveWs || !liveReady) return { success: false, error: 'No active live session' }
    try {
      liveWs.send(JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text }] }],
          turnComplete: true
        }
      }))
      return { success: true }
    } catch (e) { return { success: false, error: (e as Error).message } }
  })

  ipcMain.handle('gemini-live-stop', async () => {
    if (liveWs) { try { liveWs.close() } catch {} liveWs = null }
    liveReady = false
    return { success: true }
  })

  // ── Voice settings ──
  const defaultVoiceCommands = [
    { id: 'default-1', phrase: 'add feature {feature} to {project}', action: 'addFeature', parameters: {} },
    { id: 'default-2', phrase: 'set {project} to {status}', action: 'setStatus', parameters: {} },
    { id: 'default-3', phrase: 'go to {project}', action: 'navigate', parameters: {} },
    { id: 'default-4', phrase: 'open {project}', action: 'navigate', parameters: {} },
    { id: 'default-5', phrase: 'star {project}', action: 'star', parameters: {} },
    { id: 'default-6', phrase: 'archive {project}', action: 'archive', parameters: {} },
    { id: 'default-7', phrase: 'add todo {text} to {project}', action: 'addTodo', parameters: {} },
    { id: 'default-8', phrase: 'add task {text} to {project}', action: 'addTodo', parameters: {} },
  ]
  const defaultVoiceSettings = {
    mode: 'push-to-talk', commands: defaultVoiceCommands, hotkey: 'Ctrl+Shift+V', autoSend: true, pttAutoSend: true,
    inputDeviceId: '', outputDeviceId: '', deepgramKey: '',
    ttsEnabled: false, ttsModel: 'aura-2-arcas-en',
  }

  ipcMain.handle('get-voice-settings', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    return { ...defaultVoiceSettings, ...(settings.voiceSettings as object || {}) }
  })

  ipcMain.handle('set-voice-settings', (_e, voiceSettings: object) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.voiceSettings = voiceSettings
    writeJson(SETTINGS_FILE, settings)
  })

  // ── Project launch settings ──
  const defaultProjectSettings = {
    ide: 'antigravity',
    startClaude: true,
    workDirectory: path.dirname(PROJECT_ROOT),
  }

  ipcMain.handle('get-project-settings', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    return { ...defaultProjectSettings, ...(settings.projectSettings as object || {}) }
  })

  ipcMain.handle('set-project-settings', (_e, projectSettings: object) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.projectSettings = projectSettings
    writeJson(SETTINGS_FILE, settings)
  })

  ipcMain.handle('get-work-directory', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    const ps = { ...defaultProjectSettings, ...(settings.projectSettings as object || {}) } as { workDirectory: string }
    return ps.workDirectory
  })

  // ── Voice global hotkey ──
  let currentVoiceAccelerator: string | null = null

  function handleHotkeyPress() {
    if (!win || win.isDestroyed()) return
    if (!win.isVisible()) win.show()
    if (win.isMinimized()) win.restore()
    win.focus()
    win.webContents.send('voice-hotkey-pressed')
  }

  ipcMain.handle('register-voice-hotkey', (_e, accelerator: string) => {
    // Unregister only our current hotkey
    if (currentVoiceAccelerator) {
      try { globalShortcut.unregister(currentVoiceAccelerator) } catch { /* ignore */ }
      currentVoiceAccelerator = null
    }

    // Build variant list for the requested accelerator
    const variants = [accelerator]
    // Backtick variants (German ^ key maps to Backquote physically)
    if (accelerator.includes('`')) variants.push(accelerator.replace('`', 'Backquote'))
    if (accelerator.includes('Backquote')) variants.push(accelerator.replace('Backquote', '`'))
    // IntlBackslash variant (German < key)
    if (accelerator.includes('<')) variants.push(accelerator.replace('<', 'IntlBackslash'))
    if (accelerator.includes('IntlBackslash')) variants.push(accelerator.replace('IntlBackslash', '<'))

    for (const acc of variants) {
      try {
        const registered = globalShortcut.register(acc, handleHotkeyPress)
        if (registered || globalShortcut.isRegistered(acc)) {
          currentVoiceAccelerator = acc
          console.log('[VOICE] Registered hotkey:', acc)
          return true
        }
        console.log('[VOICE] Failed to register:', acc)
      } catch (err) {
        console.log('[VOICE] Error registering', acc, ':', err)
      }
    }
    return false
  })

  ipcMain.handle('unregister-voice-hotkey', () => {
    if (currentVoiceAccelerator) {
      try { globalShortcut.unregister(currentVoiceAccelerator) } catch { /* ignore */ }
      currentVoiceAccelerator = null
    }
  })

  // ── Notifications ──
  ipcMain.handle('show-notification', (_e, title: string, body: string) => {
    if (Notification.isSupported()) {
      new Notification({ title, body, icon: iconPath }).show()
    }
  })

  // Register default hotkey on startup
  // First: clear ALL stale shortcuts (prevents blocked keys after updates/crashes)
  globalShortcut.unregisterAll()
  console.log('[VOICE] Cleared all stale global shortcuts on startup')

  const startupVoiceSettings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
  const startupVoice = { ...defaultVoiceSettings, ...(startupVoiceSettings.voiceSettings as object || {}) } as { hotkey?: string }

  function tryRegisterHotkey(hotkey: string, attempt = 1): void {
    const variants = [hotkey]
    if (hotkey.endsWith('`')) variants.push(hotkey.slice(0, -1) + 'Backquote')

    for (const acc of variants) {
      try {
        const registered = globalShortcut.register(acc, handleHotkeyPress)
        if (registered || globalShortcut.isRegistered(acc)) {
          currentVoiceAccelerator = acc
          console.log('[VOICE] Startup hotkey registered:', acc, `(attempt ${attempt})`)
          return
        }
      } catch (err) {
        console.log('[VOICE] Startup failed for', acc, ':', err)
      }
    }
    // Retry up to 3 times with increasing delay (handles race with old process exiting)
    if (attempt < 3) {
      setTimeout(() => tryRegisterHotkey(hotkey, attempt + 1), attempt * 1000)
    } else {
      console.log('[VOICE] Could not register hotkey after 3 attempts:', hotkey)
    }
  }

  if (startupVoice.hotkey) {
    tryRegisterHotkey(startupVoice.hotkey)
  }

  // ── Voice overlay window (external popup) ──
  let overlayWin: BrowserWindow | null = null
  let overlayReady = false

  function ensureOverlayWindow(): BrowserWindow {
    if (overlayWin && !overlayWin.isDestroyed()) {
      overlayWin.show()
      return overlayWin
    }
    overlayReady = false
    const display = screen.getPrimaryDisplay()
    const { width: sw } = display.workAreaSize
    const ow = 520, ohMax = 200
    overlayWin = new BrowserWindow({
      width: ow, height: ohMax,
      x: Math.round((sw - ow) / 2),
      y: display.workAreaSize.height - ohMax - 24,
      frame: false, transparent: true, alwaysOnTop: true,
      resizable: false, movable: false, skipTaskbar: true,
      focusable: false, hasShadow: false, show: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false },
    })
    overlayWin.setIgnoreMouseEvents(true)
    const html = `<!DOCTYPE html>
<html><head><style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:transparent;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  display:flex;align-items:flex-end;height:100vh}
#box{display:flex;align-items:flex-start;gap:10px;padding:12px 20px;margin:0 auto;
  background:rgba(20,20,35,0.94);border:2px solid rgba(100,100,140,0.4);border-radius:12px;
  box-shadow:0 4px 24px rgba(0,0,0,0.5);backdrop-filter:blur(12px);
  animation:borderPulse 2s ease-in-out infinite;max-width:500px;width:100%}
#dot{width:8px;height:8px;border-radius:50%;background:#ef4444;flex-shrink:0;margin-top:4px;
  animation:dotPulse 1s ease-in-out infinite}
#text{font-size:13px;color:#e8e8f0;font-weight:500;flex:1;
  overflow-y:auto;max-height:160px;line-height:1.4;word-wrap:break-word}
#text::-webkit-scrollbar{width:4px}
#text::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.2);border-radius:2px}
@keyframes borderPulse{0%,100%{border-color:rgba(100,100,140,0.4)}50%{border-color:rgba(139,92,246,0.7)}}
@keyframes dotPulse{0%,100%{opacity:0.4;transform:scale(0.8)}50%{opacity:1;transform:scale(1.2)}}
</style></head><body><div id="box"><div id="dot"></div><span id="text">Listening...</span></div></body></html>`
    overlayWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    overlayWin.webContents.on('did-finish-load', () => {
      overlayReady = true
      if (overlayWin && !overlayWin.isDestroyed()) overlayWin.show()
    })
    overlayWin.on('closed', () => { overlayWin = null; overlayReady = false })
    return overlayWin
  }

  ipcMain.handle('voice-overlay-show', () => {
    ensureOverlayWindow()
  })

  ipcMain.handle('voice-overlay-update', (_e, text: string) => {
    if (overlayWin && !overlayWin.isDestroyed() && overlayReady) {
      const escaped = text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ')
      overlayWin.webContents.executeJavaScript(`var t=document.getElementById('text');t.textContent='${escaped || 'Listening...'}';t.scrollTop=t.scrollHeight`).catch(() => {})
    }
  })

  ipcMain.handle('voice-overlay-hide', () => {
    if (overlayWin && !overlayWin.isDestroyed()) {
      // Reset text and hide (don't destroy — reuse next time)
      if (overlayReady) {
        overlayWin.webContents.executeJavaScript(`document.getElementById('text').textContent='Listening...'`).catch(() => {})
      }
      overlayWin.hide()
    }
  })

  // ── Hooks persistence ──
  ipcMain.handle('get-hooks', () => {
    const file = path.join(DATA_DIR, 'hooks.json')
    return readJson(file, [])
  })
  ipcMain.handle('save-hooks', (_e, hooks) => {
    writeJson(path.join(DATA_DIR, 'hooks.json'), hooks)
  })

  // ── Activity log ──
  ipcMain.handle('get-activity-log', (_e, limit = 100) => {
    const file = path.join(DATA_DIR, 'activity.json')
    const entries = readJson(file, []) as unknown[]
    return (entries as unknown[]).slice(-(limit as number))
  })
  ipcMain.handle('add-activity-log', (_e, entry) => {
    const file = path.join(DATA_DIR, 'activity.json')
    const entries = readJson(file, []) as unknown[]
    ;(entries as unknown[]).push(entry)
    // Keep last 500
    const trimmed = (entries as unknown[]).slice(-500)
    writeJson(file, trimmed)
  })

  // ── Launch app ──
  ipcMain.handle('os-launch-app', (_e, appPath: string) => {
    try {
      spawn(appPath, [], { detached: true, stdio: 'ignore', shell: true }).unref()
      return { success: true }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── File read/write ──
  ipcMain.handle('read-file', (_e, filePath: string) => {
    try {
      const content = fs.readFileSync(filePath, 'utf-8')
      return { success: true, content }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
  ipcMain.handle('write-file', (_e, filePath: string, content: string) => {
    try {
      fs.writeFileSync(filePath, content, 'utf-8')
      return { success: true }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── File explorer ──
  ipcMain.handle('list-directory', (_e, dirPath: string) => {
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      const items = entries.map(e => ({
        name: e.name,
        isDirectory: e.isDirectory(),
        path: path.join(dirPath, e.name),
        size: e.isFile() ? ((): number => { try { return fs.statSync(path.join(dirPath, e.name)).size } catch { return 0 } })() : 0,
        modified: ((): string => { try { return fs.statSync(path.join(dirPath, e.name)).mtime.toISOString() } catch { return '' } })(),
      }))
      // Sort: directories first, then alphabetical
      items.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      })
      return { success: true, items }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err), items: [] }
    }
  })
  ipcMain.handle('open-path', (_e, filePath: string) => {
    return shell.openPath(filePath)
  })
  ipcMain.handle('show-item-in-folder', (_e, filePath: string) => {
    shell.showItemInFolder(filePath)
    return { success: true }
  })
  ipcMain.handle('pick-file', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] })
    if (result.canceled) return { paths: [] }
    return { paths: result.filePaths }
  })
  ipcMain.handle('pick-files-or-folders', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openFile', 'openDirectory', 'multiSelections'] })
    if (result.canceled) return { paths: [] }
    return { paths: result.filePaths }
  })
  ipcMain.handle('pick-images-for-chat', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'] }],
    })
    if (result.canceled) return { paths: [] }
    return { paths: result.filePaths }
  })
  ipcMain.handle('get-home-dir', () => {
    return require('os').homedir()
  })
  ipcMain.handle('get-quick-dirs', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    return (settings.quickDirs as string[]) || null
  })
  ipcMain.handle('set-quick-dirs', (_e, dirs: string[]) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.quickDirs = dirs
    writeJson(SETTINGS_FILE, settings)
  })
  ipcMain.handle('read-file-content', (_e, filePath: string, maxBytes?: number) => {
    try {
      const stat = fs.statSync(filePath)
      if (stat.isDirectory()) return { success: false, error: 'Path is a directory' }
      const limit = maxBytes || 50000
      if (stat.size > limit) {
        const buf = Buffer.alloc(limit)
        const fd = fs.openSync(filePath, 'r')
        fs.readSync(fd, buf, 0, limit, 0)
        fs.closeSync(fd)
        return { success: true, content: buf.toString('utf-8'), truncated: true, totalSize: stat.size }
      }
      return { success: true, content: fs.readFileSync(filePath, 'utf-8'), truncated: false, totalSize: stat.size }
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // ── MCP servers ──
  ipcMain.handle('get-mcp-servers', () => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    return (settings.mcpServers as unknown[]) || []
  })
  ipcMain.handle('set-mcp-servers', (_e, servers) => {
    const settings = readJson(SETTINGS_FILE, {}) as Record<string, unknown>
    settings.mcpServers = servers
    writeJson(SETTINGS_FILE, settings)
  })

  // ── Chat persistence ──
  ipcMain.handle('list-chats', () => {
    try {
      const files = fs.readdirSync(CHATS_DIR).filter(f => f.endsWith('.json'))
      const chats = files.map(f => {
        try { return JSON.parse(fs.readFileSync(path.join(CHATS_DIR, f), 'utf-8')) } catch { return null }
      }).filter(Boolean)
      chats.sort((a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt))
      return chats
    } catch { return [] }
  })

  ipcMain.handle('load-chat', (_e, id: string) => {
    const filePath = path.join(CHATS_DIR, `${id}.json`)
    if (!fs.existsSync(filePath)) return null
    try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')) } catch { return null }
  })

  ipcMain.handle('save-chat', (_e, chat: { id: string }) => {
    writeJson(path.join(CHATS_DIR, `${chat.id}.json`), chat)
  })

  ipcMain.handle('delete-chat', (_e, id: string) => {
    const filePath = path.join(CHATS_DIR, `${id}.json`)
    try { fs.unlinkSync(filePath) } catch { /* ignore */ }
  })

  ipcMain.handle('fetch-og-metadata', async (_e, url: string) => {
    try {
      const html = await fetchUrl(url)
      return extractMeta(html, url)
    } catch {
      return { title: '', description: '', image: null, favicon: null }
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => { globalShortcut.unregisterAll() })
