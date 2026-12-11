// Captures the declared screens for the review of a change (change
// `provider-assets-and-screenshots`, design D5, decision 0141):
//   npm run screenshots [-- <screen>...]
// Pure logic first (tested by Vitest), a small CLI entry below.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Screen } from '../e2e/screens/screens.ts'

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
	_selection: readonly Screen[],
	_change: string,
	_env: Record<string, string | undefined>,
	_platform: string,
): ScreensRun {
	throw new Error('not implemented')
}
