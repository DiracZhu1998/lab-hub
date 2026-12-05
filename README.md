# Lab Hub / 课题组管理

[中文说明](README.zh-CN.md)

A single-page app for running a research group: people, meetings, weekly reports,
one-to-one follow-ups, skills and instrument sign-off, bookings, stock, orders and
grants. It runs entirely in your browser and keeps its data in a file on your own
computer. No account, no server, no subscription.

**Try it: https://diraczhu1998.github.io/lab-hub/** — click *Load sample data* to look around.

![Lab Hub](screenshot-zh.png)

## What it does

| | |
|---|---|
| **People** | Members, projects, stages, alumni, birthdays, joining dates |
| **Weekly reports** | Who has filed this week, who hasn't |
| **One-to-ones** | Notes, action items, and a list of what *you* still owe each student |
| **Milestones** | Per-student deadlines with a 60-day look-ahead |
| **Annual review** | Structured review and development-plan records |
| **Skills & instruments** | Three-level authorisation matrix with refresher dates and lapse warnings |
| **Bookings** | Instrument reservations with clash detection and supervision flags |
| **Stock** | Reagents, samples, freezer locations, low-stock and expiry alerts |
| **Orders** | Request → ordered → received, linked to a grant |
| **Grants** | Budget, spend, report deadlines |
| **Meetings** | Agenda assembled automatically from everything that is due |
| **Boards & library** | Shared notices and reading lists |
| **Search** | One box across everything (`/` or `Ctrl`+`K`) |
| **Bilingual** | Full Chinese and English interface, switchable at any time |

## Where your data lives

On first run the app asks you to create a data file. Everything is written to that
single `.json` file on your own disk, every time you make a change. Nothing is sent
anywhere. Snapshots are kept in the browser so you can roll back, and you can export
the whole thing at any time.

This needs the File System Access API, which today means **Chrome, Edge or another
Chromium browser on desktop**. In Safari and Firefox the app still works, but data
stays in browser storage only and you have to export manually — treat that as a
preview, not a place to keep real records.

## Install it as an app

Open the link above in Chrome or Edge and accept the install prompt (or use the
install icon in the address bar). It then opens in its own window, keeps working
offline, and updates itself the next time you open it online.

## Optional: a page for your students

Students do not need an account. If you want them to file weekly reports and see
their own to-dos, deploy the included Cloudflare Worker to your own free Cloudflare
account — one click, no command line:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/DiracZhu1998/lab-hub/tree/main/src/cloud)

Cloudflare copies the Worker into a repository on your own GitHub account, creates
the storage namespace for you, and deploys it. Full instructions, including what to
do with the `PI_KEY` secret afterwards, are in [`src/cloud/README.md`](src/cloud/README.md).

The app then syncs a deliberately small slice of data — names, tokens, to-dos and
reports — and nothing else. Each student gets a private link that you can revoke at
any time.

Your PI key is stored as a Cloudflare *Secret* and in your own browser only. It is
never written into the data file or into backups.

> **Status:** the student portal has been tested against a local mock of the Worker
> API, not yet confirmed end-to-end on a second person's Cloudflare account. If you
> set it up, please open an issue and say how it went.

## Build from source

The app is one self-contained HTML file, `lab-hub.html` — open it directly and it
works. The hosted copy adds nothing but a web app manifest and a service worker:

```bash
python3 src/make-pages.py     # regenerates index.html + sw.js from src/lab-hub.html
```

Run that after any change to the app, then commit. `src/make-pages.py` refuses to
run if the injection points have moved, so the hosted copy cannot silently drift.

The browser tests need Playwright and a local server:

```bash
python3 -m http.server 8770 --directory .
node src/test-pwa.js
```

## Security notes

- The app has no backend and no login. Anyone with access to your computer and your
  data file can read it — use your operating system's disk encryption.
- Student links are bearer tokens: the link *is* the student's identity. Tell people
  not to forward them. You can revoke or regenerate any link.
- The service worker caches only the app shell — the HTML, the manifest and the
  icons. No lab data passes through it.

## License

AGPL-3.0. In short: you may use, modify and self-host it freely, but if you run a
modified version as a network service you must publish your changes. The copyright
is held by the author, who may also license it on other terms.

## No warranty

This is a tool one group leader built for their own lab and then opened up. It comes
with no warranty and no support commitment. Keep your own backups.
