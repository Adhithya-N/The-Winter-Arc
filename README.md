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

- Settings controls habit schedules, units, targets, appearance, rewards, focus and breathing defaults, mission dates, scoring weights and AI permissions. A completion habit takes one tap. For numerical habits, enter the amount to add.
- Focus saves the timer on the server. A finished session earns coins at its starting rate and plants a tree. Pause preserves the remaining duration. Stop cancels the session. Hold the breathing circle or use Start for hands-free guidance.
- Rewards shows the current week and past weeks. Weeks begin Monday at midnight IST. Reaching the target unlocks one reward spin. A missed target unlocks one accountability spin after the week closes. Keep custom consequences constructive.
- Score combines the weighted completed habit fraction and the fraction of the daily focus target reached, capped at 100%, using your weights. Each day has its own configuration snapshot. Changes to tracked habits and scoring after activity starts apply on the next day. Weekly settings lock after the first diamond. A mission counts active days toward its milestones.
- The server fills missed days and settles completed timers on the next request. Connected browsers refresh every ten seconds. If two devices edit the same profile simultaneously, the later stale request asks you to retry. Theme and motion preferences are browser-specific.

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
- `core.test.js`, `server.test.js`, `browser.test.js`, `check.html` and `check.js` contain the tests.

