# Build and release

All commands run from the repository root unless stated otherwise. They are the scripts in `package.json`.

```bash
npm install
npm run typecheck
npm test
```

## Apple signing rule

iOS signing and TestFlight uploads use **only Michael's personal Apple Developer team `8RNSYLW2VB`**. Never use the Monjasa Holding AS team `4398ZH4F3J`. `app.config.ts` defaults `APPLE_TEAM_ID` to `8RNSYLW2VB`, and `ci/ExportOptions.plist` sets `teamID` to `8RNSYLW2VB`. Never commit signing keys or provisioning profiles (`.p8`, `.p12`, `.mobileprovision` are git-ignored).

Current iOS identity: version `1.0.0`, build number in `app.config.ts` (`ios.buildNumber`, `24` at the time of writing), bundle ID `Com.familymesh.companion` (capital C, as registered in App Store Connect).

## iOS / TestFlight

The native project is generated, not committed:

```bash
npx expo prebuild --platform ios
npm run ios          # run on a simulator or device
```

### Local archive on the Mac (current flow)

Builds are archived and uploaded from Michael's Mac. After the rename to Meshngr, the generated workspace and scheme are `Meshngr` (`ios/Meshngr.xcworkspace`, scheme `Meshngr`). In outline:

1. Bump `ios.buildNumber` in `app.config.ts`, commit as "Build N" and push.
2. On the Mac: pull, run `npm install`, then `npx expo prebuild --platform ios`.
3. Archive with `xcodebuild` using `-workspace ios/Meshngr.xcworkspace -scheme Meshngr`, team `8RNSYLW2VB`, Release configuration.
4. Export and upload with `-exportArchive` and `ci/ExportOptions.plist` (method `app-store-connect`, destination `upload`), authenticated with the App Store Connect API key.
5. Check processing in App Store Connect / TestFlight.

TODO (Michael): the exact local script lives outside the repo (`/tmp/build2.sh` on the Mac). Decide whether to add a maintained script under `scripts/` or `ci/`.

### GitHub Actions

The *Builds* workflow (`.github/workflows/ios-testflight.yml`, manual trigger with `target` = `desktop` [default], `ios`, or `both`) supports both macOS desktop builds (unsigned `arm64` artifact on `macos-15`, uploaded as `meshngr-desktop-macos-<short_sha>` for 30 days) and iOS TestFlight uploads on `macos-26`. It is described in [ci-ios.md](ci-ios.md). For iOS, it runs `expo prebuild`, finds the generated `ios/*.xcworkspace` and scheme (currently `Meshngr`), sets `CFBundleVersion` in the generated `Info.plist`, archives with automatic signing for team `8RNSYLW2VB` using the App Store Connect API key, and uploads with `ci/ExportOptions.plist`. The build number is the `build_number` input if given, otherwise `ios.buildNumber` from `app.config.ts`. Only start an `ios` or `both` run when Michael has said "build" or "go", and make sure the build number is higher than any build already on TestFlight.

### EAS

`eas.json` has `development`, `preview` and `production` profiles, but they still contain placeholders (`REPLACE_WITH_PERSONAL_APPLE_TEAM_ID`, `REPLACE_WITH_PERSONAL_APPLE_ID`, `REPLACE_WITH_ASC_APP_ID`). EAS is not part of the current release flow.

### App Store screenshots

Danish and English App Store screenshots are in `appstore-screens-da/` and `appstore-screens-en/`.

## Android

```bash
npx expo prebuild --platform android
npm run android
```

Package `com.familymesh.companion`. The `eas.json` `preview` profile builds an APK and `production` builds an app bundle. TODO (Michael): Android signing, distribution channel and whether Android is released at all.

## Desktop (Electron)

```bash
npm run desktop:dev      # Expo web on http://127.0.0.1:8082 plus Electron
npm run desktop:compile  # compile desktop/src to desktop/dist
npm run desktop:build    # export:web + desktop:compile + electron-builder --mac (arm64) → desktop/release/
```

- `desktop:build` sets `CSC_IDENTITY_AUTO_DISCOVERY=false`, so the macOS app is **unsigned / ad hoc**. `desktop/electron-builder.yml` notes that later signing must use a Developer ID from the personal team `8RNSYLW2VB`. TODO (Michael): decide on the signing identity for distribution. The memory notes mention the Monjasa Holding AS team for Developer ID, which conflicts with the rule in the builder config.
- Windows (NSIS x64) and Linux (AppImage x64) targets are configured, but no npm script builds them. TODO (Michael): whether they are supported.
- The app data folder is still named `family-mesh`.

## Web

```bash
npm run web          # dev server
npm run export:web   # static export to dist/
```

Web Bluetooth works only in browsers that support it.

## Website (meshngr.com)

GitHub Pages serves the `docs/` folder of the branch `cursor/electron-desktop-df23`. The custom domain is set in `docs/CNAME`. Pages: home (`docs/index.html`, Danish `docs/dk/`), getting started, support, privacy. Add `?v=` cache-busting to changed assets. `node scripts/verify-mapstory-coverage.cjs` checks the Map Story animation. The website screenshots are in `docs/assets/screens/{en,da}/`.

## Offline map data

The *Publish Denmark map* workflow now belongs in the public [meshngr-maps](https://github.com/Mbo7682/meshngr-maps) repository (it is staged there in `pending/` until it is activated). A copy remains here as `.github/workflows/publish-denmark-map.yml` while installed builds that still use the old address need it. It runs monthly and on demand. It extracts Denmark, southern Sweden and northern Germany (zoom 0–15) from the latest Protomaps daily build and publishes it to the `maps-latest` release with a `manifest.json`. The app reads that manifest from `meshngr-maps` (`MAPS_MANIFEST_URL` in `src/map/constants.ts`). Builds up to and including build 36 still read the old `maps-latest` release in this repository, so keep that release until those installs are gone.
