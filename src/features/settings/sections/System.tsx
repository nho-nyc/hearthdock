// Visualizer, performance, startup and about.
import { useEffect, useState } from 'react'
import { Row, Section, Select, Toggle } from '../../../components/controls'
import { api } from '../../../ipc/api'
import type { AppInfo, Config } from '../../../ipc/types'
import { updateConfig, useConfig } from '../../../stores/config'
import { notifyError } from '../../../stores/toasts'
import { Slider } from './Slider'

export function PerformanceSettings() {
  const { performance, visualizer } = useConfig()
  const set = (patch: Partial<Config['performance']>) => void updateConfig({ performance: patch })
  const setVisual = (patch: Partial<Config['visualizer']>) =>
    void updateConfig({ visualizer: patch })
  return (
    <>
      <Section title="Performance">
        <Row label="System monitor interval">
          <Slider
            label="System monitor interval"
            value={performance.monitorIntervalMs}
            min={1000}
            max={10000}
            step={500}
            format={(v) => `${v / 1000} s`}
            onCommit={(monitorIntervalMs) => set({ monitorIntervalMs })}
          />
        </Row>
        <Row label="Visualizer frame rate">
          <Slider
            label="Visualizer frame rate"
            value={performance.visualizerFps}
            min={10}
            max={60}
            step={5}
            format={(v) => `${v} fps`}
            onCommit={(visualizerFps) => set({ visualizerFps })}
          />
        </Row>
        <Row label="Pause visualizer on battery">
          <Toggle
            label="Pause visualizer on battery"
            checked={performance.pauseVisualizerOnBattery}
            onChange={(pauseVisualizerOnBattery) => set({ pauseVisualizerOnBattery })}
          />
        </Row>
      </Section>
      <Section title="Audio visualizer">
        <Row
          label="Style"
          hint="Add the Visualizer widget to see it. It reads what your PC plays, never the microphone, and saves nothing."
        >
          <Select
            label="Visualizer style"
            value={visualizer.mode}
            options={[
              ['bars', 'Bars'],
              ['wave', 'Wave'],
              ['circular', 'Circular'],
              ['minimal', 'Minimal'],
              ['spectrum', 'Spectrum'],
            ]}
            onChange={(mode) => setVisual({ mode })}
          />
        </Row>
        <Row label="Sensitivity">
          <Slider
            label="Sensitivity"
            value={visualizer.sensitivity}
            min={0.2}
            max={4}
            step={0.1}
            format={(v) => `${v.toFixed(1)}×`}
            onCommit={(sensitivity) => setVisual({ sensitivity })}
          />
        </Row>
        <Row label="Smoothing">
          <Slider
            label="Smoothing"
            value={visualizer.smoothing}
            min={0}
            max={0.95}
            step={0.05}
            format={(v) => `${Math.round(v * 100)}%`}
            onCommit={(smoothing) => setVisual({ smoothing })}
          />
        </Row>
        <Row label="Bands">
          <Slider
            label="Bands"
            value={visualizer.barCount}
            min={8}
            max={64}
            step={4}
            onCommit={(barCount) => setVisual({ barCount })}
          />
        </Row>
        <Row label="Colour" hint="Off follows the accent colour.">
          <Toggle
            label="Custom visualizer colour"
            checked={visualizer.color !== ''}
            onChange={(on) => setVisual({ color: on ? '#3fb6d9' : '' })}
          />
          {visualizer.color !== '' && (
            <input
              type="color"
              aria-label="Visualizer colour"
              value={visualizer.color}
              onChange={(e) => setVisual({ color: e.target.value })}
            />
          )}
        </Row>
      </Section>
    </>
  )
}

export function StartupSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  useEffect(() => {
    api.getAutostart().then(setEnabled).catch(notifyError)
  }, [])
  return (
    <Section title="Startup">
      <Row
        label="Start Hearthdock when I sign in"
        hint="Adds an entry for your account only (HKCU Run key). Off by default; turning it off removes the entry."
      >
        <Toggle
          label="Start when I sign in"
          disabled={enabled === null}
          checked={enabled === true}
          onChange={(next) =>
            void api.setAutostart(next).then(api.getAutostart).then(setEnabled).catch(notifyError)
          }
        />
      </Row>
      <Row label="Windows startup apps">
        <button
          className="button"
          onClick={() => void api.openWindowsSettings('startup').catch(notifyError)}
        >
          Open Windows settings
        </button>
      </Row>
    </Section>
  )
}

export function About({ info }: { info: AppInfo | null }) {
  return (
    <>
      <Section title="About Hearthdock">
        <Row label="Version">
          <span>{info?.version ?? '…'}</span>
        </Row>
        <Row label="License">
          <span>MIT</span>
        </Row>
        <Row label="Settings folder" hint={info?.configDir}>
          <button className="button" onClick={() => void api.openLogFolder().catch(notifyError)}>
            Open log folder
          </button>
        </Row>
        <Row label="Quit" hint="Closes every Hearthdock window. Your other apps stay open.">
          <button className="button danger" onClick={() => void api.quit()}>
            Quit Hearthdock
          </button>
        </Row>
      </Section>
      <p className="muted small">
        No telemetry, accounts or analytics. Hearthdock’s own code makes no network requests.
      </p>
    </>
  )
}
