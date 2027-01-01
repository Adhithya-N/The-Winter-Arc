# WINTER ARC — 2027

## Open on this laptop

Double-click **Winter Arc** on your Windows desktop. The shortcut opens `Winter Arc.exe` in this folder. It checks for the app at `127.0.0.1:3000`, starts Node if needed and opens a standalone Chrome or Edge window. Keep the folder in place for the shortcut to work.

The database is `arc.sqlite`. The server stays available locally after closing the window. Arc AI unloads the model after five idle minutes. Windows restarts stop the server, and opening the shortcut starts it again. The launcher uses the existing Node installation and requires no administrator access.

To remove the shortcut, delete it from the desktop. Your records stay in the project folder.

## Run from PowerShell

Install Node.js 24 or newer. Open PowerShell in the project directory and run

```powershell
npm.cmd start
```

Open [the local dashboard](http://127.0.0.1:3000). Stop the server with Ctrl+C. The app uses built-in Node modules and creates `arc.sqlite` beside the source. Without access keys, this is a single local profile. The server uses the actual date in India. View the calendar under Progress. The journal and annual heatmap cover 2027.

Place the official PNG at `logo.png` in the project root and reload. The built-in mountain icon appears until the file is available.

## Daily use

- Settings controls habit schedules, units, targets, appearance, rewards, focus and breathing defaults, mission dates, scoring weights and AI permissions. A completion habit takes one tap. For numerical habits, tap + to add one unit immediately, with no dialog. The target caps progress.
- Focus saves the timer on the server. A finished session earns coins at its starting rate and plants a tree. Pause preserves the remaining duration. Stop cancels the session. Hold the breathing circle or use Start for hands-free guidance. The forest supports ten species, and the parking lot captures distractions without stopping the timer. Filter, edit, resolve, archive and restore notes.
- Rewards shows the current week and past weeks. Weeks begin Monday at midnight IST. Reaching the target unlocks one reward spin. A missed target unlocks one accountability spin after the week closes. Keep custom consequences constructive.
- Score combines the weighted completed habit fraction and the fraction of the daily focus target reached, capped at 100%, using your weights. Each day has its own configuration snapshot. Changes to tracked habits and scoring after activity starts apply on the next day. Weekly settings lock after the first diamond. A mission counts active days toward its milestones.
- The server fills missed days and settles completed timers on the next request. Connected browsers refresh every ten seconds. If two devices edit the same profile simultaneously, the later stale request asks you to retry. Theme and motion preferences are browser-specific.

The Progress calendar shows normal activity in blue and mission activity in a separate customizable highlight with a reduced-motion-aware glow. The Journal saves one editable entry per calendar date in SQLite. Today opens the current IST date; previous/next day buttons, a month calendar with saved-entry markers, and a newest-first searchable timeline let you reopen past memories. Dates include weekday, day, month and year. Saved text, title and mood persist across midnight, restart and skipped days; editing one date leaves the others alone. Existing journal text and other stored records are preserved. Journal dates can extend beyond the 2027 challenge (1900–2099). Back up arc.sqlite when moving the app; a standalone preview saves only journal entries in browser storage when available.

## Arc AI on this PC

The installed configuration uses `AI_MODEL=arc-local` in `.env`. Start the app normally. The server loads the local model on the first request, which can take about a minute. Inference runs on this PC and needs no API key. Keep the server running during use. Settings controls AI and journal access. Disabling journal access excludes entries and past chat messages recorded with permission from future prompts. Saved answers remain visible.

To restore the local runtime on another Windows PC, run `npm.cmd install --prefix .local-ai node-llama-cpp@3.22.5 --ignore-scripts` in the project root. Save [Qwen3 4B Instruct 2507 Q4_K_M](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf) as `.local-ai/arc.gguf`. Its SHA-256 is `3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597`. The local runtime and weights are excluded from Git.

Use `npm.cmd run test:ai` to exercise the real local model in Chrome with a temporary profile. Stop the main server first if video memory is limited.

## Optional hosted AI

Edit `.env` or copy `.env.example` if needed. Set `AI_URL` to the provider's full chat completions endpoint, `AI_MODEL` to its model name and `AI_KEY` to its bearer token if required. Restart the server. Use a provider with an OpenAI-compatible JSON response containing `choices[0].message.content`.

The first dashboard visit each day requests a challenge when AI is enabled and configured. You can retry from the card. Reviews and explanations use the selected week. Hosted AI requests send activity, goals, recent conversations and distraction notes to your provider. Journal sharing starts off. Enable it in Settings to include recent entries. Disabling access stops sending journal entries in subsequent requests. Previously saved replies may still refer to them.

## Optional private deployment on a separate server

Use a single Node 24 service with a persistent writable disk and an HTTPS reverse proxy. Set `HOST=0.0.0.0`, `HTTPS=1`, the host's assigned `PORT`, and `ARC_DB` to an absolute path on that disk. Set `ARC_KEYS` to one long random access key per person, separated by commas. Generate each key independently with

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Store keys in the host's secret settings. Start with `npm start` from the project root. Use the same key on each device to access one profile. The key identifies the profile, so retain it. Server restarts require signing back in. Back up the database regularly with the service stopped or using SQLite's backup facility. A host with ephemeral storage will lose records on redeployment.

## Tests and source

Run `npm.cmd test` for the domain and server tests. Run `npm.cmd run test:browser` for the Chrome smoke suite. Set the `CHROME` environment variable to the executable path if Chrome is installed elsewhere. Both suites use isolated databases and the server suite uses a local test AI endpoint. Allow local loopback connections.

- `core.js` handles the calendar, scores, timers and rewards.
- `server.js` handles access, SQLite transactions, synchronization and provider calls.
- `index.html`, `app.js`, `style.css` and `art.js` implement the interface and animations.
- `core.test.js`, `server.test.js`, `ui.test.js`, `browser.test.js`, `check.html` and `check.js` contain the tests.


### Mindset / Hall of Legends
Open Mindset or the daily card on Today. The 29-person roster can be searched, filtered, saved, hidden/restored, or pinned as a mentor. The original Winter Arc messages are thematic prompts, **not authentic quotations** by the depicted individuals. Save a personal WHY and realistic commitment; these are stored in the same private SQLite profile. Emergency reset offers five supportive situational plans, including permission to rest, and links back to focus or journal. Light mode has Glacier, Aurora and Sunrise palettes, stored in browser preferences; the existing motion setting still applies.

All 29 legends now use independent 512 × 512 JPEG files with eager image loading. Seventeen are generated illustrations, not verified photographs; the other twelve are reference thumbnails with source links and attribution. Shared CSS sprite sheets have been removed from the app and preview to prevent missing portraits. All 29 portraits can render offline; monograms are retained only as a last-resort fallback for damaged/missing files. Review image rights and replace with properly licensed or personally supplied images before any public or commercial deployment.

Update installation: extract this package into your existing Winter Arc project directory and replace the listed source files. Do not delete your database, .env, or local AI files. Run `npm test` and `npm start` from the project root. The browser integration check requires Chrome with `CHROME` set to its executable if different from the Windows default. The standalone demo uses isolated temporary data, your real-time device clock, and the built-in coach; it does not connect to your database.

### Live year clock
Every section shows local Indian Standard Time (24-hour, seconds), weekday, date, and the calendar-based Winter Arc day number. Before Jan 1, 2027 it shows the days until launch. Jan 1 is Day 1, Jan 2 is Day 2, and Dec 31 is Day 365. The count continues after the year if the project remains open; the mission/calendar/journal views still target 2027. At IST midnight the app refreshes daily habit state automatically. Closing the app or missing days does not reset the number. The server's system clock is authoritative; keep Windows automatic date/time enabled.

### Built-in Arc Coach and model fallback
Arc AI now works without any model download, API key, or internet. The built-in coach is a deterministic, record-aware assistant (not a generative language model). It offers daily challenges, review and shortfall explanations, emergency comebacks, and chat for progress, tomorrow’s plan, focus, habits, distractions and rewards. Optional local or hosted AI takes precedence when configured, with the built-in coach automatically answering if inference fails or the provider reaches quota. The coach status and chat messages identify the answering mode. Turning off the AI setting disables all coach requests. The standalone preview runs the same built-in logic, with demo records only.

### Portrait credits
The local photo thumbnails were retrieved in search-sized 512px JPEGs. Source and credit are shown on each card. The original thumbnails may be resized/cropped by the image index. Creative Commons licenses: https://creativecommons.org/licenses/by/2.0/ , https://creativecommons.org/licenses/by-sa/2.0/ , https://creativecommons.org/licenses/by-sa/3.0/ , https://creativecommons.org/licenses/by-sa/4.0/ . The fictional character/promotion artwork remains third-party copyrighted material: for personal project review only; replace it with rights-cleared images before public/commercial deployment. Generated portraits are illustrations, not verified photographs.

Run `npm.cmd run test:ai` on a PC with the optional language model configured to verify actual inference for all five coach actions using a temporary in-memory profile. This command reports failure if the built-in fallback responds, rather than claiming real-model success.

### Daybreak light interface
Light mode is intentionally a separate UI. It uses a floating horizontal navigation rail on desktop (floating bottom dock on mobile), saturated tinted glass panels, palette-specific landscape and snow colors, and quick palette controls beside the wallet. Glacier is cobalt/ice/periwinkle, Aurora is jade and lavender, and Sunrise is lilac/rose. Switch palettes immediately from any page; selection is saved in browser preferences. Dark mode retains its original sidebar and midnight styling.
