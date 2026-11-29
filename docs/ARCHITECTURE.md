# Architecture

```text
React views (one per window)  ──invoke / events──▶  Tauri app (src-tauri/src)
                                                      │            │
                                           hearth-core (pure)   hearth-platform (Win32/WinRT)
```

## Layout
| Path | Contents |
| --- | --- |
| `src/features/*` | One folder per feature; logic (`model.ts`, `search.ts`) kept apart from views |
| `src/ipc` | The only code that calls the backend, plus the shared types |
| `src/styles`, `src/components` | Design tokens and reusable controls |
| `src-tauri/core` | Config schema and storage, path rules, file listing and search, spectrum analysis, system sampling, window geometry |
| `src-tauri/platform` | App discovery, icons, launching, window list, power, network, volume, media sessions, loopback capture. A stub is compiled on other systems |
| `src-tauri/src` | Window lifecycle, IPC commands, tray, global shortcut, visualizer service, smoke test |

## Windows
| Label | When it exists | Behaviour |
| --- | --- | --- |
| `dock`, `topbar`, `island` | When enabled | Transparent, always on top, sized to content |
| `widget-<id>` | One per visible widget (max 12) | Transparent, always at the bottom of the z-order, draggable and resizable |
| `launcher` | Created on first use | Hidden when it loses focus |
| `settings`, `files` | Created on demand | Destroyed on close |

All windows share one WebView2 browser process group. Each still has its own renderer
cost, so every widget adds memory. A single full-screen widget layer was rejected because
its transparent area would intercept clicks meant for the desktop.

## State
Rust owns the configuration. Views send a JSON merge patch (or a per-widget patch); Rust
validates and clamps it, saves it (debounced, atomic, with a backup) and broadcasts
`config-changed`. A single worker thread then reconciles windows with the new config,
which also avoids creating windows inside WebView2 event handlers.

## Background work
- Nothing polls from the backend. Views poll only what they display, pause while hidden,
  and never overlap requests. System samples are shared for 900 ms.
- Audio capture runs only while a visualizer is subscribed.
- Application discovery runs on its own thread.

## Trust boundaries
The webview is treated as untrusted. See [SECURITY.md](../SECURITY.md) for the rules the
commands enforce. CSP allows only bundled content; no filesystem, shell or HTTP plugin is
exposed to the webview.

## Adding a widget
1. Add a component in `src/features/widgets/items/`.
2. Register it in `src/features/widgets/registry.ts`.
3. Add its kind to `WIDGET_KINDS` in `core/src/config.rs` (and update the array length),
   to `WidgetKind` in `src/ipc/types.ts`, and give it a default size in
   `commands/config.rs`.

A test fails if the TypeScript and Rust lists differ. Each widget body is wrapped in an
error boundary.
