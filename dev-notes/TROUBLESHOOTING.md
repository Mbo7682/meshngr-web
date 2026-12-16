# Troubleshooting

## For users

The website guide [meshngr.com/getting-started](https://meshngr.com/getting-started/) has user troubleshooting. In short:

- **Radio not found:** make sure the radio is on and charged, runs MeshCore Companion (Bluetooth) firmware, and that Bluetooth is on and allowed for Meshngr.
- **Messages not delivered:** put the radio higher up or near a window. Check that both radios use the same preset (default EU/UK Narrow, 869.618 MHz). After moving to a new area, use *Tell everyone I'm here* in Settings.
- **No radio at hand:** choose *Try without a radio (test radio)* to explore with sample data.

## For developers

| Problem | What to check |
|---|---|
| BLE does not work in Expo Go | BLE needs native modules. Use a dev build: `npx expo run:ios` / `npx expo run:android`. |
| Native build fails after dependency changes | Run `npm install` so `patch-package` applies `patches/`, then `npx expo prebuild --clean`. |
| GitHub Actions iOS workflow fails | Download the `ios-xcodebuild-logs-<run_id>` artifact from the run summary and check `archive.log` / `export.log`. The workflow needs Xcode 26.4 or newer (runner `macos-26`) and the `ASC_KEY_P8` secret. See the build notes kept with the app source. |
| Desktop: USB option unavailable | USB serial works in the Meshngr desktop app. Many browsers do not support Web Serial. |
| Desktop: map download fails | Desktop downloads go through the Electron main process. Check the crash log in the app data folder (`family-mesh`). |
| Offline map blank or outdated | Download the area again. Street-level detail needs the zoom-15 archive. After an app update that changes the map format, download again. |
| Address search finds nothing | Search only covers the downloaded area. Download the area again so the search index is rebuilt. |
| Tests: "worker process failed to exit gracefully" | A known Jest warning about timers. It does not mean tests failed. Check the suite summary. |
| Type errors after adding strings | Danish must have every key that English has. |
