# Developing the meshngr.com website

Notes for people editing this repository. The public overview is in [README.md](README.md).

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
  CNAME          custom domain (meshngr.com)
  sitemap.xml, robots.txt, 404.html
README.md        public overview of the project
DEVELOPING.md    this file (not published, because it sits outside docs/)
```

## How it is published

GitHub Pages publishes the `docs/` folder on the `main` branch to meshngr.com (set by `docs/CNAME`). Every push to `main` updates the site within a minute or two.

The pages use paths from the site root (for example `/assets/site.css`), so they only render fully when served from a root domain.

Anything placed in `docs/` is public on the website. Keep internal notes at the repository root instead.

## Support board

The support page loads open issues in this repository labelled `bug` or `feature` through `docs/assets/site.js`. The GitHub API caches the list for about a minute.

## Internal notes that are still published

`docs/` still contains technical notes carried over from the app project (`ARCHITECTURE.md`, `BUILD_AND_RELEASE.md`, `COMPANION_PROTOCOL.md`, `PRIVACY_AND_SECURITY.md`, `TESTING.md` and others). They are served on the public site as plain files and are intended to be removed from this repository.

## Related repositories

- [meshngr-maps](https://github.com/Mbo7682/meshngr-maps): the offline map downloads the app uses.
