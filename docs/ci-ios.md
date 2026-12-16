# iOS TestFlight & macOS Desktop CI

The `.github/workflows/ios-testflight.yml` workflow (**Builds**) runs manually (`workflow_dispatch`) with a `target` input (`desktop`, `ios`, or `both`, defaulting to `desktop` so a careless click never uploads to TestFlight).

- **`desktop-macos`** (`target=desktop` or `both`): builds an unsigned `arm64` macOS Electron app (`Meshngr.app` zipped in `desktop/release/`) on `macos-15` with `CSC_IDENTITY_AUTO_DISCOVERY=false`, and uploads it as `meshngr-desktop-macos-<short_sha>` (30 days retention). Future Developer ID signing/notarization must use **Michael's personal Apple Developer team `8RNSYLW2VB` only**, never `4398ZH4F3J`.
- **`build-and-upload`** (`target=ios` or `both`): builds the iOS app on `macos-26` and uploads it directly to TestFlight using App Store Connect API key authentication for **Michael's personal Apple Developer team `8RNSYLW2VB` only**, never the Monjasa Holding AS team `4398ZH4F3J`. It does not need Michael's Mac.

## What the workflow does

1. Checks that the `ASC_KEY_P8` secret is set and that `APPLE_TEAM_ID` is `8RNSYLW2VB`.
2. Checks out the chosen ref and checks that `ci/ExportOptions.plist` uses team `8RNSYLW2VB`, method `app-store-connect` and destination `upload`.
3. Selects the newest stable Xcode on the runner and stops if it is older than 26.4 (the minimum for Expo SDK 58). The job runs on `macos-26`, which ships Xcode 26.4 and newer; `macos-15` only has up to Xcode 26.3.
4. Sets up Node.js 22 with the npm cache and runs `npm ci` (this also applies `patches/` through `patch-package`).
5. Works out the build number: the `build_number` input if given, otherwise `ios.buildNumber` from `app.config.ts` of the checked-out ref.
6. Runs `npx expo prebuild --platform ios --no-install`, restores the CocoaPods cache and runs `pod install`.
7. Finds the generated `ios/*.xcworkspace` and its shared scheme (currently `Meshngr`), so a future rename of the app cannot break the workflow.
8. Writes the build number into `CFBundleVersion` in the generated `Info.plist`. Expo writes it there as a fixed value, so passing `CURRENT_PROJECT_VERSION` alone would not change it.
9. Writes the App Store Connect API key from `ASC_KEY_P8` to a temporary file with permissions `600`. The key is never printed.
10. Archives with `xcodebuild` using automatic signing, team `8RNSYLW2VB`, `-allowProvisioningUpdates` and the API key flags (`-authenticationKeyPath`, `-authenticationKeyID`, `-authenticationKeyIssuerID`). It then checks that the archive has the expected `CFBundleVersion`.
11. Exports with `ci/ExportOptions.plist`, which uploads the build to App Store Connect / TestFlight.
12. Deletes the API key file, even if an earlier step failed. If the run failed, the xcodebuild logs are uploaded as the artifact `ios-xcodebuild-logs-<run_id>`.
13. Prints the uploaded build number in the log and in the run summary.

## 1. The `ASC_KEY_P8` repository secret

The secret `ASC_KEY_P8` holds the raw contents of `AuthKey_S26ZR77DVR.p8`. It was added on 2026-12-14. To replace it:

### Option A: GitHub UI

1. Open **Settings > Secrets and variables > Actions** in the repository.
2. Add or update the secret named `ASC_KEY_P8`.
3. Paste the full contents of `AuthKey_S26ZR77DVR.p8` (including the `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----` lines) into **Secret**.

### Option B: GitHub CLI

```bash
gh secret set ASC_KEY_P8 < ~/.appstoreconnect/private_keys/AuthKey_S26ZR77DVR.p8
```

Never commit or print the key.

## 2. Run the workflow

Only start a run when Michael has said "build" or "go".

The build number must be higher than any build already uploaded for version 1.0.0. By default the workflow uses `ios.buildNumber` from `app.config.ts`, the same number the local Mac builds use. If that number is already on TestFlight, bump it in `app.config.ts` first (commit "Build N") or pass `build_number`.

### Option A: GitHub UI

1. Open the **Actions** tab and select **iOS TestFlight**.
2. Click **Run workflow**.
3. Optionally change:
   - **ref**: branch, tag, or commit SHA to build (defaults to `cursor/electron-desktop-df23`).
   - **build_number**: explicit `CFBundleVersion` override (leave blank to use `ios.buildNumber` from `app.config.ts`).
4. Click **Run workflow**.

### Option B: GitHub CLI

Desktop macOS build only (unsigned `arm64` artifact, no TestFlight upload):

```bash
gh workflow run ios-testflight.yml \
  -f target=desktop \
  -f ref=cursor/electron-desktop-df23
```

iOS TestFlight build:

```bash
gh workflow run ios-testflight.yml \
  -f target=ios \
  -f ref=cursor/electron-desktop-df23
```

To specify a custom iOS build number:

```bash
gh workflow run ios-testflight.yml \
  -f target=ios \
  -f ref=cursor/electron-desktop-df23 \
  -f build_number=25
```

If a build fails, download the `ios-xcodebuild-logs-<run_id>` artifact from the workflow run summary to inspect `archive.log` and `export.log`.
