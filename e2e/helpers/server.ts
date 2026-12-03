import { type ChildProcess, spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * A board-server of its own for one test (change `online-images`, design D10): the built
 * `target/debug/board-server` (the shared server of the Playwright config builds it) with a
 * temporary configuration and data directory, on a free port, stopped by its own PID.
 */
export interface OwnServer {
	port: string
	stop(): Promise<void>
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
	const child: ChildProcess = spawn('target/debug/board-server', ['--config', config], {
		stdio: 'ignore',
	})
	const deadline = Date.now() + 15_000
	for (;;) {
		try {
			const answer = await fetch(`http://127.0.0.1:${port}/healthz`)
			if (answer.ok) break
		} catch {
			// not listening yet
		}
		if (Date.now() > deadline) {
			child.kill()
			throw new Error(`the board-server on ${port} did not start`)
		}
		await new Promise((r) => setTimeout(r, 100))
	}
	return {
		port: String(port),
		stop: () =>
			new Promise<void>((resolve) => {
				if (child.exitCode !== null) return resolve()
				child.once('exit', () => resolve())
				child.kill('SIGTERM')
			}),
	}
}
