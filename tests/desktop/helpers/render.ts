import { spawn } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TTUFX, ttufxOk } from '../../e2e/helpers/cli'
import { ELECTRON, MAIN } from './app'

/** How a run of the shell ended: its exit status, or null when it was stopped. */
export interface ShellRun {
	code: number | null
	stderr: string
}

/**
 * Starts the built shell (`apps/desktop/dist/main.js`, through the Electron of the desktop suite)
 * with `args` in `cwd`, with a user data folder of its own, and waits at most `limit`
 * milliseconds for it to end; past that it is stopped and its status is null.
 */
export async function runShell(
	args: string[],
	opts: { cwd: string; limit?: number; env?: NodeJS.ProcessEnv; userData?: string },
): Promise<ShellRun> {
	// A folder of its own, unless the test hands the one of a running app (a second start).
	const userData = opts.userData ?? (await mkdtemp(join(tmpdir(), 'ttufx-user-')))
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
	if (opts.userData === undefined) await rm(userData, { recursive: true, force: true })
	return { code, stderr }
}

/** The request of a render as `ttufx` writes it: base64 of a JSON value (design D2). */
export function encodeRequest(request: unknown): string {
	return Buffer.from(JSON.stringify(request), 'utf8').toString('base64')
}

/** The root of the repository: the checkout `ttufx render --app` starts. */
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** What a run of `ttufx` gave. */
export interface CliResult {
	code: number | null
	stdout: string
	stderr: string
}

/**
 * Runs `ttufx render <args> --app <repository root>` in `dir` (design D11), without blocking the
 * test, so that an app the test drives keeps answering while the render runs.
 */
export async function render(
	dir: string,
	args: string[],
	opts: { app?: string | null; env?: NodeJS.ProcessEnv } = {},
): Promise<CliResult> {
	const app = opts.app === undefined ? ROOT : opts.app
	const all = ['render', ...args, ...(app === null ? [] : ['--app', app])]
	const child = spawn(TTUFX, all, {
		cwd: dir,
		env: opts.env ?? process.env,
		stdio: ['ignore', 'pipe', 'pipe'],
	})
	let stdout = ''
	let stderr = ''
	child.stdout?.on('data', (chunk: Buffer) => {
		stdout += chunk.toString('utf8')
	})
	child.stderr?.on('data', (chunk: Buffer) => {
		stderr += chunk.toString('utf8')
	})
	const code = await new Promise<number | null>((ended, failed) => {
		child.on('error', failed)
		child.on('close', (status) => ended(status))
	})
	return { code, stdout, stderr }
}

/**
 * Writes `plan.ttufx` in `dir` with `ttufx new` and `ttufx apply` of `commands` (the command
 * language of `agent-commands`), so that no binary fixture is committed. Returns its path.
 */
export function cliDocument(dir: string, commands: unknown[], name = 'plan.ttufx'): string {
	ttufxOk(dir, ['new', name])
	if (commands.length > 0) {
		writeFileSync(join(dir, 'commands.json'), JSON.stringify(commands))
		ttufxOk(dir, ['apply', name, 'commands.json'])
		rmSync(join(dir, 'commands.json'))
	}
	return join(dir, name)
}

/** The ids of the elements of `kind` of `plan.ttufx`, every page, in page order. */
export function idsOf(dir: string, kind: string, name = 'plan.ttufx'): string[] {
	const described = JSON.parse(ttufxOk(dir, ['describe', name, '--json']).stdout) as {
		pages: { elements: Described[] }[]
	}
	const ids: string[] = []
	const walk = (elements: Described[]) => {
		for (const e of elements) {
			if (e.kind === kind) ids.push(e.id)
			walk(e.children)
		}
	}
	for (const page of described.pages) walk(page.elements)
	return ids
}

interface Described {
	id: string
	kind: string
	children: Described[]
}
