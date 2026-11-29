// Renders real views against a mocked IPC layer.
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import type { Config } from '../ipc/types'
import { loadConfig } from '../stores/config'
import defaults from './default-config.json'

let config: Config
let calls: [string, Record<string, unknown>][]

const apps = [
  { id: 'calc', name: 'Calculator', category: 'Productivity', exe: null },
  { id: 'paint', name: 'Paint', category: 'Creative', exe: null },
]

function backend(command: string, args: Record<string, unknown> = {}) {
  calls.push([command, args])
  const replies: Record<string, unknown> = {
    get_config: config,
    update_config: config,
    update_widget: config,
    list_apps: { apps, scanning: false, error: null },
    app_icon: null,
    running_apps: [],
    app_info: {
      version: '0.1.0',
      platform: 'windows',
      configDir: 'C:\\cfg',
      monitors: [],
      hotkeyError: null,
      configWarning: null,
    },
    battery: { present: false, percent: null, charging: false, onAc: true, secondsRemaining: null },
    media_state: null,
    file_roots: [],
    recent_files: [],
  }
  return replies[command] ?? null
}

const called = (name: string) => calls.filter(([c]) => c === name).map(([, a]) => a)

async function show(view: string, id = '') {
  await loadConfig()
  await act(async () => {
    render(<App view={view} id={id} />)
  })
  await waitFor(() => expect(called('frontend_ready')).toHaveLength(1))
}

beforeEach(() => {
  config = structuredClone(defaults) as unknown as Config
  calls = []
  mockWindows('test')
  mockIPC(
    (command, args) =>
      command.startsWith('plugin:') ? 1 : backend(command, args as Record<string, unknown>),
    { shouldMockEvents: false },
  )
})
afterEach(() => {
  cleanup()
  clearMocks()
})

describe('views', () => {
  it('filters the launcher as you type and launches with Enter', async () => {
    await show('launcher')
    const search = await screen.findByLabelText('Search applications')
    await screen.findByText('Calculator')
    fireEvent.change(search, { target: { value: 'pai' } })
    expect(screen.queryByText('Calculator')).toBeNull()
    fireEvent.keyDown(search, { key: 'Enter' })
    await waitFor(() => expect(called('launch_app')).toEqual([{ id: 'paint' }]))
  })

  it('moves the launcher selection with the keyboard', async () => {
    await show('launcher')
    const search = await screen.findByLabelText('Search applications')
    await screen.findByText('Paint')
    fireEvent.keyDown(search, { key: 'ArrowRight' })
    expect(screen.getByRole('option', { name: /Paint/ }).getAttribute('aria-selected')).toBe('true')
  })

  it('shows pins in the dock, sizes its window and activates on click', async () => {
    config.dock.pins = [{ id: 'p1', kind: 'app', target: 'calc', label: 'Calculator' }]
    await show('dock')
    fireEvent.click(await screen.findByRole('button', { name: 'Calculator' }))
    await waitFor(() => expect(called('activate_app')).toEqual([{ id: 'calc' }]))
    expect(called('set_panel_size').length).toBeGreaterThan(0)
  })

  it('saves a to-do item through the widget command', async () => {
    config.widgets.instances = [{ ...config.widgets.instances[0]!, id: 't', kind: 'todo' }]
    await show('widget', 't')
    const input = await screen.findByLabelText('New task')
    fireEvent.change(input, { target: { value: 'Buy milk' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(called('update_widget')).toHaveLength(1))
    expect(JSON.stringify(called('update_widget')[0])).toContain('Buy milk')
  })

  it('keeps typed countdown text while saving after a pause', async () => {
    config.widgets.instances = [{ ...config.widgets.instances[0]!, id: 'c', kind: 'countdown' }]
    await show('widget', 'c')
    const name = (await screen.findByLabelText('Countdown name')) as HTMLInputElement
    for (const value of ['N', 'Ne', 'New']) fireEvent.change(name, { target: { value } })
    expect(name.value).toBe('New')
    expect(called('update_widget')).toEqual([])
    fireEvent.blur(name)
    await waitFor(() => expect(called('update_widget')).toHaveLength(1))
    expect(JSON.stringify(called('update_widget')[0])).toContain('"title":"New"')
  })

  it('renders every settings section without errors', async () => {
    await show('settings')
    const nav = await screen.findByRole('navigation', { name: 'Settings sections' })
    for (const button of nav.querySelectorAll('button')) {
      await act(async () => {
        fireEvent.click(button)
      })
      expect(screen.getByRole('heading', { level: 2, name: button.textContent! })).toBeTruthy()
    }
    expect(screen.queryByText(/stopped working/)).toBeNull()
    expect(called('report_frontend_error')).toEqual([])
  })

  it('asks before resetting', async () => {
    await show('settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Reset…' }))
    expect(called('reset_config')).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  for (const view of ['topbar', 'island', 'files']) {
    it(`renders the ${view} view`, async () => {
      await show(view)
      expect(screen.queryByText(/stopped working/)).toBeNull()
    })
  }
})
