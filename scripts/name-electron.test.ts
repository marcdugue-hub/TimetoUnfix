import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nameElectron, patchPlist } from './name-electron'

const NAME = 'TimeToUnfix'

/** The `Info.plist` of an Electron bundle, trimmed to a few entries. */
const PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDisplayName</key>
	<string>Electron</string>
	<key>CFBundleExecutable</key>
	<string>Electron</string>
	<key>CFBundleIdentifier</key>
	<string>com.github.Electron</string>
	<key>CFBundleName</key>
	<string>Electron</string>
	<key>CFBundleVersion</key>
	<string>42.0.0</string>
</dict>
</plist>
`

const PLIST_PATH = ['node_modules', 'electron', 'dist', 'Electron.app', 'Contents', 'Info.plist']

/** A repository root in a temporary folder, with an Electron bundle holding `plist` (or none). */
function repoWith(plist: string | null): { root: string; file: string } {
	const root = mkdtempSync(join(tmpdir(), 'ttufx-name-'))
	const file = join(root, ...PLIST_PATH)
	if (plist !== null) {
		mkdirSync(dirname(file), { recursive: true })
		writeFileSync(file, plist)
	}
	return { root, file }
}

const never = () => {
	throw new Error('must not be called')
}

/** The entries of a plist as `key -> string`, to compare everything but the name. */
function entries(xml: string): Record<string, string> {
	const found: Record<string, string> = {}
	for (const m of xml.matchAll(/<key>([^<]+)<\/key>\s*<string>([^<]*)<\/string>/g)) {
		found[m[1] as string] = m[2] as string
	}
	return found
}

describe('The naming step changes only the name and can be repeated', () => {
	it('sets the display name and the bundle name and nothing else', () => {
		const patched = patchPlist(PLIST, NAME)
		const before = entries(PLIST)
		const after = entries(patched)
		expect(after.CFBundleName).toBe(NAME)
		expect(after.CFBundleDisplayName).toBe(NAME)
		expect({ ...after, CFBundleName: '', CFBundleDisplayName: '' }).toEqual({
			...before,
			CFBundleName: '',
			CFBundleDisplayName: '',
		})
		// The executable and the identifier are not the name: Electron finds its helpers by them.
		expect(after.CFBundleExecutable).toBe('Electron')
		expect(after.CFBundleIdentifier).toBe('com.github.Electron')
	})

	it('leaves a plist that already holds the name byte for byte as it is', () => {
		const once = patchPlist(PLIST, NAME)
		expect(patchPlist(once, NAME)).toBe(once)
	})

	it('adds the two entries to a plist that has neither', () => {
		const bare = PLIST.replace(
			/\t<key>CFBundleDisplayName<\/key>\n\t<string>Electron<\/string>\n/,
			'',
		).replace(/\t<key>CFBundleName<\/key>\n\t<string>Electron<\/string>\n/, '')
		expect(entries(bare).CFBundleName).toBeUndefined()
		const patched = patchPlist(bare, NAME)
		expect(entries(patched).CFBundleName).toBe(NAME)
		expect(entries(patched).CFBundleDisplayName).toBe(NAME)
		expect(entries(patched).CFBundleVersion).toBe('42.0.0')
		expect(patchPlist(patched, NAME)).toBe(patched)
	})

	it('names the bundle of a repository once, and a second run leaves the file as it was', () => {
		const { root, file } = repoWith(PLIST)
		const first = nameElectron({ root, platform: 'darwin', install: never, plutil: never })
		expect(first.changed).toBe(true)
		const afterFirst = readFileSync(file, 'utf8')
		expect(entries(afterFirst).CFBundleName).toBe(NAME)
		expect(entries(afterFirst).CFBundleDisplayName).toBe(NAME)
		const second = nameElectron({ root, platform: 'darwin', install: never, plutil: never })
		expect(second.changed).toBe(false)
		expect(readFileSync(file, 'utf8')).toBe(afterFirst)
	})

	it('ends without an error and creates no file when the binary is not there', () => {
		const { root, file } = repoWith(null)
		let installs = 0
		const result = nameElectron({
			root,
			platform: 'darwin',
			install: () => {
				installs += 1
				throw new Error('no network')
			},
			plutil: never,
		})
		expect(installs).toBe(1)
		expect(result.changed).toBe(false)
		expect(result.message).toMatch(/not downloaded yet/)
		expect(existsSync(file)).toBe(false)
		expect(readdirSync(root)).toEqual([])
	})

	it('names the bundle that the download has just made', () => {
		const { root, file } = repoWith(null)
		const result = nameElectron({
			root,
			platform: 'darwin',
			install: () => {
				mkdirSync(dirname(file), { recursive: true })
				writeFileSync(file, PLIST)
			},
			plutil: never,
		})
		expect(result.changed).toBe(true)
		expect(entries(readFileSync(file, 'utf8')).CFBundleName).toBe(NAME)
	})

	it('hands a plist in binary form to plutil', () => {
		const { root, file } = repoWith('bplist00\u0000\u0001')
		const calls: string[][] = []
		const result = nameElectron({
			root,
			platform: 'darwin',
			install: never,
			plutil: (args) => calls.push(args),
		})
		expect(result.changed).toBe(true)
		expect(calls).toEqual([
			['-replace', 'CFBundleName', '-string', NAME, file],
			['-replace', 'CFBundleDisplayName', '-string', NAME, file],
		])
	})
})

describe('The naming step touches nothing off macOS', () => {
	for (const platform of ['win32', 'linux'] as const) {
		it(`does nothing on ${platform}`, () => {
			const { root, file } = repoWith(PLIST)
			const result = nameElectron({ root, platform, install: never, plutil: never })
			expect(result.changed).toBe(false)
			expect(readFileSync(file, 'utf8')).toBe(PLIST)
		})

		it(`creates no file on ${platform} when there is no bundle`, () => {
			const { root } = repoWith(null)
			const result = nameElectron({ root, platform, install: never, plutil: never })
			expect(result.changed).toBe(false)
			expect(readdirSync(root)).toEqual([])
		})
	}
})
