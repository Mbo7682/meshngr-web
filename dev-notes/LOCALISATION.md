# Localisation (Danish, English, and German)

Every user-facing string exists in English and Danish. The public website also has German pages.

## Where strings live

| File | Contents |
|---|---|
| `src/i18n/en.ts` | English strings. This is the source of truth for the key structure. |
| `src/i18n/da.ts` | Danish strings, typed as the same shape as English (`MessageTree<typeof en>`), so a missing key is a type error. |
| `src/i18n/index.ts` | Language preference (`system`, `en`, `da`), persistence and the React hook |
| `src/i18n/detect.ts` | Device language for `system`: Danish if the device language is `da`, otherwise English |
| `locales/ios/en.json`, `locales/ios/da.json` | Native permission texts and display name for iOS (and Android Bluetooth/camera texts) |

## Language choice

Settings has **Language / Sprog** with System, English and Danish. The choice is stored globally (`app_language`), not per radio, and applies straight away. Dates and "last seen" texts use `en-GB` or `da-DK`. (App German strings are separate from the website.)

## Adding or changing a string

1. Add the key to `en.ts` and the Danish text to `da.ts`.
2. Use functions for values that change, for example plurals or counts.
3. Run `npm run typecheck` and `npm test`.

## Website

The website has English pages at the root of `docs/`, Danish pages under `docs/dk/`, and German pages under `docs/de/`. Keep all three in step. Keep the channel name **Mesh** and the word **Mute** untranslated on every language of the site.

## Wording

Use plain words. Say "helper" for a repeater in the user interface. Device wording ("phone", "computer") is chosen per platform in `src/platform/deviceWording.ts`.
