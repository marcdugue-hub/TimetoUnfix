// Runs the cross-browser smoke (change `cross-browser-smoke`, design D7): Playwright on the
// projects firefox, webkit and webkit-touch, which exist only under TTUFX_CROSS_BROWSER=1. Node
// sets the variable, so that the same `npm run test:smoke` works on macOS, Linux and Windows:
//   node tooling/scripts/test-smoke.ts [playwright arguments]
// Pure logic first (`smokeRun`, tested by Vitest), a small CLI entry below.
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export interface SmokeRun {
	command: string
	args: string[]
	env: Record<string, string | undefined>
	shell: boolean
}

/** The command of the smoke on `platform`, with the arguments `extra` and the environment `env`. */
export function smokeRun(
	extra: string[],
	env: Record<string, string | undefined>,
	platform: string,
): SmokeRun {
	const windows = platform === 'win32'
	return {
		// npx is a .cmd file on Windows, which only a shell starts.
		command: windows ? 'npx.cmd' : 'npx',
		args: [
			'playwright',
			'test',
			'--project=firefox',
			'--project=webkit',
			'--project=webkit-touch',
			...extra,
		],
		env: { ...env, TTUFX_CROSS_BROWSER: '1' },
		shell: windows,
	}
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const run = smokeRun(process.argv.slice(2), process.env, process.platform)
	const result = spawnSync(run.command, run.args, {
		env: run.env,
		shell: run.shell,
		stdio: 'inherit',
	})
	process.exit(result.status ?? 1)
}
