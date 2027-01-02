import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The root of the repository. */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** The binary `ttufx` of the debug build (change `agent-cli`, design D12). */
export const TTUFX = join(
	ROOT,
	'temp',
	'target',
	'debug',
	process.platform === 'win32' ? 'ttufx.exe' : 'ttufx',
)

/** Builds `ttufx` for the machine; a no-op when it is up to date. */
export function buildCli(): void {
	execFileSync('bash', ['tooling/scripts/cargo.sh', 'build', '-p', 'board-cli'], {
		cwd: ROOT,
		stdio: 'inherit',
	})
}

/** What a run of `ttufx` gave. */
export interface CliRun {
	code: number | null
	stdout: string
	stderr: string
}

/** Runs `ttufx` with `args` in `dir`, with `input` on its standard input. */
export function ttufx(dir: string, args: string[], input?: string): CliRun {
	const run = spawnSync(TTUFX, args, { cwd: dir, input: input ?? '', encoding: 'utf8' })
	if (run.error) throw run.error
	return { code: run.status, stdout: run.stdout, stderr: run.stderr }
}

/** Runs `ttufx` and fails, with what it printed, unless it exits with 0. */
export function ttufxOk(dir: string, args: string[], input?: string): CliRun {
	const run = ttufx(dir, args, input)
	if (run.code !== 0) {
		throw new Error(`ttufx ${args.join(' ')} exited with ${run.code}: ${run.stdout}${run.stderr}`)
	}
	return run
}

/** A temporary folder, and a function that removes it. */
export function tempDir(): { dir: string; remove: () => void } {
	const dir = mkdtempSync(join(tmpdir(), 'ttufx-e2e-'))
	return { dir, remove: () => rmSync(dir, { recursive: true, force: true }) }
}

/** The bytes of a file of a folder. */
export function readBytes(dir: string, name: string): Uint8Array {
	return new Uint8Array(readFileSync(join(dir, name)))
}
