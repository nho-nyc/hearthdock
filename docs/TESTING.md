# Testing

## How to read this
**Automated** means a test or CI step exercised it. A window "loading" means its view
rendered and called back into Rust without logging a UI error. It does **not** mean
someone looked at it or clicked it. Nobody has used the app by hand on Windows.

Evidence below: [CI run 46324259853](https://github.com/nho-nyc/hearthdock/actions/runs/46324259853)
(2026-11-30, commit `e441ef2`, GitHub `windows-latest`, a Windows Server virtual machine).

## Automated suites
| Suite | Result | Covers |
| --- | --- | --- |
| `hearth-core` | 30 passed on Windows, 31 on Linux (one symlink test is Unix-only) | Config validation, atomic storage and recovery, path rules, listing and search limits, spectrum, geometry, app tidying, system sampling |
| `hearth-platform` | 6 passed on Windows | See below |
| Frontend (Vitest) | 36 passed on Linux | Search ranking, dock, pill states, widgets, layouts, schema contract, and views rendered against a **mocked** backend |
| Static checks | passed | Prettier, ESLint, TypeScript, rustfmt, Clippy `-D warnings` on Windows |
| `npm audit` | 0 vulnerabilities | |
| `cargo audit` | passed with 6 warnings (5 unmaintained, 1 unsound: `chrono`, `proc-macro-error`, `glib`, `zbus_names`, `zvariant`, `zvariant_derive`) | `cargo tree --target x86_64-pc-windows-msvc` lists none of them in the Windows build |

## Windows integration results
| Check | Result |
| --- | --- |
| App discovery | 127 apps in 69 ms |
| Icon extraction | 15 of 15 sampled rendered as PNG |
| Launching | Launched Notepad and then found its window in the running list |
| Network status | Returned "internet" (checked in the first Windows run) |
| Battery | Returned "no battery". **Real battery not tested** |
| Media session | Returned "no session". **Playback and controls not tested** |
| Volume | Returned "no audio device". **Not tested** |
| Loopback capture | Returned "no audio device" cleanly. **Capture not tested** |

## End-to-end smoke test (`scripts/smoke.ps1`)
Launches the release build with a throwaway profile. All four scenarios passed: every
expected window loaded and no UI errors were logged.

| Scenario | Windows loaded |
| --- | --- |
| desktop | dock, top bar, activity pill, all 9 widget types |
| settings | dock, pill, settings (General section only on Windows) |
| launcher | dock, pill, launcher |
| files (light mode) | dock, pill, files |

CI also saves screenshots as artifacts. **They have not been reviewed.**

## Performance
### Measured (same run, one sample each)
| Scenario | Processes | Private memory | Working set (summed) | CPU, % of one core over 3 s |
| --- | --- | --- | --- | --- |
| Dock, pill, top bar, 9 widgets | 18 | 469 MB | 1,096 MB | 2.1 |
| Dock, pill, settings | 9 | 169 MB | 457 MB | 2.1 |
| Dock, pill, launcher | 9 | 198 MB | 491 MB | 1.6 |
| Dock, pill, files | 9 | 171 MB | 459 MB | 2.6 |

The totals include the WebView2 processes. Summed working set counts shared pages once per
process, so it overstates real use.

**Memory is the main weakness.** The numbers suggest each additional widget window is
expensive, though per-window cost has not been isolated.

Time from process start until the dock reported ready: 8.1 s in the first launch on the
fresh runner (with 12 windows), then 0.88–0.92 s in the three later launches (3 windows).
These differ in both warmth and window count, so they are not comparable with each other.

Build output: `hearthdock.exe` 11.20 MB; installer 2.73 MB (without the WebView2 runtime).

### Plan (not yet done)
1. On Windows 11 hardware, record cold and warm start over 10 runs.
2. Measure private memory with 0, 1, 4, 8 and 12 widgets to find the cost per window.
3. Record CPU over 5 minutes: idle, with the system widget, and with the visualizer at
   30 and 60 fps while playing audio.
4. Leave it running for 24 hours and track memory and handle counts.
5. Time the first launcher opening with 100+ apps while icons load.

## Manual checklist (not yet performed)
- [ ] Dock: click, focus a running app, drag to reorder, magnification, auto-hide, all
      four edges, menus not clipped, no flicker when it resizes on hover
- [ ] Launcher: `Alt+Space`, typing, keyboard, closes on focus loss
- [ ] Widgets: drag, resize, lock, restart and check positions, Win+D, notes persist
- [ ] Top bar: volume slider, quick settings
- [ ] Pill: expand on hover, timers, focus, charger notices
- [ ] Media controls with a browser and a music player
- [ ] Visualizer with audio, changing output device
- [ ] Files: browse, search, preview, open, Show in Explorer, pin, redirected folders
- [ ] Tray, second launch, autostart on and off, export, import, reset
- [ ] Install, upgrade, uninstall; SmartScreen; a machine without WebView2
- [ ] 125%, 150% and mixed scaling; two monitors; unplugging one
- [ ] Full-screen video and games
- [ ] Keyboard-only and screen reader use
