import { useSyncExternalStore } from 'react'
import { api, on } from '../ipc/api'
import type { Config, DeepPartial } from '../ipc/types'
import { notifyError } from './toasts'

let current: Config | null = null
const listeners = new Set<() => void>()

function publish(next: Config) {
  current = next
  listeners.forEach((listener) => listener())
}

export async function loadConfig() {
  on<Config>('config-changed', publish)
  publish(await api.getConfig())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Only render config consumers after `loadConfig` has resolved. */
export function useConfig(): Config {
  const value = useSyncExternalStore(subscribe, () => current)
  if (!value) throw new Error('configuration is not loaded')
  return value
}

export function updateConfig(patch: DeepPartial<Config>) {
  return api.updateConfig(patch).then(publish).catch(notifyError)
}

/** Run any backend call that returns a new configuration. */
export function applyConfig(request: Promise<Config>) {
  return request.then(publish).catch(notifyError)
}
