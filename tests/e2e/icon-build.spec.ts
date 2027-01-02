import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

/**
 * The generation of the icon files (spec `desktop-packaging`, "The application has its own icon",
 * change `app-icon`). It needs the Chromium that the Playwright jobs install, so it is a
 * Playwright spec and not a unit test.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = join(ROOT, 'tooling/build')

/** A SHA-256 per file of `tooling/build/`, keyed by its path, `icon.svg` (the source) left out. */
function digests(): Record<string, string> {
	const out: Record<string, string> = {}
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name)
			if (entry.isDirectory()) walk(path)
			else if (relative(BUILD, path) !== 'icon.svg') {
				out[relative(BUILD, path)] = createHash('sha256').update(readFileSync(path)).digest('hex')
			}
		}
	}
	walk(BUILD)
	return out
}

function generate(): void {
	const run = spawnSync('npm', ['run', 'build:icon'], { cwd: ROOT, encoding: 'utf8' })
	expect(run.status, `npm run build:icon\n${run.stdout}\n${run.stderr}`).toBe(0)
}

test.describe('The application has its own icon', () => {
	test('Generating twice changes nothing', async () => {
		test.setTimeout(180_000)
		generate()
		const first = digests()
		generate()
		const second = digests()
		expect(Object.keys(first).length).toBeGreaterThan(0)
		expect(second).toEqual(first)
	})
})
