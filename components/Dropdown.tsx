'use client'

import { useEffect, useId, useRef, useState } from 'react'

type Props = {
  label: string
  trigger: React.ReactNode
  children: React.ReactNode
  closeOnSelect?: boolean
}

export default function Dropdown({ label, trigger, children, closeOnSelect = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        aria-label={label}
        title={label}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          onClick={(event) => {
            if (closeOnSelect && event.target instanceof Element && event.target.closest('button:not(:disabled)')) {
              setOpen(false)
              ref.current?.querySelector('button')?.focus()
            }
          }}
          className="absolute right-0 top-full z-50 mt-2 w-max max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-3 text-sm shadow-lg"
        >
          {children}
        </div>
      )}
    </div>
  )
}
