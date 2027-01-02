// Finds the old product name in the files of the repository (spec `desktop-packaging`, "The old
// product name does not come back", change `app-name`, design D6).
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface Match {
	/** The path of the file, relative to the root given. */
	file: string
	/** The 1-based number of the line. */
	line: number
}

/**
 * The old product name, in any capitalisation. Built from two pieces, so that this file does not
 * hold it (the guard reads its own folder).
 */
const OLD_NAME = new RegExp(`${['un', 'fix'].join('')}\\s+${['bo', 'ard'].join('')}`, 'i')

/**
 * What the guard does not read, as paths relative to the root: the history (archived and current
 * changes of OpenSpec, the records of the decisions, the git history), the builds and what
 * the tools write, and the personal folders of the owner.
 */
const LEFT_OUT = [
	'.git',
	'.claude',
	'node_modules',
	'dist',
	'apps/desktop/dist',
	'release',
	'apps/editor/src/core-pkg',
	'target',
	'test-results',
	'playwright-report',
	'openspec',
	'docs/decisions',
	'export_miro',
	'_Marc',
	'.cache',
	'.env',
	'.online-data',
	'AGENTS.local.md',
	'screenshots',
]

/** True for a file with a NUL byte near its start: images, archives, fonts. */
function isBinary(bytes: Buffer): boolean {
	return bytes.subarray(0, 8000).includes(0)
}

/** The paths (relative to `root`, with `/`) of the text files the guard reads. */
export function repositoryFiles(root: string): string[] {
	const found: string[] = []
	const walk = (relative: string) => {
		for (const entry of readdirSync(join(root, relative)).sort()) {
			const path = relative === '' ? entry : `${relative}/${entry}`
			if (LEFT_OUT.includes(path) || entry.startsWith('.env.')) continue
			const stat = lstatSync(join(root, path))
			// A link would show a file twice, or one outside the repository.
			if (stat.isSymbolicLink()) continue
			if (stat.isDirectory()) walk(path)
			else if (stat.isFile() && !isBinary(readFileSync(join(root, path)))) found.push(path)
		}
	}
	walk('')
	return found
}

/** Every line of `paths` (relative to `root`) that holds the old product name, in any capitalisation. */
export function findOldName(root: string, paths: readonly string[]): Match[] {
	const matches: Match[] = []
	for (const file of paths) {
		const lines = readFileSync(join(root, file), 'utf8').split('\n')
		lines.forEach((text, index) => {
			if (OLD_NAME.test(text)) matches.push({ file, line: index + 1 })
		})
	}
	return matches
}
