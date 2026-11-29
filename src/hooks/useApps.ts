import { useCallback, useEffect, useState } from 'react'
import { api, on } from '../ipc/api'
import type { AppList } from '../ipc/types'

const EMPTY: AppList = { apps: [], scanning: true, error: null }

export function useApps() {
  const [list, setList] = useState<AppList>(EMPTY)
  const load = useCallback(() => {
    api
      .listApps()
      .then(setList)
      .catch((e) => setList({ apps: [], scanning: false, error: String(e) }))
  }, [])
  useEffect(() => {
    const off = on('apps-changed', load)
    load()
    return off
  }, [load])
  const rescan = useCallback(() => {
    setList((current) => ({ ...current, scanning: true }))
    api.listApps(true).catch(console.error)
  }, [])
  return { ...list, rescan }
}
