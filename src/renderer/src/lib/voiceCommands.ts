import type { VoiceCommand } from '../types'
import { useProjectStore } from '../stores/projectStore'
import { nanoid } from 'nanoid'

export interface CommandMatch {
  command: VoiceCommand
  action: string
  variables: Record<string, string>
}

// Default commands shipped with the app
export const DEFAULT_VOICE_COMMANDS: VoiceCommand[] = [
  { id: 'default-1', phrase: 'add feature {feature} to {project}', action: 'addFeature', parameters: {} },
  { id: 'default-2', phrase: 'set {project} to {status}', action: 'setStatus', parameters: {} },
  { id: 'default-3', phrase: 'go to {project}', action: 'navigate', parameters: {} },
  { id: 'default-4', phrase: 'open {project}', action: 'navigate', parameters: {} },
  { id: 'default-5', phrase: 'star {project}', action: 'star', parameters: {} },
  { id: 'default-6', phrase: 'archive {project}', action: 'archive', parameters: {} },
  { id: 'default-7', phrase: 'add todo {text} to {project}', action: 'addTodo', parameters: {} },
  { id: 'default-8', phrase: 'add task {text} to {project}', action: 'addTodo', parameters: {} },
  { id: 'default-9', phrase: 'work on {project}', action: 'startProject', parameters: {} },
  { id: 'default-10', phrase: 'start {project}', action: 'startProject', parameters: {} },
  { id: 'default-11', phrase: 'launch {project}', action: 'startProject', parameters: {} },
]

// Words to strip from transcript before matching
const FILLER_WORDS = new Set([
  'please', 'can', 'you', 'could', 'would', 'the', 'a', 'an', 'my', 'this',
  'i', 'want', 'like', 'need', 'hey', 'ok', 'okay', 'just', 'actually',
])

function stripFillers(words: string[]): string[] {
  return words.filter(w => !FILLER_WORDS.has(w))
}

/**
 * Fuzzy match: instead of exact regex, we:
 * 1. Strip filler words from transcript
 * 2. For each pattern, extract "skeleton" words (non-variable static parts)
 * 3. Check if skeleton words appear in transcript in order (allowing gaps)
 * 4. Extract variables from the gaps between skeleton matches
 */
export function matchVoiceCommand(transcript: string, commands: VoiceCommand[]): CommandMatch | null {
  const inputWords = transcript.toLowerCase().trim().split(/\s+/)
  const cleanInput = stripFillers(inputWords)
  const inputStr = cleanInput.join(' ')

  let bestMatch: CommandMatch | null = null
  let bestScore = 0

  for (const cmd of commands) {
    const result = fuzzyMatch(inputStr, cleanInput, cmd.phrase.toLowerCase())
    if (result && result.score > bestScore) {
      bestScore = result.score
      bestMatch = { command: cmd, action: cmd.action, variables: result.variables }
    }
  }

  return bestMatch
}

interface FuzzyResult { variables: Record<string, string>; score: number }

function fuzzyMatch(inputStr: string, inputWords: string[], pattern: string): FuzzyResult | null {
  // Parse pattern into segments: [{type:'static',text:'add feature'}, {type:'var',name:'feature'}, ...]
  const segments: { type: 'static' | 'var'; text?: string; name?: string }[] = []
  const varRegex = /\{(\w+)\}/g
  let lastIdx = 0
  let m: RegExpExecArray | null
  while ((m = varRegex.exec(pattern)) !== null) {
    const staticPart = pattern.slice(lastIdx, m.index).trim()
    if (staticPart) segments.push({ type: 'static', text: staticPart })
    segments.push({ type: 'var', name: m[1] })
    lastIdx = m.index + m[0].length
  }
  const trailing = pattern.slice(lastIdx).trim()
  if (trailing) segments.push({ type: 'static', text: trailing })

  // Extract skeleton words (from static segments)
  const skeletonWords: string[] = []
  for (const seg of segments) {
    if (seg.type === 'static' && seg.text) {
      skeletonWords.push(...seg.text.split(/\s+/).filter(Boolean))
    }
  }

  // Find skeleton words in input in order, allowing fuzzy word matching
  const positions: number[] = []
  let searchFrom = 0
  for (const sw of skeletonWords) {
    let found = -1
    for (let i = searchFrom; i < inputWords.length; i++) {
      if (wordSimilar(inputWords[i], sw)) {
        found = i
        break
      }
    }
    if (found === -1) return null // skeleton word not found
    positions.push(found)
    searchFrom = found + 1
  }

  // Now extract variables from gaps between skeleton positions
  const variables: Record<string, string> = {}
  let posIdx = 0 // index into positions array
  let skelWordIdx = 0 // which skeleton word we're at

  for (const seg of segments) {
    if (seg.type === 'static' && seg.text) {
      const wordCount = seg.text.split(/\s+/).filter(Boolean).length
      skelWordIdx += wordCount
      posIdx += wordCount
    } else if (seg.type === 'var' && seg.name) {
      // Variable: grab words between last skeleton position and next skeleton position
      const startPos = posIdx > 0 ? positions[posIdx - 1] + 1 : 0
      const endPos = posIdx < positions.length ? positions[posIdx] : inputWords.length

      const varWords = inputWords.slice(startPos, endPos)
      if (varWords.length === 0) return null // variable is empty
      variables[seg.name] = varWords.join(' ')
    }
  }

  // Handle trailing variable (after last static segment)
  const lastSeg = segments[segments.length - 1]
  if (lastSeg?.type === 'var' && lastSeg.name && !variables[lastSeg.name]) {
    const startPos = positions.length > 0 ? positions[positions.length - 1] + 1 : 0
    const varWords = inputWords.slice(startPos)
    if (varWords.length === 0) return null
    variables[lastSeg.name] = varWords.join(' ')
  }

  // Score: how many skeleton words matched vs total input words (higher = more precise)
  const score = skeletonWords.length / Math.max(inputWords.length, 1)
  return { variables, score }
}

