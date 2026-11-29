# Tasks

"Completed" means implemented and covered by the checks named. For what has not been
exercised on Windows, see [docs/TESTING.md](docs/TESTING.md).

## Completed
- Foundation: windows, design tokens, themes, validated persistence, IPC, logging
  (core tests, smoke test)
- Application discovery, icons, launching, running-window detection (Windows tests)
- CPU, memory, disk and network sampling (core tests)
- Views for dock, launcher, widgets, top bar, pill, files and settings (mocked UI tests
  and Windows load check)
- Spectrum analysis, path restrictions, file search (core tests)
- CI: checks, audits, Windows build, installer, smoke test
- Documentation and community files

## In progress (implemented, needs verification by hand)
- Dock interaction: reordering, magnification, auto-hide, positioning
- Widget dragging, resizing and position persistence
- Launcher global shortcut, tray, native dialogs, autostart
- Volume, media controls, battery, audio visualizer (needs real hardware)
- Multi-monitor and DPI behaviour

## Pending
- Reduce memory use per window
- Hide panels over full-screen apps
- Review CI screenshots and add them to the README
- The rest of [docs/ROADMAP.md](docs/ROADMAP.md)

## Blocked
- Screenshots in the repository: the development environment could not download CI
  artifacts ([docs/SCREENSHOTS.md](docs/SCREENSHOTS.md))
- Publishing `v0.1.0-alpha.1`: pushing a tag from the development environment was refused
  (HTTP 403). A maintainer can run `git tag -a v0.1.0-alpha.1 -m "0.1.0-alpha.1"` on `main`
  and `git push origin v0.1.0-alpha.1`; the Release workflow then builds, tests and
  publishes a pre-release. That workflow has not run yet
- Repository topics: setting them was refused (HTTP 403)
- Code signing: no certificate
