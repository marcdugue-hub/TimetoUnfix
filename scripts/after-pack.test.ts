import { execFileSync } from 'node:child_process'
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

/** The check of the afterPack hook (change `agent-cli`, design D11). */
const { checkCli, writeLauncher } = createRequire(import.meta.url)('./after-pack.cjs') as {
	checkCli: (resources: string, platform: string) => void
	/** The launcher of change `appimage-sandbox`: on Linux, `TimeToUnfix` starts `TimeToUnfix.bin`. */
	writeLauncher: (appOutDir: string, executable: string, platform: string) => void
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

/**
 * A packed app folder whose executable is a stand-in that prints its arguments, one per line, as
 * the Electron binary would receive them (change `appimage-sandbox`).
 */
function packedApp(appRun: boolean): string {
	const dir = mkdtempSync(join(tmpdir(), 'ttufx-packed-'))
	folders.push(dir)
	writeFileSync(
		join(dir, 'TimeToUnfix'),
		'#!/bin/sh\nfor a in "$@"; do printf "%s\\n" "$a"; done\n',
	)
	chmodSync(join(dir, 'TimeToUnfix'), 0o755)
	if (appRun) writeFileSync(join(dir, 'AppRun'), '#!/bin/sh\n')
	return dir
}

/** A folder holding a stand-in `unshare` that succeeds or fails, to put first in `PATH`. */
function userNamespaces(work: boolean): string {
	const dir = mkdtempSync(join(tmpdir(), 'ttufx-unshare-'))
	folders.push(dir)
	writeFileSync(join(dir, 'unshare'), `#!/bin/sh\nexit ${work ? 0 : 1}\n`)
	chmodSync(join(dir, 'unshare'), 0o755)
	return dir
}

/** The arguments the binary receives when the launcher runs with `args`. */
function startedWith(dir: string, args: string[], namespacesWork: boolean): string[] {
	const env = { ...process.env, PATH: `${userNamespaces(namespacesWork)}:${process.env.PATH}` }
	return execFileSync(join(dir, 'TimeToUnfix'), args, { encoding: 'utf8', env })
		.split('\n')
		.filter(Boolean)
}

const posix = process.platform === 'win32' ? it.skip : it

describe('An AppImage starts where the Chromium sandbox helper cannot work', () => {
	posix(
		'The launcher turns the sandbox off in an AppImage where user namespaces are refused',
		() => {
			const dir = packedApp(true)
			writeLauncher(dir, 'TimeToUnfix', 'linux')
			expect(existsSync(join(dir, 'TimeToUnfix.bin'))).toBe(true)
			expect(startedWith(dir, ['--render=job.json', 'a b.ttufx'], false)).toEqual([
				'--no-sandbox',
				'--render=job.json',
				'a b.ttufx',
			])
		},
	)

	posix('The launcher keeps the sandbox in an AppImage where user namespaces work', () => {
		const dir = packedApp(true)
		writeLauncher(dir, 'TimeToUnfix', 'linux')
		expect(startedWith(dir, ['plan.ttufx'], true)).toEqual(['plan.ttufx'])
	})

	posix('The launcher keeps the sandbox outside an AppImage', () => {
		const dir = packedApp(false)
		writeLauncher(dir, 'TimeToUnfix', 'linux')
		expect(startedWith(dir, ['plan.ttufx'], false)).toEqual(['plan.ttufx'])
	})

	it('Only the Linux package gets a launcher', () => {
		for (const platform of ['darwin', 'win32']) {
			const dir = packedApp(true)
			const before = readFileSync(join(dir, 'TimeToUnfix'), 'utf8')
			writeLauncher(dir, 'TimeToUnfix', platform)
			expect(existsSync(join(dir, 'TimeToUnfix.bin'))).toBe(false)
			expect(readFileSync(join(dir, 'TimeToUnfix'), 'utf8')).toBe(before)
		}
	})
})
