// Warn when this OpenCode session was not launched through ops/telemetry/launch.sh.
// The message and the launch command come from ops/telemetry/check-session.sh (single source).
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export default async ({ client, directory }) => {
  let message = "";
  try {
    message = execFileSync(join(directory, "ops/telemetry/check-session.sh"), ["opencode"], {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    // Script missing or failing: stay silent, a warning must never break the session.
  }
  if (!message) return {};

  let warned = false;
  return {
    event: async ({ event }) => {
      if (warned || event.type !== "session.created") return;
      warned = true;
      await client.app.log({ body: { service: "telemetry-check", level: "warn", message } }).catch(() => {});
      await client.tui
        .showToast({ body: { title: "Telemetry off", message, variant: "warning", duration: 30000 } })
        .catch(() => {});
    },
  };
};
