<p align="center"><img src="assets/logo.svg" alt="Hearthdock icon" width="96"></p>

# Hearthdock

An open-source desktop companion for Windows: a dock, an app launcher, desktop widgets,
an optional top bar and a small activity pill. It runs alongside Windows. It does not
replace Explorer or the taskbar.

> **Status: alpha.** CI builds the app on Windows, tests parts of its Windows integration
> and checks that its windows load. It has not yet been used by hand on a Windows desktop.
> See [what is verified](docs/TESTING.md).

## Features
- **Dock** — pinned apps, folders and files; running indicators; drag to reorder;
  magnification; auto-hide; any screen edge; choice of monitor
- **Launcher** — desktop and Store apps, search as you type, favorites, recents,
  categories, keyboard control, `Alt+Space` by default
- **Widgets** — clock, calendar, system monitor, battery, notes, to-do, countdown, now
  playing, audio visualizer; move, resize, lock, restyle; saved layouts
- **Top bar** (off by default) — clock, date, now playing, network, volume, battery
- **Activity pill** — media controls, timers, focus sessions, countdown and battery notices
- **Files** — standard folders, recent items, name search, text preview; read-only
- **Personalisation** — five themes, dark/light/system, custom accent, transparency,
  animation strength, layout presets, import/export
- **Visualizer** — bars, wave, circular, minimal and spectrum styles

### Not included
Window previews; reading other apps' notifications; image previews; reserving screen
space for the top bar; automatically hiding panels over full-screen apps; a dock on
several monitors at once; translations.

## Screenshots
None yet; see [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md).

## Requirements
Windows 10 (1809 or later) or Windows 11, x64, with the
[WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/). These are
the intended targets; only a Windows Server CI runner has run the app so far.

## Download and install
Get the installer from [Releases](https://github.com/nho-nyc/hearthdock/releases), if one
is listed, and check it against `SHA256SUMS.txt`. It installs for the current user
without administrator rights. It is not code-signed, so SmartScreen will warn you. If
WebView2 is missing, the installer downloads it from Microsoft.

Without a release, download the `hearthdock-installer` artifact from a successful CI run
(requires a GitHub account), or build it yourself.

To quit, use the tray icon → **Quit Hearthdock**. To uninstall, use Windows Settings →
Apps. Turn off *Start when I sign in* first if you enabled it.

## Develop and build (Windows)
Prerequisites: Node.js 22, Rust 1.97 (MSVC toolchain), Microsoft C++ Build Tools and
WebView2.

```powershell
npm ci
npm run tauri dev      # run with hot reload
npm run tauri build    # installer in src-tauri\target\release\bundle\nsis
```

Checks:

```powershell
npm run format:check; npm run lint; npm test; npm run build
cargo fmt --all --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --locked --workspace --all-targets --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo test --locked -p hearth-core -p hearth-platform --manifest-path src-tauri/Cargo.toml -- --test-threads=1
```

The Windows integration tests open Notepad.

On Linux you can work on the UI and `hearth-core`, and compile the app shell (needs the
Tauri system libraries). Windows features are stubbed there.

## Architecture
A React UI per window, a Rust app that owns configuration and windows, a pure `hearth-core`
crate and a `hearth-platform` crate for Windows APIs. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/TECHNICAL_DECISIONS.md](docs/TECHNICAL_DECISIONS.md).

## Privacy
- No telemetry, accounts or analytics. Hearthdock's own code makes no network requests.
  WebView2 is a Microsoft component with its own update and data behaviour, and the
  installer may download it.
- Settings, notes and tasks are stored unencrypted in
  `%APPDATA%\io.github.nho-nyc.hearthdock\config.json`. Exports include them.
- Logs stay on your PC. They record window events and errors, and error messages may
  include names or paths.
- The visualizer reads the audio your PC **plays** (WASAPI loopback), only while a
  visualizer is on screen. It keeps the latest 2,048 samples in memory to draw them. Audio
  is never written to disk or sent anywhere, and the microphone is never opened.
- Window titles and media details are read to draw the dock and media controls.
- Startup is off until you enable it. It uses your account's `Run` registry key.

## Troubleshooting
| Problem | Try |
| --- | --- |
| `Alt+Space` does nothing | Another app may own it. Settings → Launcher shows the error and offers other shortcuts |
| An app is missing | Press **Rescan** in the launcher. Only apps listed in the Windows Applications folder appear |
| No running dot | Some apps cannot be matched to their window, especially elevated ones |
| Widgets disappear | They sit behind other windows. Win+D may also hide them |
| A widget is off screen | Settings → Widgets → **Bring back** |
| Top bar covers a title bar | Move it to the bottom or turn it off |
| Visualizer is flat or unavailable | Check there is an output device. After switching devices, hide and show the widget |
| No media shown | The player must publish a Windows media session |
| Settings were reset | A damaged file is kept as `config.json.corrupt` next to the settings |

Settings → About → **Open log folder** shows the logs.

## Roadmap, contributing, license
[Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md) ·
[Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

Hearthdock is an independent project. It was inspired by the idea behind Familiar and is
not affiliated with it.
