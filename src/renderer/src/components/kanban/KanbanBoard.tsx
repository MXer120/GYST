import { useProjectStore } from '../../stores/projectStore'
import KanbanColumn from './KanbanColumn'
import type { KanbanStatus } from '../../types'

const columns: { status: KanbanStatus; label: string; color: string }[] = [
  { status: 'backlog', label: 'Backlog', color: '#a3a3a3' },
  { status: 'planned', label: 'Planned', color: '#f59e0b' },
  { status: 'in-progress', label: 'In Progress', color: '#3b82f6' },
  { status: 'done', label: 'Done', color: '#22c55e' },
]

export default function KanbanBoard() {
  const { getProjectsByStatus } = useProjectStore()

  return (
    <div style={{
      display: 'flex', gap: 20, height: '100%',
      overflowX: 'auto', paddingBottom: 16,
    }}>
      {columns.map(col => (
        <KanbanColumn
          key={col.status}
          status={col.status}
          label={col.label}
          color={col.color}
          projects={getProjectsByStatus(col.status)}
        />
      ))}
    </div>
  )
}