/** Check if two words are similar enough (exact match or edit distance ≤ 1 for short words, ≤ 2 for longer) */
function wordSimilar(a: string, b: string): boolean {
  if (a === b) return true
  const maxDist = Math.max(a.length, b.length) <= 4 ? 1 : 2
  return levenshtein(a, b) <= maxDist
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  if (m === 0) return n
  if (n === 0) return m
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j]
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1])
      prev = tmp
    }
  }
  return dp[n]
}

/**
 * Execute a voice command action with extracted variables.
 */
export function executeVoiceAction(action: string, variables: Record<string, string>): boolean {
  const store = useProjectStore.getState()

  // Fuzzy-find project by name (partial match)
  const findProject = (name: string) => {
    const lower = name.toLowerCase()
    return store.projects.find(p => p.name.toLowerCase() === lower)
      || store.projects.find(p => p.name.toLowerCase().includes(lower))
      || store.projects.find(p => lower.includes(p.name.toLowerCase()))
  }

  switch (action) {
    case 'addFeature': {
      const projectName = variables.project || variables.text
      const featureName = variables.feature || variables.text
      if (!projectName || !featureName) return false
      const project = findProject(projectName)
      if (!project) return false
      store.addFeature(project.id, { id: nanoid(), name: featureName, description: '', status: 'planned', kind: 'feature' })
      return true
    }

    case 'setStatus': {
      const projectName = variables.project
      const status = variables.status
      if (!projectName || !status) return false
      const project = findProject(projectName)
      if (!project) return false
      const statusMap: Record<string, string> = {
        'backlog': 'backlog', 'planned': 'planned', 'in progress': 'in-progress',
        'in-progress': 'in-progress', 'done': 'done', 'complete': 'done',
        'completed': 'done', 'finished': 'done', 'started': 'in-progress',
      }
      const normalized = statusMap[status.toLowerCase()] || status.toLowerCase().replace(/\s+/g, '-')
      const validStatuses = ['backlog', 'planned', 'in-progress', 'done']
      if (!validStatuses.includes(normalized)) return false
      store.setStatus(project.id, normalized as 'backlog' | 'planned' | 'in-progress' | 'done')
      return true
    }

    case 'navigate': {
      const projectName = variables.project
      if (!projectName) return false
      const project = findProject(projectName)
      if (!project) return false
      store.setView({ type: 'project', projectId: project.id })
      return true
    }

    case 'star': {
      const projectName = variables.project
      if (!projectName) return false
      const project = findProject(projectName)
      if (!project || project.starred) return false
      store.toggleStar(project.id)
      return true
    }

    case 'archive': {
      const projectName = variables.project
      if (!projectName) return false
      const project = findProject(projectName)
      if (!project || project.archived) return false
      store.toggleArchive(project.id)
      return true
    }

    case 'addTodo': {
      const text = variables.text || variables.todo
      const projectName = variables.project
      if (!text || !projectName) return false
      const project = findProject(projectName)
      if (!project) return false
      store.addTodo(project.id, { id: nanoid(), text, done: false })
      return true
    }

    case 'startProject': {
      const projectName = variables.project
      if (!projectName) return false
      const project = findProject(projectName)
      if (!project || !project.localPath) return false
      window.electronAPI.getStartSteps().then(async steps => {
        for (const s of steps) await window.electronAPI.startProject(project.localPath!, s.id)
      })
      return true
    }

    default:
      return false
  }
}
