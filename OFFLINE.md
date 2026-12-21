# Offline game

The offline bundle includes the MediaPipe runtime, WebAssembly files, and
camera models (about 70 MB). Copy the entire project folder, including
`vendor/`, to the computer. No internet connection is needed to play.

## Start the game

- macOS: double-click `start_offline.command`.
- Windows: double-click `start_offline.bat`.

Python 3 must be installed. The launcher starts a local server and opens the
game in the default browser. Keep the terminal window open while playing; use
Ctrl+C in that window to stop the server. Allow camera access when the browser
asks.

The game must be served from localhost for browser camera permissions. Opening
`index.html` directly as a `file://` URL may prevent camera access.
