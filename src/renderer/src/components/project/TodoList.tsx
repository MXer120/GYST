import { useState } from 'react'
import { nanoid } from 'nanoid'
import { Plus, X, GripVertical } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import type { Todo } from '../../types'

interface Props {
  projectId: string
  todos: Todo[]
}

export default function TodoList({ projectId, todos }: Props) {
  const { addTodo, updateTodo, deleteTodo } = useProjectStore()
  const [newText, setNewText] = useState('')
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const handleAdd = () => {
    if (!newText.trim()) return
    addTodo(projectId, { id: nanoid(), text: newText.trim(), done: false })
    setNewText('')
  }

  const doneCount = todos.filter(t => t.done).length

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h3 style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
          textTransform: 'uppercase', color: 'var(--color-muted-foreground)',
        }}>
          Todos
        </h3>
        {todos.length > 0 && (
          <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
            {doneCount}/{todos.length} completed
          </span>
        )}
      </div>

      {/* Progress bar */}
      {todos.length > 0 && (
        <div style={{
          height: 5, borderRadius: 4, marginBottom: 16,
          background: 'var(--color-secondary)', overflow: 'hidden',
        }}>
          <div style={{
            height: '100%', borderRadius: 4, transition: 'width 300ms ease',
            width: `${(doneCount / todos.length) * 100}%`,
            background: 'var(--success)',
          }} />
        </div>
      )}

      {/* Todo items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 16 }}>
        {todos.map(todo => (
          <div
            key={todo.id}
            onMouseEnter={() => setHoveredId(todo.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 8px', borderRadius: 8,
              background: hoveredId === todo.id ? 'var(--color-accent)' : 'transparent',
              transition: 'background 80ms ease',
            }}
          >
            <GripVertical size={12} style={{
              opacity: hoveredId === todo.id ? 0.4 : 0, cursor: 'grab',
              color: 'var(--color-muted-foreground)', flexShrink: 0,
            }} />
            <input
              type="checkbox"
              checked={todo.done}
              onChange={() => updateTodo(projectId, todo.id, { done: !todo.done })}
              style={{ width: 16, height: 16, cursor: 'pointer', flexShrink: 0 }}
            />
            <span style={{
              flex: 1, fontSize: 14,
              color: todo.done ? 'var(--color-muted-foreground)' : 'var(--color-foreground)',
              textDecoration: todo.done ? 'line-through' : 'none',
              opacity: todo.done ? 0.5 : 1,
            }}>
              {todo.text}
            </span>
            <button
              onClick={() => deleteTodo(projectId, todo.id)}
              style={{
                width: 24, height: 24, borderRadius: 6, border: 'none',
                background: 'transparent', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--color-muted-foreground)',
                opacity: hoveredId === todo.id ? 1 : 0,
              }}
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>

      {/* Add input */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          value={newText}
          onChange={e => setNewText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          style={{
            flex: 1, height: 38, padding: '0 12px', fontSize: 13,
            background: 'var(--color-input)', border: '1px solid var(--color-border)',
            borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
          }}
          placeholder="Add a todo..."
        />
        <button
          onClick={handleAdd}
          style={{
            width: 38, height: 38, borderRadius: 8, border: 'none',
            background: 'transparent', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-muted-foreground)',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  )
}
