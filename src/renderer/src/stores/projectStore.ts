import { create } from 'zustand'
import type { Project, AppData, ActiveView, KanbanStatus, Todo, Feature, Resource, GlobalResource, Tab, FeatureKind, SubFeature, AppHook, ActivityLogEntry } from '../types'

interface ProjectStore {
  projects: Project[]
  categories: string[]
  resourceTypes: string[]
  globalResources: GlobalResource[]
  theme: 'light' | 'dark'
  activeView: ActiveView
  tabs: Tab[]
  activeTabId: string
  searchQuery: string
  loaded: boolean
  sidebarCollapsed: boolean

  init: () => Promise<void>
  setView: (view: ActiveView) => void
  setSearch: (q: string) => void
  addTab: () => void
  closeTab: (id: string) => void
  setActiveTab: (id: string) => void
  reorderTabs: (fromIndex: number, toIndex: number) => void
  toggleTheme: () => void
  toggleSidebar: () => void
  addProject: (project: Project) => void
  updateProject: (id: string, updates: Partial<Project>) => void
  deleteProject: (id: string) => void
  toggleStar: (id: string) => void
  toggleArchive: (id: string) => void
  setStatus: (id: string, status: KanbanStatus) => void
  reorderInColumn: (id: string, newOrder: number) => void

  // Todos
  addTodo: (projectId: string, todo: Todo) => void
  updateTodo: (projectId: string, todoId: string, updates: Partial<Todo>) => void
  deleteTodo: (projectId: string, todoId: string) => void

  // Features
  addFeature: (projectId: string, feature: Feature) => void
  updateFeature: (projectId: string, featureId: string, updates: Partial<Feature>) => void
  deleteFeature: (projectId: string, featureId: string) => void

  // Sub-features
  addSubFeature: (projectId: string, featureId: string, sub: SubFeature) => void
  updateSubFeature: (projectId: string, featureId: string, subId: string, updates: Partial<SubFeature>) => void
  deleteSubFeature: (projectId: string, featureId: string, subId: string) => void

  // Hooks
  hooks: AppHook[]
  loadHooks: () => Promise<void>
  addHook: (hook: AppHook) => void
  dismissHook: (hookId: string) => void
  removeHook: (hookId: string) => void

