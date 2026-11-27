import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ELECTRON, MAIN } from './app'

/** How a run of the shell ended: its exit status, or null when it was stopped. */
export interface ShellRun {
	code: number | null
	stderr: string
}

/**
 * Starts the built shell (`electron/dist/main.js`, through the Electron of the desktop suite)
 * with `args` in `cwd`, with a user data folder of its own, and waits at most `limit`
 * milliseconds for it to end; past that it is stopped and its status is null.
 */
export async function runShell(
	args: string[],
	opts: { cwd: string; limit?: number; env?: NodeJS.ProcessEnv },
): Promise<ShellRun> {
	const userData = await mkdtemp(join(tmpdir(), 'ttufx-user-'))
	const child = spawn(ELECTRON, [MAIN, '--lang=en-US', `--user-data-dir=${userData}`, ...args], {
		cwd: opts.cwd,
		env: opts.env ?? process.env,
		stdio: ['ignore', 'ignore', 'pipe'],
	})
	let stderr = ''
	child.stderr?.on('data', (chunk: Buffer) => {
		stderr += chunk.toString('utf8')
	})
	const code = await new Promise<number | null>((ended, failed) => {
		const timer = setTimeout(() => {
			child.kill('SIGKILL')
		}, opts.limit ?? 20_000)
		child.on('error', (error) => {
			clearTimeout(timer)
			failed(error)
		})
		child.on('exit', (status) => {
			clearTimeout(timer)
			ended(status)
		})
	})
	await rm(userData, { recursive: true, force: true })
	return { code, stderr }
}

/** The request of a render as `ttufx` writes it: base64 of a JSON value (design D2). */
export function encodeRequest(request: unknown): string {
	return Buffer.from(JSON.stringify(request), 'utf8').toString('base64')
}
