import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

/** The check of the afterPack hook (change `agent-cli`, design D11). */
const { checkCli } = createRequire(import.meta.url)('./after-pack.cjs') as {
	checkCli: (resources: string, platform: string) => void
}

const folders: string[] = []

/** A resources folder of a packed app, with the files named. */
function resources(files: string[]): string {
	const dir = mkdtempSync(join(tmpdir(), 'ttufx-resources-'))
	folders.push(dir)
	for (const file of files) {
		mkdirSync(join(dir, file, '..'), { recursive: true })
		writeFileSync(join(dir, file), 'binary')
	}
	return dir
}

afterEach(() => {
	for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('The package carries the command-line tool', () => {
	it('Packaging refuses a package without its command-line tool', () => {
		for (const platform of ['darwin', 'linux']) {
			const empty = resources(['app.asar'])
			expect(() => checkCli(empty, platform)).toThrow(join(empty, 'bin', 'ttufx'))
			expect(() => checkCli(empty, platform)).toThrow('npm run build:cli')
			expect(() => checkCli(resources(['app.asar', 'bin/ttufx']), platform)).not.toThrow()
		}
		// Windows names the file ttufx.exe: a bin/ttufx does not do.
		const unix = resources(['bin/ttufx'])
		expect(() => checkCli(unix, 'win32')).toThrow(join(unix, 'bin', 'ttufx.exe'))
		expect(() => checkCli(resources(['bin/ttufx.exe']), 'win32')).not.toThrow()
	})
})