  // Activity logging
  logActivity: (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => void

  // Resources
  addResource: (projectId: string, resource: Resource) => void
  updateResource: (projectId: string, resourceId: string, updates: Partial<Resource>) => void
  deleteResource: (projectId: string, resourceId: string) => void

  // Resource types
  addResourceType: (t: string) => void
  updateResourceType: (oldName: string, newName: string) => void
  deleteResourceType: (t: string) => void

  // Linked resources (link global resources to projects)
  linkResource: (projectId: string, globalResourceId: string) => void
  unlinkResource: (projectId: string, globalResourceId: string) => void

  // Global resources
  addGlobalResource: (r: GlobalResource) => void
  updateGlobalResource: (id: string, updates: Partial<GlobalResource>) => void
  deleteGlobalResource: (id: string) => void

  reorderProjects: (fromIndex: number, toIndex: number) => void
  addCategory: (cat: string) => void
  addImages: (projectId: string) => Promise<void>
  removeImage: (projectId: string, imagePath: string) => void
  save: () => void
  getProject: (id: string) => Project | undefined
  getFilteredProjects: () => Project[]
  getProjectsByStatus: (status: KanbanStatus) => Project[]
}

function saveToDisk(data: AppData) {
  window.electronAPI.saveData(data).then((r: { success?: boolean; error?: string }) => {
    if (r && !r.success) console.error('[STORE] save failed:', r.error)
  }).catch((e: unknown) => console.error('[STORE] save IPC error:', e))
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  projects: [],
  categories: [],
  resourceTypes: [],
  globalResources: [],
  theme: 'dark',
  activeView: { type: 'home' },
  tabs: [{ id: 'tab-1', view: { type: 'home' } }],
  activeTabId: 'tab-1',
  searchQuery: '',
  loaded: false,
  sidebarCollapsed: false,
  hooks: [],

  init: async () => {
    const data = await window.electronAPI.loadData() as AppData & { tabs?: Tab[]; activeTabId?: string }
    const savedTabs = data.tabs && data.tabs.length > 0 ? data.tabs : [{ id: 'tab-1', view: { type: 'home' } as ActiveView }]
    const savedActiveTabId = data.activeTabId && savedTabs.some((t: Tab) => t.id === data.activeTabId) ? data.activeTabId : savedTabs[0].id
    const activeTab = savedTabs.find((t: Tab) => t.id === savedActiveTabId) || savedTabs[0]
    set({
      projects: (data.projects || []).map((p: Project) => ({
        ...p,
        features: (p.features || []).map(f => ({ ...f, kind: f.kind || 'feature' })),
        resources: p.resources || [],
        localPath: p.localPath || null,
        linkedResourceIds: p.linkedResourceIds || [],
      })),
      categories: data.categories || [],
      resourceTypes: data.resourceTypes || ['Documentation', 'Tutorial', 'Reference', 'Tool', 'Article', 'Design', 'Component Library', 'Inspiration'],
      globalResources: data.globalResources || [],
      theme: data.theme || 'dark',
      tabs: savedTabs,
      activeTabId: savedActiveTabId,
      activeView: activeTab.view,
      sidebarCollapsed: (data as Record<string, unknown>).sidebarCollapsed === true,
      loaded: true
    })
    document.documentElement.setAttribute('data-theme', data.theme || 'dark')
    get().loadHooks()
  },

  setView: (view) => {
    set((s) => ({
      activeView: view,
      tabs: s.tabs.map((t) => t.id === s.activeTabId ? { ...t, view } : t),
    }))
    get().save()
  },
  setSearch: (q) => set({ searchQuery: q }),

  addTab: () => {
    const id = 'tab-' + Date.now()
    const newTab: Tab = { id, view: { type: 'home' } }
    set((s) => ({
      tabs: [...s.tabs, newTab],
      activeTabId: id,
      activeView: { type: 'home' },
    }))
    get().save()
  },

  closeTab: (id) => {
    set((s) => {
      if (s.tabs.length <= 1) return s
      const idx = s.tabs.findIndex((t) => t.id === id)
      const newTabs = s.tabs.filter((t) => t.id !== id)
      if (s.activeTabId === id) {
        const newActive = newTabs[Math.min(idx, newTabs.length - 1)]
        return { tabs: newTabs, activeTabId: newActive.id, activeView: newActive.view }
      }
      return { tabs: newTabs }
    })
    get().save()
  },

  setActiveTab: (id) => {
    set((s) => {
      const tab = s.tabs.find((t) => t.id === id)
      if (!tab) return s
      return { activeTabId: id, activeView: tab.view }
    })
    get().save()
  },

  reorderTabs: (fromIndex, toIndex) => {
    set((s) => {
      const newTabs = [...s.tabs]
      const [moved] = newTabs.splice(fromIndex, 1)
      newTabs.splice(toIndex, 0, moved)
      return { tabs: newTabs }
    })
    get().save()
  },

  toggleTheme: () => {
    const newTheme = get().theme === 'dark' ? 'light' : 'dark'
    set({ theme: newTheme })
    document.documentElement.setAttribute('data-theme', newTheme)
    get().save()
  },

  toggleSidebar: () => {
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed }))
    get().save()
  },

  addProject: (project) => {
    set((s) => ({ projects: [...s.projects, project] }))
    get().logActivity({ action: 'project-created', projectId: project.id, projectName: project.name })
    get().save()
  },

  updateProject: (id, updates) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      )
    }))
    get().save()
  },

  deleteProject: (id) => {
    const proj = get().projects.find(pr => pr.id === id)
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      activeView: s.activeView.type === 'project' && s.activeView.projectId === id
        ? { type: 'all' } : s.activeView
    }))
    get().logActivity({ action: 'project-deleted', projectId: id, projectName: proj?.name })
    get().save()
  },

  toggleStar: (id) => {
    set((s) => ({ projects: s.projects.map((p) => p.id === id ? { ...p, starred: !p.starred } : p) }))
    const p = get().projects.find(pr => pr.id === id)
    get().logActivity({ action: p?.starred ? 'project-starred' : 'project-unstarred', projectId: id, projectName: p?.name })
    get().save()
  },

  toggleArchive: (id) => {
    set((s) => ({ projects: s.projects.map((p) => p.id === id ? { ...p, archived: !p.archived } : p) }))
    const p = get().projects.find(pr => pr.id === id)
    get().logActivity({ action: p?.archived ? 'project-archived' : 'project-unarchived', projectId: id, projectName: p?.name })
    get().save()
  },

  setStatus: (id, status) => {
    set((s) => ({
      projects: s.projects.map((p) => p.id === id ? { ...p, status, updatedAt: new Date().toISOString() } : p)
    }))
    const p = get().projects.find(pr => pr.id === id)
    get().logActivity({ action: 'project-status-changed', projectId: id, projectName: p?.name, details: status })
    get().save()
  },

  reorderInColumn: (id, newOrder) => {
    set((s) => ({ projects: s.projects.map((p) => p.id === id ? { ...p, order: newOrder } : p) }))
    get().save()
  },

  // Todos
  addTodo: (projectId, todo) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, todos: [...p.todos, todo] } : p
      )
    }))
    const p = get().projects.find(pr => pr.id === projectId)
    get().logActivity({ action: 'todo-created', projectId, projectName: p?.name, details: todo.text })
    get().save()
  },
  updateTodo: (projectId, todoId, updates) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, todos: p.todos.map((t) => t.id === todoId ? { ...t, ...updates } : t) } : p
      )
    }))
    if (updates.done === true) {
      const p = get().projects.find(pr => pr.id === projectId)
      const todo = p?.todos.find(t => t.id === todoId)
      get().logActivity({ action: 'todo-done', projectId, projectName: p?.name, details: todo?.text })
    }
    get().save()
  },
  deleteTodo: (projectId, todoId) => {
    const p = get().projects.find(pr => pr.id === projectId)
    const todo = p?.todos.find(t => t.id === todoId)
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, todos: p.todos.filter((t) => t.id !== todoId) } : p
      )
    }))
    get().logActivity({ action: 'todo-deleted', projectId, projectName: p?.name, details: todo?.text })
    get().save()
  },

  // Features
  addFeature: (projectId, feature) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, features: [...p.features, feature] } : p
      )
    }))
    const p = get().projects.find(pr => pr.id === projectId)
    get().logActivity({ action: 'feature-created', projectId, projectName: p?.name, details: feature.title })
    get().save()
  },
  updateFeature: (projectId, featureId, updates) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, features: p.features.map((f) => f.id === featureId ? { ...f, ...updates } : f) } : p
      )
    }))
    if (updates.status === 'done') {
      const p = get().projects.find(pr => pr.id === projectId)
      const feat = p?.features.find(f => f.id === featureId)
      get().logActivity({ action: 'feature-done', projectId, projectName: p?.name, details: feat?.title })
    }
    get().save()
  },
  deleteFeature: (projectId, featureId) => {
    const p = get().projects.find(pr => pr.id === projectId)
    const feat = p?.features.find(f => f.id === featureId)
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, features: p.features.filter((f) => f.id !== featureId) } : p
      )
    }))
    get().logActivity({ action: 'feature-deleted', projectId, projectName: p?.name, details: feat?.title })
    get().save()
  },

  // Sub-features
  addSubFeature: (projectId, featureId, sub) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? {
          ...p,
          features: p.features.map((f) =>
            f.id === featureId ? { ...f, subFeatures: [...(f.subFeatures || []), sub] } : f
          )
        } : p
      )
    }))
    get().save()
  },
  updateSubFeature: (projectId, featureId, subId, updates) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? {
          ...p,
          features: p.features.map((f) =>
            f.id === featureId ? {
              ...f,
              subFeatures: (f.subFeatures || []).map((sf) =>
                sf.id === subId ? { ...sf, ...updates } : sf
              )
            } : f
          )
        } : p
      )
    }))
    get().save()
  },
  deleteSubFeature: (projectId, featureId, subId) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? {
          ...p,
          features: p.features.map((f) =>
            f.id === featureId ? { ...f, subFeatures: (f.subFeatures || []).filter((sf) => sf.id !== subId) } : f
          )
        } : p
      )
    }))
    get().save()
  },

  // Hooks
  loadHooks: async () => {
    const hooks = await window.electronAPI.getHooks()
    set({ hooks })
  },
  addHook: (hook) => {
    set((s) => ({ hooks: [...s.hooks, hook] }))
    window.electronAPI.saveHooks([...get().hooks])
  },
  dismissHook: (hookId) => {
    set((s) => ({
      hooks: s.hooks.map((h) => h.id === hookId ? { ...h, dismissed: true } : h)
    }))
    window.electronAPI.saveHooks(get().hooks)
  },
  removeHook: (hookId) => {
    set((s) => ({ hooks: s.hooks.filter((h) => h.id !== hookId) }))
    window.electronAPI.saveHooks(get().hooks)
  },

  // Activity logging
  logActivity: (entry) => {
    const full = { ...entry, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), timestamp: new Date().toISOString() }
    window.electronAPI.addActivityLog(full)
  },

  // Resources
  addResource: (projectId, resource) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, resources: [...p.resources, resource] } : p
      )
    }))
    get().save()
  },
  updateResource: (projectId, resourceId, updates) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, resources: p.resources.map((r) => r.id === resourceId ? { ...r, ...updates } : r) } : p
      )
    }))
    get().save()
  },
  deleteResource: (projectId, resourceId) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, resources: p.resources.filter((r) => r.id !== resourceId) } : p
      )
    }))
    get().save()
  },

  // Linked resources
  linkResource: (projectId, globalResourceId) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId && !(p.linkedResourceIds || []).includes(globalResourceId)
          ? { ...p, linkedResourceIds: [...(p.linkedResourceIds || []), globalResourceId] }
          : p
      )
    }))
    get().save()
  },
  unlinkResource: (projectId, globalResourceId) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId
          ? { ...p, linkedResourceIds: (p.linkedResourceIds || []).filter(id => id !== globalResourceId) }
          : p
      )
    }))
    get().save()
  },

  // Resource types
  addResourceType: (t) => {
    const trimmed = t.trim()
    if (!trimmed || get().resourceTypes.includes(trimmed)) return
    set((s) => ({ resourceTypes: [...s.resourceTypes, trimmed] }))
    get().save()
  },
  updateResourceType: (oldName, newName) => {
    const trimmed = newName.trim()
    if (!trimmed) return
    set((s) => ({
      resourceTypes: s.resourceTypes.map((t) => t === oldName ? trimmed : t),
      // Also update all resources using the old type
      projects: s.projects.map((p) => ({
        ...p,
        resources: p.resources.map((r) => r.type === oldName ? { ...r, type: trimmed } : r)
      }))
    }))
    get().save()
  },
  deleteResourceType: (t) => {
    set((s) => ({ resourceTypes: s.resourceTypes.filter((rt) => rt !== t) }))
    get().save()
  },

  // Global resources
  addGlobalResource: (r) => {
    set((s) => ({ globalResources: [...s.globalResources, r] }))
    get().save()
  },
  updateGlobalResource: (id, updates) => {
    set((s) => ({
      globalResources: s.globalResources.map((r) => r.id === id ? { ...r, ...updates } : r)
    }))
    get().save()
  },
  deleteGlobalResource: (id) => {
    set((s) => ({ globalResources: s.globalResources.filter((r) => r.id !== id) }))
    get().save()
  },

  reorderProjects: (fromIndex, toIndex) => {
    set((s) => {
      const filtered = s.projects.filter((p) => !p.archived)
      const fromProject = filtered[fromIndex]
      const toProject = filtered[toIndex]
      if (!fromProject || !toProject) return s
      const fromFullIdx = s.projects.indexOf(fromProject)
      const toFullIdx = s.projects.indexOf(toProject)
      const newProjects = [...s.projects]
      newProjects.splice(fromFullIdx, 1)
      newProjects.splice(toFullIdx, 0, fromProject)
      return { projects: newProjects }
    })
    get().save()
  },

  addCategory: (cat) => {
    const trimmed = cat.trim()
    if (!trimmed || get().categories.includes(trimmed)) return
    set((s) => ({ categories: [...s.categories, trimmed] }))
    get().save()
  },

  addImages: async (projectId) => {
    const paths = await window.electronAPI.pickImages(projectId)
    if (paths.length === 0) return
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, images: [...p.images, ...paths] } : p
      )
    }))
    get().save()
  },

  removeImage: (projectId, imagePath) => {
    window.electronAPI.deleteImage(imagePath)
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, images: p.images.filter((i) => i !== imagePath) } : p
      )
    }))
    get().save()
  },

  save: () => {
    const { projects, categories, resourceTypes, globalResources, theme, tabs, activeTabId, sidebarCollapsed } = get()
    saveToDisk({ projects, categories, resourceTypes, globalResources, theme, version: 1, tabs, activeTabId, sidebarCollapsed } as AppData & { tabs: Tab[]; activeTabId: string; sidebarCollapsed: boolean })
  },

  getProject: (id) => get().projects.find((p) => p.id === id),

  getFilteredProjects: () => {
    const { projects, searchQuery, activeView } = get()
    let filtered = projects
    if (activeView.type === 'starred') filtered = filtered.filter((p) => p.starred && !p.archived)
    else if (activeView.type === 'archived') filtered = filtered.filter((p) => p.archived)
    else if (activeView.type === 'all') filtered = filtered.filter((p) => !p.archived)

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q))
      )
    }
    return filtered
  },

  getProjectsByStatus: (status) =>
    get().projects.filter((p) => p.status === status && !p.archived).sort((a, b) => a.order - b.order)
}))
