# Security

## Reporting
Use **Security → Report a vulnerability** on GitHub if it is available. If it is not, open
an issue asking for a private contact, **without** technical details. Only the latest
release and `main` are supported.

## Design rules
- No administrator rights. The installer is per-user.
- The webview loads only bundled content (strict CSP) and gets no filesystem, shell or HTTP
  plugin.
- Launching accepts only application ids found by the app's own scan.
- Files commands are limited to Desktop, Documents, Downloads, Pictures, Music and Videos,
  after resolving `..` and links. The one exception is opening a shortcut inside the Windows
  Recent folder.
- Files and pins with known executable or script extensions are not run, except shortcuts
  on the Desktop (and Recent shortcuts, above).
- UNC and device paths cannot be pinned. Folder and file pins cannot be created by a
  configuration patch, only through a native dialog, Files, or a file you choose to import.
- Settings export and import paths come from native dialogs, never from the webview.
- Colours and other settings are validated before use; sizes and counts are capped.
- No auto-update and no downloaded scripts.

## Known limits
- The extension list is a deny-list, so it cannot cover every file type that can run code.
- Shortcuts (`.lnk`) opened from the Desktop or Recent can point to any program.
- A mapped network drive letter is not recognised as a network path.
- Imported settings can add local path pins. Only import files you trust.
- Settings are not encrypted. Do not keep secrets in notes.
- No independent security review has been done.

CI runs `npm audit` and `cargo audit`.
