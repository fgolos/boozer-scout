'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { suggest, type HistoryEntry } from '@/lib/history'

type Props = {
  initialValue: string
  history: HistoryEntry[]
  busy: boolean
  onSearch: (query: string) => void
}

export default function SearchBox({ initialValue, history, busy, onSearch }: Props) {
  const [value, setValue] = useState(initialValue)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  // Closing is delayed after blur; a refocus or unmount cancels it so it can't close a list reopened later.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelDelayedClose = () => {
    clearTimeout(closeTimer.current)
    closeTimer.current = undefined
  }
  useEffect(() => {
    const timer = closeTimer
    return () => clearTimeout(timer.current)
  }, [])
  const matches = value.trim() ? suggest(history, value) : []
  const suggestions = open ? matches : []

  const submit = (q: string) => {
    const trimmed = q.trim()
    if (trimmed.length < 2) return
    setValue(trimmed)
    setOpen(false)
    setActive(-1)
    onSearch(trimmed)
  }

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault()
        submit(active >= 0 && suggestions[active] ? suggestions[active].query : value)
      }}
    >
      <div className="flex items-center gap-2 bg-white rounded-2xl border border-gray-200 shadow-sm focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100 transition px-2 py-2">
        <span aria-hidden className="text-xl">🍸</span>
        <input
          ref={inputRef}
          type="search"
          name="q"
          autoFocus
          autoComplete="off"
          placeholder="Campari, Koskenkorva 1L, tonic…"
          aria-label="Product name"
          role="combobox"
          aria-expanded={suggestions.length > 0}
          aria-controls={listId}
          className="flex-1 min-w-0 py-2 text-lg outline-none placeholder:text-gray-300 [&::-webkit-search-cancel-button]:hidden"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={cancelDelayedClose}
          onBlur={() => {
            cancelDelayedClose()
            closeTimer.current = setTimeout(() => setOpen(false), 120)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => Math.min((open ? i : -1) + 1, matches.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => Math.max(i - 1, -1))
            } else if (e.key === 'Escape') {
              setOpen(false)
              setActive(-1)
            }
          }}
        />
        {value.length > 0 && (
          <button
            type="button"
            aria-label="Clear search text"
            title="Clear search text"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              setValue('')
              setOpen(false)
              setActive(-1)
              inputRef.current?.focus()
            }}
            className="shrink-0 flex h-11 w-11 items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <span aria-hidden>×</span>
          </button>
        )}
        <button
          type="submit"
          disabled={value.trim().length < 2}
          className="shrink-0 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm shadow-sm hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-40 transition"
        >
          {busy ? 'Searching…' : 'Find'}
        </button>
      </div>

      {suggestions.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-30 left-0 right-0 mt-2 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
          {suggestions.map((s, i) => (
            <li
              key={s.query}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                submit(s.query)
              }}
              className={`flex items-center justify-between px-4 py-2.5 cursor-pointer text-sm ${i === active ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
            >
              <span className="flex items-center gap-2">
                <span className="text-gray-400">{s.pinned ? '⭐' : '🕘'}</span>
                {s.query}
              </span>
              {s.best?.perL != null && (
                <span className="text-xs text-gray-400">
                  {s.best.storeName} · €{s.best.perL.toFixed(2)}/L
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
