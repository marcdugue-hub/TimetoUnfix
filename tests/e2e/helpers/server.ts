import { type ChildProcess, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * A board-server of its own for one test (change `online-images`, design D10): the built
 * `temp/target/debug/board-server` (the shared server of the Playwright config builds it) with a
 * temporary configuration and data directory, on a free port, stopped by its own PID.
 */
export interface OwnServer {
	port: string
	stop(): Promise<void>
}

/** The children spawned by the helpers and still running (change `e2e-server-cleanup`, D1). */
const children = new Set<ChildProcess>()
let hooked = false

function killChildren(): void {
	for (const child of children) child.kill('SIGTERM')
}

/**
 * Registers a spawned server so that it dies with the process that started it: on `exit` (a
 * normal exit, an uncaught error), `SIGINT` and `SIGTERM`. A signal keeps its default outcome
 * (exit `128 + signal`) only when no other listener handles it, so a Playwright worker keeps its
 * own shutdown (design D2).
 */
export function track(child: ChildProcess): ChildProcess {
	if (!hooked) {
		hooked = true
		process.on('exit', killChildren)
		for (const [signal, code] of [
			['SIGINT', 130],
			['SIGTERM', 143],
		] as const) {
			const onSignal = () => {
				killChildren()
				if (process.listenerCount(signal) === 1) process.exit(code)
			}
			process.on(signal, onSignal)
		}
	}
	children.add(child)
	child.once('exit', () => children.delete(child))
	return child
}

export async function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer()
		probe.once('error', reject)
		probe.listen(0, '127.0.0.1', () => {
			const address = probe.address()
			const port = typeof address === 'object' && address ? address.port : 0
			probe.close(() => resolve(port))
		})
	})
}

/**
 * Starts a server whose configuration adds `extra` (TOML lines, or a function of the port that
 * gives them) and waits for `/healthz`. The join address gives the roles (`trust_address_roles`,
 * change `owner-auth`, design D10) unless `trustAddressRoles` is false.
 */
export async function startServer(
	extra: string | ((port: string) => string),
	{ trustAddressRoles = true }: { trustAddressRoles?: boolean } = {},
): Promise<OwnServer> {
	const port = await freePort()
	const lines = typeof extra === 'string' ? extra : extra(String(port))
	const dir = mkdtempSync(join(tmpdir(), 'board-server-own-'))
	const config = join(dir, 'board-server.toml')
	writeFileSync(
		config,
		`listen = "127.0.0.1:${port}"\ndata_dir = ${JSON.stringify(join(dir, 'data'))}\nmax_messages_per_second = 1000\ntrust_address_roles = ${trustAddressRoles}\n${lines}\n`,
	)
	const child = track(
		spawn('temp/target/debug/board-server', ['--config', config], {
			stdio: 'ignore',
		}),
	)
	// Stops the process, then removes its configuration and data (design D3).
	const stop = async (): Promise<void> => {
		if (child.exitCode === null && child.signalCode === null) {
			await new Promise<void>((resolve) => {
				child.once('exit', () => resolve())
				child.kill('SIGTERM')
			})
		}
		rmSync(dir, { recursive: true, force: true })
	}
	const deadline = Date.now() + 15_000
	for (;;) {
		try {
			const answer = await fetch(`http://127.0.0.1:${port}/healthz`)
			if (answer.ok) break
		} catch {
			// not listening yet
		}
		if (Date.now() > deadline) {
			await stop()
			throw new Error(`the board-server on ${port} did not start`)
		}
		await new Promise((r) => setTimeout(r, 100))
	}
	return { port: String(port), stop }
}
