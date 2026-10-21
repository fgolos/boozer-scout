'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { loadHistory, saveHistory, type HistoryEntry } from './history'

const EMPTY: HistoryEntry[] = []
const listeners = new Set<() => void>()
let snapshot: HistoryEntry[] | null = null

function getSnapshot(): HistoryEntry[] {
  if (snapshot == null) snapshot = loadHistory()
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

/** localStorage-backed search history shared by all components (and synced across tabs). */
export function useHistory() {
  const history = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
  const update = useCallback((fn: (list: HistoryEntry[]) => HistoryEntry[]) => {
    snapshot = fn(getSnapshot())
    saveHistory(snapshot)
    listeners.forEach((l) => l())
  }, [])
  return [history, update] as const
}
