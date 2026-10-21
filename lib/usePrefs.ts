'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { DEFAULT_RANK_OPTIONS } from './scoring'

export type Prefs = {
  city: string | null
  allowPickup: boolean
}

export const PREFS_KEY = 'boozer-scout:prefs'
export const CITIES = ['Vilnius', 'Kaunas', 'Klaipėda', 'Šiauliai', 'Panevėžys', 'Trakai']

const DEFAULT_PREFS: Prefs = { city: DEFAULT_RANK_OPTIONS.city, allowPickup: DEFAULT_RANK_OPTIONS.allowPickup }
const listeners = new Set<() => void>()
let snapshot: Prefs | null = null

function load(): Prefs {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? 'null')
    return parsed && typeof parsed === 'object' ? { ...DEFAULT_PREFS, ...parsed } : DEFAULT_PREFS
  } catch {
    return DEFAULT_PREFS
  }
}

function getSnapshot(): Prefs {
  if (snapshot == null) snapshot = load()
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== PREFS_KEY) return
    snapshot = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** User preferences (home city, pickup) persisted in localStorage. */
export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_PREFS)
  const update = useCallback((patch: Partial<Prefs>) => {
    snapshot = { ...getSnapshot(), ...patch }
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(snapshot))
    listeners.forEach((l) => l())
  }, [])
  return [prefs, update] as const
}
