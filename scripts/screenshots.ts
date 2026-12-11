// Captures the declared screens for the review of a change (change
// `provider-assets-and-screenshots`, design D5, decision 0141):
//   npm run screenshots [-- <screen>...]
// Pure logic first (tested by Vitest), a small CLI entry below.
import type { Screen } from '../e2e/screens/screens.ts'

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
export function checkShots(_dir: string, _expected: readonly string[]): string[] {
	throw new Error('not implemented')
}
