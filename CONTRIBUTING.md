# Contributing

1. Open an issue first for anything large.
2. Branch from `main` and keep each change focused.
3. Add a test for behaviour changes. Put logic where it can be tested: `hearth-core` or a
   feature's `model.ts`.
4. Run the checks listed in the README. CI must pass.
5. Windows API calls belong in `src-tauri/platform`. Every `unsafe` block should say why it
   is sound.
6. Treat every IPC argument as untrusted.
7. In the pull request, say what you tested by hand and on which Windows version.

If you change the configuration schema, refresh the shared fixture with
`UPDATE_FIXTURES=1 cargo test -p hearth-core` and update `src/ipc/types.ts`.

Do not add code or artwork you do not have the right to license under MIT, and do not copy
other products' designs or branding.
