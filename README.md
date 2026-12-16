# Meshngr website

This repository holds the public website for **Meshngr** at [meshngr.com](https://meshngr.com).

Meshngr is a messaging and map app for MeshCore radios. It talks to a nearby radio over Bluetooth or USB, so people can keep in touch and see each other on a map without mobile coverage.

## What is on the site

| Language | Address | Pages |
| --- | --- | --- |
| English | `/` | Home, Getting started (`/getting-started/`), Support (`/support/`), Privacy (`/privacy/`) |
| Danish | `/dk/` | Forside, Kom i gang (`/dk/kom-i-gang/`), Support (`/dk/support/`), Privatliv (`/dk/privatliv/`) |
| German | `/de/` | Startseite, Erste Schritte (`/de/erste-schritte/`), Support (`/de/support/`), Datenschutz (`/de/datenschutz/`) |

Everything is plain static HTML, CSS and a little JavaScript. There is no build step.

## Repository layout

```
docs/            the published site (GitHub Pages serves this folder)
  index.html     English home page
  dk/            Danish pages
  de/            German pages
  assets/        images, icons, styles, scripts
  sitemap.xml, robots.txt, 404.html
README.md        this file
```

## How it is published

GitHub Pages publishes the `docs/` folder on the `main` branch. Every push to `main` updates the site within a minute or two.

Preview address: <https://mbo7682.github.io/meshngr-web/>

The pages use paths from the site root (for example `/assets/site.css`), so the preview address above shows the text but not the styling or images. The site renders fully once it is served from a root domain such as meshngr.com.

## Custom domain (not moved yet)

**meshngr.com has not been moved to this repository yet.** It is still served from the original project repository. This repository intentionally has no `docs/CNAME` file, so publishing it does not claim the domain.

To move the domain later:

1. In the old repository, remove the custom domain under Settings, Pages.
2. Add `docs/CNAME` here containing `meshngr.com`, push, and set the custom domain under Settings, Pages in this repository.
3. Tick "Enforce HTTPS" once the certificate is issued. DNS records stay as they are, because they already point at GitHub Pages.

## Internal notes that are also published

`docs/` also contains technical notes carried over from the app project (`ARCHITECTURE.md`, `BUILD_AND_RELEASE.md`, `COMPANION_PROTOCOL.md`, `PRIVACY_AND_SECURITY.md`, `TESTING.md` and others). They are served on the public site as plain files. Once the app repository is private they are intended to live only there and be removed from this repository.

## Related repositories

- [meshngr-maps](https://github.com/Mbo7682/meshngr-maps): the offline map downloads the app uses.
- The app itself is developed in a private repository.

## Support and bug reports

- For support, email [support@meshngr.com](mailto:support@meshngr.com).
- Public bug reports about the website or the app are welcome as [GitHub issues](https://github.com/Mbo7682/meshngr-web/issues) in this repository.

Please do not put personal details in a public issue, such as your name, email address, phone number, location or radio and message contents. If a report needs them, send it by email instead.

## Licence

Map data on the site is (c) OpenStreetMap contributors, ODbL. Unless a file says otherwise, the site text and images are all rights reserved.
