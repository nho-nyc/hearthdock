**Alpha.** This build passed automated tests and a launch test on a GitHub Windows runner.
It has **not** been used by hand on a Windows 10 or 11 desktop. Expect rough edges.

Not verified on real hardware: volume control, the audio visualizer, media controls,
battery readings, multiple monitors and DPI scaling. Dragging, resizing, magnification,
auto-hide, the global shortcut, the tray menu, file dialogs and autostart have not been
exercised by the automated tests on Windows.

**Install:** download the `-setup.exe`, check it against `SHA256SUMS.txt`, and run it. It
installs for the current user. The installer is not code-signed, so SmartScreen will warn
you. If WebView2 is missing, the installer downloads it from Microsoft.

**Quit:** tray icon → *Quit Hearthdock*.

See the [README](https://github.com/nho-nyc/hearthdock#readme) and
[testing status](https://github.com/nho-nyc/hearthdock/blob/main/docs/TESTING.md).
