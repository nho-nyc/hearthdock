import { useState } from 'react'
import { Row, Section } from '../../../components/controls'
import { Modal } from '../../../components/Modal'
import { api } from '../../../ipc/api'
import type { AppInfo } from '../../../ipc/types'
import { applyConfig, updateConfig, useConfig } from '../../../stores/config'
import { notify, notifyError } from '../../../stores/toasts'
import { LAYOUT_PRESETS } from '../presets'

export function General({ info }: { info: AppInfo | null }) {
  const { general } = useConfig()
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <>
      {!general.onboarded && (
        <div className="welcome glass">
          <h2>Welcome to Hearthdock</h2>
          <p className="muted">
            Pick a starting layout below. Hearthdock runs alongside Windows and never replaces your
            taskbar or Explorer. To close it, use “Quit Hearthdock” on the tray icon.
          </p>
          <button
            className="button primary"
            onClick={() => void updateConfig({ general: { onboarded: true } })}
          >
            Got it
          </button>
        </div>
      )}
      {info?.configWarning && <p className="warning">{info.configWarning}</p>}
      <Section title="Layout presets">
        {LAYOUT_PRESETS.map((preset) => (
          <Row key={preset.id} label={preset.name} hint={preset.hint}>
            <button
              className="button"
              onClick={() =>
                void updateConfig({ ...preset.patch, general: { onboarded: true } }).then(() =>
                  notify(`${preset.name} layout applied.`),
                )
              }
            >
              Apply
            </button>
          </Row>
        ))}
      </Section>
      <Section title="Backup">
        <Row label="Export settings" hint="Includes notes and tasks stored in widgets.">
          <button
            className="button"
            onClick={() =>
              void api
                .exportConfig()
                .then((done) => done && notify('Settings exported.'))
                .catch(notifyError)
            }
          >
            Export…
          </button>
        </Row>
        <Row
          label="Import settings"
          hint="Replaces your current settings. Only import files you trust."
        >
          <button
            className="button"
            onClick={() =>
              void api
                .importConfig()
                .then((done) => done && notify('Settings imported.'))
                .catch(notifyError)
            }
          >
            Import…
          </button>
        </Row>
        <Row label="Reset everything" hint="Restores defaults and removes widgets and pins.">
          <button className="button danger" onClick={() => setConfirmReset(true)}>
            Reset…
          </button>
        </Row>
      </Section>
      {confirmReset && (
        <Modal
          title="Reset all settings?"
          confirmLabel="Reset"
          danger
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            setConfirmReset(false)
            void applyConfig(api.resetConfig())
          }}
        >
          Widgets, notes, tasks and dock pins will be removed. Export first if you want to keep
          them.
        </Modal>
      )}
    </>
  )
}
