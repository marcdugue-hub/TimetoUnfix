// Starts the development launch of the desktop app (`npm run dev:desktop`), what `electron .` did,
// but on macOS through `node_modules/electron/dist/TimeToUnfix.app` when the naming step made it,
// so that the Dock names the app TimeToUnfix (design D2 of the change dock-name).
//   node tooling/scripts/start-desktop.ts [arguments of the app]
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { devExecutable, launchArgs } from './name-electron.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const electronPath = createRequire(import.meta.url)('electron') as string
const child = spawn(
	devExecutable({ root, platform: process.platform, electronPath }),
	launchArgs(process.argv.slice(2)),
	{ cwd: root, stdio: 'inherit' },
)
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, () => {
		if (!child.killed) child.kill(signal)
	})
}
child.on('exit', (code, signal) => {
	process.exit(code ?? (signal ? 1 : 0))
})
