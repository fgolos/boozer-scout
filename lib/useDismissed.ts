'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { loadDismissed, saveDismissed, type DismissedEntry } from './dismissed'

const EMPTY: DismissedEntry[] = []
const listeners = new Set<() => void>()
let snapshot: DismissedEntry[] | null = null

function getSnapshot(): DismissedEntry[] {
  if (snapshot == null) snapshot = loadDismissed()
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = () => {
    snapshot = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** localStorage-backed "dismissed" product list, shared by all components (and synced across tabs). */
export function useDismissed() {
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
  const update = useCallback((fn: (list: DismissedEntry[]) => DismissedEntry[]) => {
    snapshot = fn(getSnapshot())
    saveDismissed(snapshot)
    listeners.forEach((l) => l())
  }, [])
  return [dismissed, update] as const
}
