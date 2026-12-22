# Offline game

The project includes the MediaPipe runtime, WebAssembly files, camera models,
and all game assets. Copy the entire project folder, including `vendor/`, to
the computer. No internet connection is needed to play.

## Start the game

- macOS: double-click `start_offline.command`.
- Windows: double-click `start_offline.bat`.

Python 3 must be installed. The launcher starts a local server and opens the
game in the default browser. Keep the terminal window open while playing; use
Ctrl+C in that window to stop the server. Allow camera access when the browser
asks; if access was previously blocked, change the browser's camera permission
for `localhost` and reload the page.

The game must be served from localhost for browser camera permissions. Opening
`index.html` directly as a `file://` URL may prevent camera access.

## Use the hosted website offline

The website also saves all pages, scripts, styles, images, audio, fonts, and
camera models in the browser's offline cache. Open the hosted website while
online and wait for its first offline-cache download to finish before
disconnecting. The current download is about 220 MB. Later visits can load the
site without an internet connection.

When adding or removing site assets, run `python3 generate_offline_manifest.py`,
include the updated `offline-assets.json`, and bump `CACHE_NAME` in
`service-worker.js` so browsers download the updated cache.
