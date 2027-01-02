// Captures the declared screens for the review of a change (change
// `provider-assets-and-screenshots`, design D5, decision 0141):
//   npm run screenshots [-- <screen>...]
// Pure logic first (tested by Vitest), a small CLI entry below.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { SCREENS, type Screen } from '../../tests/e2e/screens/screens.ts'

/** The size of every picture (design D5). */
export const WIDTH = 1280
export const HEIGHT = 800

/** The folder name of the pictures: `TTUFX_SCREENS_CHANGE`, else the branch without `change/`. */
export function changeName(env: Record<string, string | undefined>, branch: string): string {
	const named = env.TTUFX_SCREENS_CHANGE?.trim()
	if (named) return named
	const bare = branch.trim().replace(/^change\//, '')
	return bare === '' ? 'local' : bare
}

/** The declared screens named `names` (all of them when `names` is empty). */
export function selectScreens(declared: readonly Screen[], names: string[]): Screen[] {
	if (names.length === 0) return [...declared]
	const known = new Set(declared.map((s) => s.name))
	const unknown = names.filter((n) => !known.has(n))
	if (unknown.length > 0)
		throw new Error(
			`unknown screen ${unknown.join(', ')}; the declared screens are ${[...known].join(', ')}`,
		)
	return declared.filter((s) => names.includes(s.name))
}

/** The file names of the pictures of `selection`. */
export function expectedShots(selection: readonly Screen[]): string[] {
	return selection.flatMap((s) =>
		s.online ? [`${s.name}.png`, `${s.name}--themed.png`] : [`${s.name}.png`],
	)
}

/** The faults of the folder `dir`: each picture of `expected` missing or not a 1280×800 PNG. */
export function checkShots(dir: string, expected: readonly string[]): string[] {
	const faults: string[] = []
	for (const name of expected) {
		const path = join(dir, name)
		if (!existsSync(path)) {
			faults.push(`${name}: missing`)
			continue
		}
		const bytes = readFileSync(path)
		// A PNG starts with its 8-byte signature, then the IHDR chunk: width and height at 16 and 20.
		if (bytes.length < 24 || bytes.toString('ascii', 12, 16) !== 'IHDR') {
			faults.push(`${name}: not a PNG`)
			continue
		}
		const width = bytes.readUInt32BE(16)
		const height = bytes.readUInt32BE(20)
		if (width !== WIDTH || height !== HEIGHT)
			faults.push(`${name}: ${width}×${height}, not ${WIDTH}×${HEIGHT}`)
	}
	return faults
}

/** A command to start: the program, its arguments, its environment, through a shell or not. */
export interface ScreensRun {
	command: string
	args: string[]
	env: Record<string, string | undefined>
	shell: boolean
}

/** The Playwright run that captures `selection` into `screenshots/<change>/` on `platform`. */
export function screensRun(
	selection: readonly Screen[],
	change: string,
	env: Record<string, string | undefined>,
	platform: string,
): ScreensRun {
	const windows = platform === 'win32'
	// The capture tests are titled `<name> [default]` and `<name> [themed]`; Playwright matches the
	// grep against the whole title path (project, file, title), where a space comes before the title.
	const grep = ` (${selection.map((s) => s.name).join('|')}) \\[`
	return {
		// npx is a .cmd file on Windows, which only a shell starts; cmd.exe reads `^` and `|`
		// literally between double quotes.
		command: windows ? 'npx.cmd' : 'npx',
		args: [
			'playwright',
			'test',
			'--config',
			'tooling/playwright/playwright.screens.config.ts',
			'--grep',
			windows ? `"${grep}"` : grep,
		],
		env: { ...env, TTUFX_SCREENS_CHANGE: change, TTUFX_SCREENS_DIR: `screenshots/${change}` },
		shell: windows,
	}
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	let selection: Screen[]
	try {
		selection = selectScreens(SCREENS, process.argv.slice(2))
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error))
		process.exit(2)
	}
	const branch = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' })
	const change = changeName(process.env, branch.status === 0 ? branch.stdout : '')
	const run = screensRun(selection, change, process.env, process.platform)
	const dir = String(run.env.TTUFX_SCREENS_DIR)
	rmSync(dir, { recursive: true, force: true })
	mkdirSync(dir, { recursive: true })
	const result = spawnSync(run.command, run.args, {
		env: run.env,
		shell: run.shell,
		stdio: 'inherit',
	})
	const faults = checkShots(dir, expectedShots(selection))
	for (const fault of faults) console.error(`screenshots: ${fault}`)
	console.log(`screenshots: ${resolve(dir)}`)
	process.exit(result.status !== 0 ? (result.status ?? 1) : faults.length > 0 ? 1 : 0)
}
