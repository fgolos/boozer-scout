'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { BASKET_KEY, loadBasket, saveBasket, type BasketListItem } from './basketList'

const EMPTY: BasketListItem[] = []
const listeners = new Set<() => void>()
let snapshot: BasketListItem[] | null = null

function getSnapshot(): BasketListItem[] {
  if (snapshot == null) snapshot = loadBasket()
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== BASKET_KEY) return
    snapshot = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** localStorage-backed basket list, persisted across visits and synced across tabs — same pattern as search history. */
export function useBasketList() {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
  const update = useCallback((fn: (list: BasketListItem[]) => BasketListItem[]) => {
    snapshot = fn(getSnapshot())
    saveBasket(snapshot)
    listeners.forEach((l) => l())
  }, [])
  return [items, update] as const
}
