# Technical decisions

| Decision | Why | Cost |
| --- | --- | --- |
| Tauri 2 + Rust + React + TypeScript + Vite | Uses the system WebView2, so the installer is a few MB; Rust has first-party `windows` bindings; the UI is quick to iterate on | WebView2 memory per window is higher than a native UI. WinUI 3 would use less but would mean building the design system and widgets in XAML |
| Not Tauri 3 | Only alpha releases existed | Upgrade later |
| Apps from `shell:AppsFolder` | One list covering desktop and Store apps, with names, icons and a launch id | No Start Menu folder structure, so categories are keyword heuristics that users can override |
| Running state from `EnumWindows` + AppUserModelID/exe path | Supported APIs, no elevation | Some apps cannot be matched; elevated processes cannot be inspected |
| No window previews | DWM thumbnails need native child surfaces over the webview; not done, and not faked | Missing feature |
| Media via `GlobalSystemMediaTransportControlsSessionManager` | The same data Windows shows in its media flyout | Only players that publish a session appear |
| WASAPI loopback written directly | No extra audio dependency; never opens a capture (microphone) device | Stops if the output device changes, until the widget is reopened |
| `sysinfo` for CPU, memory, disk, network | Maintained, no elevation, testable on Linux | |
| Polling instead of event subscriptions | Simple, bounded, stops when hidden | Up to ~2.5 s lag for media and running apps |
| JSON file, not a database | Small data, human-readable, easy export | 64 KB cap per widget |
| No AppBar reservation for the top bar | Keeps the first release unable to leave screen space stuck | The bar can cover title bars; it is off by default |
| Own notices only | Reading other apps' notifications needs package identity and user consent | Not a notification centre |
| Rust pinned to 1.97.0 in CI; actions pinned by commit | Reproducible builds | Manual updates |
| `tauri` 2.12 with `@tauri-apps/api` ~2.12 | The Tauri CLI requires matching minor versions, and Cargo resolved 2.12 | Revisit on upgrade |
