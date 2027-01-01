<div align="center">
  <img src="arc-512.png" alt="Winter Arc mountain emblem" width="116">

  # WINTER ARC — 2027

  **Discipline over motivation. Progress over perfection.**

  An installable, private productivity workspace for building a consistent year.

  [**Open Winter Arc ↗**](https://winter-arc.adhix-winterarc.workers.dev)
  · [Features](#features)
  · [Architecture](#architecture)
  · [Getting started](#getting-started)

  ![Status](https://img.shields.io/badge/status-deployed-139b73?style=flat-square)
  ![Tests](https://img.shields.io/badge/automated_tests-65%2F65-139b73?style=flat-square)
  ![Platform](https://img.shields.io/badge/platform-PWA-5865f2?style=flat-square)
  ![Cloud](https://img.shields.io/badge/cloud-Cloudflare_Free-f5712d?style=flat-square)
</div>

---

## What is Winter Arc?

Winter Arc brings daily habits, deep work, personal reflections, motivation and long-term progress into a single dashboard. Built for the 2027 calendar year, it makes consistency visible without turning productivity into a competition with other people.

The live version is hosted on Cloudflare and designed for up to **five invite-only accounts**. It works on a laptop or phone, and can be installed directly from a supported browser. A private access key is required to open an account; there is no public registration.

## Features

| Module | What it does |
| --- | --- |
| **Today** | Daily habit targets, one-tap progress, a live IST clock, and the calendar-based Winter Arc day number. |
| **Focus Forest** | Persistent focus timer, breathing exercises, coins and ten unlockable tree species. |
| **Distraction Parking Lot** | Capture thoughts during focus, then edit, resolve, archive or restore them later. |
| **Journey** | Editable, date-based journal with titles, moods, calendar markers, search and a timeline of past entries. |
| **Consistency** | A 365-day activity calendar with distinct mission-period highlights, progress milestones and streaks. |
| **Rewards** | Weekly reward and accountability wheels, diamonds and configurable incentives. |
| **Hall of Legends** | 29 portraits, original motivational messages, favorites, filters, a personal mentor and emergency reset plans. |
| **Arc Coach** | Record-aware built-in coaching and optional Qwen-powered cloud AI. |
| **Appearance** | Midnight dark interface; Glacier, Aurora and Sunrise light palettes; interactive snowfall and reduced-motion support. |

## Architecture

```mermaid
flowchart LR
    A["Phone / Laptop<br/>Installable PWA"] -->|"HTTPS"| B["Cloudflare Worker"]
    B --> C["Private access & sessions"]
    C --> D[("Cloudflare D1<br/>Isolated user records")]
    B --> E["Built-in Arc Coach"]
    B -->|"Optional · explicit consent"| F["Workers AI<br/>Qwen 3.8 27B"]
    F -. "Unavailable or quota reached" .-> E
```

### Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript, Canvas |
| Backend | Cloudflare Workers; Node.js 24 for local development |
| Database | Cloudflare D1 (cloud), SQLite (local) |
| Authentication | Invite-only access keys, hashed session tokens and secure cookies |
| AI | Qwen 3.8 27B via Workers AI; deterministic built-in fallback |
| Installation | Progressive Web App manifest and service worker |
| Version control | Git and GitHub |

## Getting started

### Use the hosted app

1. Visit [Winter Arc](https://winter-arc.adhix-winterarc.workers.dev) in Chrome or another browser supporting PWA installation.
2. Sign in with an access key provided privately by the administrator.
3. Install the app from the browser menu or the installation controls in Settings when supported.
4. Use the same account on multiple devices to access your saved records. An internet connection is needed for cloud authentication and synchronization.

### Run locally

Requires **Node.js 24 or newer** and Git.

```bash
git clone https://github.com/Adhithya-N/The-Winter-Arc.git
cd The-Winter-Arc
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

On Windows PowerShell, use `npm.cmd start` if script execution policy blocks `npm`.

The local version creates its own SQLite database and works without a Cloudflare account. Local and hosted data are separate; a transfer is not automatic. The built-in coach does not need a model download or API key. Optional local-model settings are documented in [.env.example](.env.example) and the project history.

## AI and privacy

The built-in Arc Coach provides habit recommendations, focus plans, weekly reviews and constructive recovery suggestions even when the hosted model is unavailable.

Cloud AI is optional and is limited to **four hosted attempts per account per UTC day**, with a shared maximum of twenty attempts across the app. The user's chat and a bounded productivity summary are sent only when cloud AI is enabled for that profile. Recent journal excerpts require separate consent, which is off by default. Distraction text, credentials and whole-profile records are excluded from hosted AI requests.

The current deployment uses the Cloudflare Workers Free plan; quota limits and availability apply. The source does not automatically enable hosted AI for a fresh deployment. See [Cloudflare AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and the [cloud implementation notes](cloud/README.md) for details.

## Security and data

- Each user has a separate cloud profile and a cryptographically random private access key.
- Only the access-key and session-token hashes are stored in D1.
- Authentication uses time-limited, secure HTTP-only cookies, rate-limited login attempts and explicit sign-out.
- Revision-checked writes prevent a stale device from silently overwriting a newer record.
- The service worker caches public assets, not private API responses.
- The production configuration, credentials, personal files and database exports are excluded from Git.

Account isolation is not end-to-end encryption; the infrastructure administrator can access stored records. Keep access keys and backup files private. Use the app for personal productivity, not for storing sensitive credentials.

## Testing

```bash
npm test
npm run test:cloud
npm run build:cloud
```

| Suite | Verified result |
| --- | ---: |
| Application, core, UI and local server tests | 30/30 passed |
| Cloud adapter, authentication and AI tests | 35/35 passed |
| Cloud asset build | 43 public assets |
| Cloudflare deployment dry run | Passed |

The automated cloud suite simulates D1 and hosted AI. It validates policies and behavior, not real provider inference or a complete live browser session. The live deployment and installation were confirmed by the project owner.

Additional checks: `npm run test:browser` uses an installed Chrome executable; `npm run test:ai` is for an optional configured local model. On PowerShell, set `$env:FORCE_COLOR = "0"` before running tests if colored port output causes local HTTP test URLs to fail.

## Project structure

```text
Winter-Arc/
├── index.html              # PWA entry point
├── app.js                  # UI, navigation and interaction
├── core.js / actions.js    # Scheduling, habits, focus and rewards
├── style.css / art.js      # Theme, forest and animations
├── legends.js / portraits.js
├── coach.js                # Built-in productivity coach
├── server.js               # Local Node.js backend
├── manifest.webmanifest / sw.js
├── cloud/
│   ├── worker.js           # Production Worker
│   ├── auth.js / store.js  # Authentication and D1 persistence
│   ├── ai.js               # Optional hosted model and quota controls
│   ├── schema.sql          # Non-destructive database schema
│   └── wrangler.template.jsonc
└── *.test.js               # Regression and UI coverage
```

For your own deployment, start from the safe configuration template and [cloud implementation notes](cloud/README.md). Create your own D1 binding, private authentication secret and user accounts before publishing. The live deployment configuration is intentionally not committed.

## Portraits and credits

The Hall of Legends is a personal motivational feature. Its messages are original thematic writing, **not authenticated quotations** by the people or characters shown. The bundled portraits include generated illustrations and third-party reference imagery. Source attribution is maintained in [portraits.js](portraits.js); generated illustrations are not verified photographs. Review and replace any assets without appropriate rights before broader public or commercial distribution.

---

<div align="center">

**Built by [Adhithya N](https://github.com/Adhithya-N)**

*One day at a time. One promise kept. One stronger version of yourself.*

</div>
