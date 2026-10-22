'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { loadHiddenKeywords, saveHiddenKeywords, type HiddenKeyword } from './hiddenKeywords'

const EMPTY: HiddenKeyword[] = []
const listeners = new Set<() => void>()
let snapshot: HiddenKeyword[] | null = null

function getSnapshot(): HiddenKeyword[] {
  if (snapshot == null) snapshot = loadHiddenKeywords()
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

/** localStorage-backed "hidden keyword" rules, shared by all components (and synced across tabs). */
export function useHiddenKeywords() {
  const keywords = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
  const update = useCallback((fn: (list: HiddenKeyword[]) => HiddenKeyword[]) => {
    snapshot = fn(getSnapshot())
    saveHiddenKeywords(snapshot)
    listeners.forEach((l) => l())
  }, [])
  return [keywords, update] as const
}
