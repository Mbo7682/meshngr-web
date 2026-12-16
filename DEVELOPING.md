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
dev-notes/       engineering notes from the app project (not published)
```

## How it is published

GitHub Pages publishes the `docs/` folder on the `main` branch to meshngr.com (set by `docs/CNAME`). Every push to `main` updates the site within a minute or two.

The pages use paths from the site root (for example `/assets/site.css`), so they only render fully when served from a root domain.

Anything placed in `docs/` is public on the website. Keep internal notes at the repository root instead.

## Support board

The support page loads open issues in this repository labelled `bug` or `feature` through `docs/assets/site.js`. The GitHub API caches the list for about a minute.

## Engineering notes

Technical notes carried over from the app project live in [dev-notes/](dev-notes/). They sit outside `docs/`, so they are not published on meshngr.com, but they are readable on GitHub because this repository is public. Do not put secrets, signing details or private repository names in them.

## Related repositories

- [meshngr-maps](https://github.com/Mbo7682/meshngr-maps): the offline map downloads the app uses.
