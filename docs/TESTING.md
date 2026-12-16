# Testing

## Automated tests

```bash
npm run typecheck   # TypeScript, no emit
npm test            # Jest
npx jest src/__tests__/coverage.test.ts   # one file
```

- Jest runs in Node (`jest.config.js`) and picks up `src/**/__tests__/*.test.ts`. At build 23 there are 62 suites and 306 tests, all passing.
- The tests use the in-memory SQLite adapter and the test radio (`FakeRadio`), which speaks real Companion protocol frames. No hardware is needed.
- Areas covered include BLE selection and errors, reconnect, the command queue, contact approval and selection, groups, rooms, helpers and coverage, routes and path sheets, map download, geometry, search index and ping, onboarding, i18n, persistence across restarts, IndexedDB, desktop Bluetooth and notifications, and web Bluetooth.
- `src/__tests__/i18n.test.ts` checks that English and Danish have the same keys.

## Website checks

```bash
node scripts/verify-mapstory-coverage.cjs
```

## Manual checks

Before a TestFlight build, check on a real iPhone with a real radio:
1. Fresh install opens the setup wizard. Pairing, naming, network and "Say hello" all work.
2. Approving a discovered contact makes it appear on Home and on the map.
3. Send and receive direct and group messages, and check the delivery status.
4. Open a route sheet: pinned footer, collapse for more than 4 helpers, helper names, Show on map.
5. Map: download an area, search for a street, tap a pin, Ping, pulse rings, Contacts sheet with unlocated contacts disabled.
6. Helpers: freshness tiers and *Clear list and start fresh*.
7. Settings → Advanced: preset search and applying a preset.
8. Switch language between Danish and English.

Then run the desktop app (`npm run desktop:build`) and check that it connects over Bluetooth or USB.

TODO (Michael): list the radios and firmware versions used for hardware testing.
