# Dev Dashboard

An Electron desktop app that scans the project folders under `~/projects`, shows each one's git state, stack and file mix as a card, and launches development actions for a project from a fixed allow-list. It can also roll up per-project usage, cost and error figures from local JSON Lines logs and imported provider usage files.

## What it does

- Scans every top-level folder in `~/projects`, skipping dot-prefixed folders and underscore-prefixed folders without a `.git`. For each it records the branch, last commit, uncommitted file count, branches, commit count and `origin` URL; the file count and the eight most common extensions (skipping `.git`, `node_modules`, virtual environments and build output); and the stack, detected from marker files and dependency lists such as `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `Dockerfile` and `manage.py`.
- Classifies each project as active, stale (last commit more than 90 days ago) or scaffold (not a git repository), takes a description from `package.json` or the README, and attaches warnings such as "Not a git repository", uncommitted changes, or "Dev command not allowlisted".
- Shows the projects as a card grid with summary counts, search (`/` to focus), filters (needs attention, usage, failures, spend, launch-ready, not instrumented, plus category and status), a 7-day, 30-day, 90-day or all-time window, and Dark, Light and Midnight themes. Most elements carry a hover tooltip that explains them.
- Offers a grouped view: drag cards into named groups, rename a group by double-clicking its name, collapse groups (Alt-click collapses or expands all), mark a project inactive within its group and hide inactive projects, and mark projects as tracked so untracked ones are dimmed.
- Opens a project page with usage, spend, failures, error rate, peak hour, git details, warnings, per-window and per-feature breakdowns, and a bar chart of the file mix.
- Runs per-project actions: Open Code (VS Code), Open Terminal, Open Folder, Run Dev Command, Open Local URL (when a port can be inferred: an explicit `--port`, Vite's 5173 or Next.js's 3000), Open Live URL and Open Origin.
- Has a command palette (Ctrl+K) for jumping to a project by name; Ctrl+R rescans, and Escape closes panels or returns to the grid.

## How it works

- electron-vite builds the main, preload and renderer bundles. The main process owns scanning (`src/main/scanner.ts`), actions (`actions.ts`), settings and telemetry storage (`config.ts`), analytics (`portfolio.ts`) and logging with pino. The renderer is React 18 with a Zustand store. Types shared by all three live in `src/shared/types.ts`.
- Git data comes from `git -C <folder>` calls (`rev-parse`, `log`, `status --porcelain`, `branch`, `rev-list --count`, `remote -v`), each with a five-second timeout. The scan is cached in `projects-cache.json` and reused at startup; Refresh rescans.
- An optional `overrides.json` in the app data folder (an array of objects with a `slug`, or an object keyed by slug) replaces scanned fields such as `description`, `tech`, `notes`, `devCommand` or `deploy` (`{ platform, url }`, which enables Open Live URL).
- Ranking: an attention score adds 30 for a stale project, 24 for no git, up to 12 for uncommitted files, 6 per warning and 2 for no dev command. Telemetry adds usage, spend and error-rate scores over the last 30 days, each capped at 10, and the grid is ordered by the combined score.
- Telemetry is read, not collected. A project's event sources are JSON Lines files with a field map naming the keys for timestamp, feature, event, quantity, cost, success, error, duration and user. Provider imports, labelled OpenAI, Anthropic, Google or Other, are copied into the app data folder and read with fixed key names. Rebuilding the portfolio aggregates events into 7-day, 30-day, 90-day and all-time windows (events, cost, errors, distinct features, active days), hour-of-day activity and per-feature totals.
- Settings, groups, tracked projects and theme persist to `settings.json`, telemetry setup to `telemetry/<slug>.json`, and logs to `logs/app.log`, all under Electron's `userData` folder.
- `scripts/launch.mjs` wraps electron-vite and electron-builder and removes `ELECTRON_RUN_AS_NODE` from their environment, because when that variable is set Electron starts as plain Node and the main-process entry fails.

### Security model

- The window runs with `contextIsolation: true` and `nodeIntegration: false`. The preload script exposes one `window.api` object through `contextBridge`, with one function per IPC channel. The preload itself is not sandboxed (`sandbox: false`).
- The renderer's Content Security Policy allows scripts only from the app itself. Requests to open new windows are denied and their URLs are passed to the system browser.
- To run an action the renderer sends only a project slug and an action id. The main process looks the project up in its own scan, so the folder an action runs in never comes from the renderer.
- Run Dev Command executes only argument lists from a fixed table: `npm start`, `npm run dev`, `npx expo start`, `python tray.py`, `python app.py`, `uvicorn api:app --reload --port 8000`, `python manage.py runserver` and `make up`. The scanner picks an entry from project markers: a `dev` or `start` script, Expo, `tray.py`, a Flask `app.py`, a FastAPI `api.py`, `manage.py`, or a Makefile alongside Docker. A command set through overrides runs only if it matches a table entry exactly; otherwise the main process refuses it and the project page shows the action disabled.
- Commands start with `execFile`, without a shell, in the project folder and detached from the app.
- Open Origin converts SSH remotes (`git@host:owner/repo`) to HTTPS and opens only `http` and `https` origins.

## Run it

Requires Node.js with npm, and `git` on PATH for the scan. Projects are read from `~/projects`.

```
npm install
npm run dev
```

`npm run dev` starts electron-vite in development mode and opens the app window. Other scripts:

- `npm run build` compiles main, preload and renderer into `out/`.
- `npm start` runs the built app through `electron-vite preview`.
- `npm run dist:win` builds an NSIS installer for Windows x64; `npm run pack:win` builds an unpacked app folder instead.

Set `LOG_LEVEL` to change the log level (default `info`).

## Tests

There are no automated tests. `npm run typecheck` runs `tsc --noEmit` over the main and preload project (`tsconfig.node.json`) and the renderer project (`tsconfig.web.json`).

## Status and limits

- The scan root is fixed to `~/projects`, one level deep; there is no setting to change it.
- Packaging targets Windows x64 only. Terminal detection looks for Windows Terminal, Windows PowerShell, PowerShell 7 and `cmd`, so on macOS and Linux Open Terminal is enabled only when `pwsh` is on PATH.
- Both event-source types ("Generic JSONL" and "API usage log") are parsed the same way, through the field map. Provider imports are parsed as JSON Lines; the file picker also accepts `.json` and `.csv`, but lines that are not JSON objects are skipped.
- Telemetry is read only when the portfolio is rebuilt: at startup, on Refresh, after saving a telemetry setup and after an import. Nothing runs in the background.
- The grid is always ordered by the attention ranking. The settings model has fields for other sort orders, overview facets and project tabs, but no control uses them.
