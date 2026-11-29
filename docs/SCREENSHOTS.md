# Screenshots

The repository has no screenshots yet. CI captures real ones from the running app on a
Windows runner, but the environment used for development could not download CI
artifacts. Nothing is mocked up in their place.

## Capturing them
1. Open the latest successful **CI** run on GitHub.
2. Download the `smoke-output` artifact: `desktop.png`, `settings.png`, `launcher.png`,
   `files-light.png`.
3. Check that each shows what it claims and contains nothing private. These come from a
   Windows Server runner, so the desktop looks different from Windows 11.
4. Add them to `docs/screenshots/` and link them from the README.

For better images, take them on Windows 11: dock with magnification, launcher search,
a widget arrangement, light mode, and the expanded activity pill. A short GIF of the dock
and pill would be a useful addition.
