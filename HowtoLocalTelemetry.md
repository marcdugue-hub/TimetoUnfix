# How to

## Run the app from a terminal of the repo

From the repo root (first time on a machine: `npm ci`, then `npx playwright install chromium`; Rust setup is in `AGENTS.md`):

```
npm run dev:desktop    # the desktop app (Electron), unpackaged: builds the page and the shell, then opens the window
npm run dev            # the web page on http://localhost:5173 (dev and test bench; add ?e2e=1 for the e2e hook)
```

The WASM core is rebuilt automatically by both commands. Stop with Ctrl+C in the terminal.

## Use the local telemetry

Launch Claude Code with telemetry (from the repo root):

```
ops/telemetry/launch.sh claude
```

Dashboard, refreshed every 10 s (login `dev@timetounfix.local`, password in `ops/telemetry/.env`):

```
http://127.0.0.1:5080/web/dashboards/view?dashboard=7515131515076870144&folder=default&refresh=10s
```

Details and privacy notes: `docs/decisions/0006-telemetry.md`.
