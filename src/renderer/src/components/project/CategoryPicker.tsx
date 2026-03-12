import { useState, useRef, useEffect } from 'react'
import { X } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'

interface Props {
  selected: string[]
  onChange: (cats: string[]) => void
}

export default function CategoryPicker({ selected, onChange }: Props) {
  const { categories, addCategory } = useProjectStore()
  const [input, setInput] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setShowDropdown(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filtered = categories.filter(
    c => c.toLowerCase().includes(input.toLowerCase()) && !selected.includes(c)
  )

  const addCat = (cat: string) => {
    const trimmed = cat.trim()
    if (!trimmed) return
    addCategory(trimmed)
    if (!selected.includes(trimmed)) onChange([...selected, trimmed])
    setInput('')
  }

  return (
    <div ref={ref}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-muted-foreground)', marginBottom: 6 }}>
        Categories
      </label>
      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {selected.map(cat => (
            <span key={cat} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '3px 10px', borderRadius: 6, fontSize: 12,
              background: 'var(--color-secondary)', color: 'var(--color-foreground)',
            }}>
              {cat}
              <button
                onClick={() => onChange(selected.filter(c => c !== cat))}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit', display: 'flex', padding: 0 }}
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div style={{ position: 'relative' }}>
        <input
          value={input}
          onChange={e => { setInput(e.target.value); setShowDropdown(true) }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCat(input) } }}
          style={{
            width: '100%', height: 38, padding: '0 12px', fontSize: 13,
            background: 'var(--color-input)', border: '1px solid var(--color-border)',
            borderRadius: 8, outline: 'none', color: 'var(--color-foreground)',
          }}
          placeholder="Type to add category..."
        />
        {showDropdown && (filtered.length > 0 || (input.trim() && !categories.includes(input.trim()))) && (
          <div style={{
            position: 'absolute', top: '100%', left: 0, right: 0,
            marginTop: 4, borderRadius: 8, padding: 4,
            background: 'var(--color-popover)', border: '1px solid var(--color-border)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)', zIndex: 10,
            maxHeight: 160, overflowY: 'auto',
          }}>
            {filtered.map(cat => (
              <button
                key={cat} type="button"
                onClick={() => { addCat(cat); setShowDropdown(false) }}
                style={{
                  display: 'block', width: '100%', textAlign: 'left',
                  padding: '8px 12px', fontSize: 13, border: 'none',
                  background: 'transparent', cursor: 'pointer', borderRadius: 6,
                  color: 'var(--color-popover-foreground)',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                {cat}
              </button>
            ))}
            {input.trim() && !categories.includes(input.trim()) && (
              <button
                type="button"
                onClick={() => { addCat(input); setShowDropdown(false) }}
                style={{
                  display: 'block', width: '100%', textAlign: 'left',
                  padding: '8px 12px', fontSize: 13, border: 'none',
                  background: 'transparent', cursor: 'pointer', borderRadius: 6,
                  color: 'var(--link)',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--color-accent)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                Create "{input.trim()}"
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
