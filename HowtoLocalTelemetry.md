# How to use the local telemetry

Launch Claude Code with telemetry (from the repo root):

```
ops/telemetry/launch.sh claude
```

Dashboard, refreshed every 10 s (login `dev@timetounfix.local`, password in `ops/telemetry/.env`):

```
http://127.0.0.1:5080/web/dashboards/view?dashboard=7515131515076870144&folder=default&refresh=10s
```

Details and privacy notes: `docs/decisions/0006-telemetry.md`.
