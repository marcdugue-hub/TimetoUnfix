// Captures the declared screens for the review of a change (change
// `provider-assets-and-screenshots`, design D5, decision 0141):
//   npm run screenshots [-- <screen>...]
// Pure logic first (tested by Vitest), a small CLI entry below.
import type { Screen } from '../e2e/screens/screens.ts'

/** The folder name of the pictures: `TTUFX_SCREENS_CHANGE`, else the branch without `change/`. */
export function changeName(_env: Record<string, string | undefined>, _branch: string): string {
	throw new Error('not implemented')
}

/** The declared screens named `names` (all of them when `names` is empty). */
export function selectScreens(_declared: readonly Screen[], _names: string[]): Screen[] {
	throw new Error('not implemented')
}

/** The file names of the pictures of `selection`. */
export function expectedShots(_selection: readonly Screen[]): string[] {
	throw new Error('not implemented')
}
