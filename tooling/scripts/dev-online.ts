// Starts the online mode on a Mac for development (`npm run dev:online`, change sync-server, design
// D12): builds board-server, starts it with tooling/scripts/dev-online.toml (data in .online-data/,
// git-ignored) and the Vite dev server, prints the address of a board, and stops both on exit.
//   node tooling/scripts/dev-online.ts
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
// The port of the page, 5173 unless TTUFX_PORT moves it (as for the e2e tests).
const port = process.env.TTUFX_PORT ?? '5173'
const built = spawnSync('bash', ['tooling/scripts/cargo.sh', 'build', '-q', '-p', 'board-server'], {
	cwd: root,
	stdio: 'inherit',
})
if (built.status !== 0) process.exit(built.status ?? 1)

const children: ChildProcess[] = [
	spawn('temp/target/debug/board-server', ['--config', 'tooling/scripts/dev-online.toml'], {
		cwd: root,
		stdio: 'inherit',
	}),
	spawn('npm', ['run', 'dev', '--', '--port', port], { cwd: root, stdio: 'inherit' }),
]
console.log(
	`\nOpen http://localhost:${port}/?board=ws://127.0.0.1:7171/board/demo in two tabs (add &role=guest or &role=reader for another role).\n`,
)

function stop(signal: NodeJS.Signals): void {
	for (const child of children) if (!child.killed) child.kill(signal)
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop(signal))
for (const child of children) {
	child.on('exit', (code) => {
		stop('SIGTERM')
		process.exitCode = code ?? 0
	})
}
