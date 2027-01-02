// Gives the Electron bundle of node_modules the product name on macOS, so that the Dock, the menu
// bar, the application switcher and Activity Monitor say TimeToUnfix in the development launch
// (`npm run dev:desktop`, `npm run test:desktop`), where they would say "Electron". The menu bar
// and the switcher read the bundle name (`CFBundleName`, design D3 of the change app-name); the
// Dock reads the file name of the bundle the app was started from, so the step also makes
// `TimeToUnfix.app`, a relative link to `Electron.app`, and the launch goes through it
// (`devExecutable`, used by tooling/scripts/start-desktop.ts and the desktop smoke; decision 0085).
//   node tooling/scripts/name-electron.ts
// Pure text first (`patchPlist`), a small file step (`nameElectron`), a CLI entry below.
import { execFileSync } from 'node:child_process'
import {
	existsSync,
	lstatSync,
	readFileSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PRODUCT_NAME = 'TimeToUnfix'
/** The second path of the bundle: the Dock labels an app by the bundle it was started from. */
const NAMED_BUNDLE = `${PRODUCT_NAME}.app`
/** The two entries the Dock, the menu bar and Activity Monitor read the name from. */
const NAME_KEYS = ['CFBundleName', 'CFBundleDisplayName'] as const

export interface NameElectronOptions {
	/** The repository root: the bundle is under `node_modules/electron/dist/Electron.app`. */
	root: string
	platform: NodeJS.Platform
	/** Downloads the Electron binary (the same step as `prepackage`); it may throw. */
	install: () => void
	/** Runs `plutil` with these arguments, for a plist in binary form. */
	plutil: (args: string[]) => void
	/** The name to write; the product name by default. */
	name?: string
}

export interface NameResult {
	changed: boolean
	message: string
}

const escapeXml = (text: string) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** Sets `CFBundleName` and `CFBundleDisplayName` in the XML text of an `Info.plist`. */
export function patchPlist(xml: string, name: string): string {
	const value = escapeXml(name)
	let out = xml
	for (const key of NAME_KEYS) {
		const entry = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`)
		if (entry.test(out)) {
			out = out.replace(entry, (_match, open: string, close: string) => `${open}${value}${close}`)
			continue
		}
		// The key is absent: add the pair at the end of the top-level dictionary.
		const end = out.lastIndexOf('</dict>')
		if (end === -1) continue
		out = `${out.slice(0, end)}\t<key>${key}</key>\n\t<string>${value}</string>\n${out.slice(end)}`
	}
	return out
}

/** Names the Electron bundle of `root`, once and for all. Never throws for a tolerated case. */
export function nameElectron(options: NameElectronOptions): NameResult {
	const name = options.name ?? PRODUCT_NAME
	if (options.platform !== 'darwin') {
		return { changed: false, message: 'Not macOS: the Electron bundle keeps its name.' }
	}
	const bundle = join(options.root, 'node_modules', 'electron', 'dist', 'Electron.app')
	const plist = join(bundle, 'Contents', 'Info.plist')
	if (!existsSync(plist)) {
		try {
			options.install()
		} catch {
			// A download that fails is not an error of this step: the next run tries again.
		}
	}
	if (!existsSync(plist)) {
		return {
			changed: false,
			message: 'Electron is not downloaded yet: the name is applied at the next run.',
		}
	}
	const linked = linkNamedBundle(bundle)
	const bytes = readFileSync(plist)
	if (bytes.subarray(0, 6).toString('latin1') === 'bplist') {
		for (const key of NAME_KEYS) options.plutil(['-replace', key, '-string', name, plist])
	} else {
		const text = bytes.toString('utf8')
		const patched = patchPlist(text, name)
		if (patched === text) {
			return linked
				? { changed: true, message: `The Electron bundle now has the path ${NAMED_BUNDLE}.` }
				: { changed: false, message: `The Electron bundle is already named ${name}.` }
		}
		writeFileSync(plist, patched)
	}
	// LaunchServices caches the name of a bundle by its modification time.
	const now = new Date()
	utimesSync(bundle, now, now)
	return { changed: true, message: `The Electron bundle is now named ${name}.` }
}

/**
 * Makes `TimeToUnfix.app`, a relative link to `Electron.app`, beside the bundle (design D1 of the
 * change dock-name). An entry that already has that name is left as it is. True when it was made.
 */
function linkNamedBundle(bundle: string): boolean {
	const link = join(dirname(bundle), NAMED_BUNDLE)
	try {
		lstatSync(link)
		return false
	} catch {
		symlinkSync(basename(bundle), link)
		return true
	}
}

export interface DevExecutableOptions {
	/** The repository root. */
	root: string
	platform: NodeJS.Platform
	/** The executable the Electron package gives (`require('electron')`). */
	electronPath: string
}

/** The Electron executable the development launch starts (design D2 of the change dock-name). */
export function devExecutable(options: DevExecutableOptions): string {
	if (options.platform !== 'darwin') return options.electronPath
	const named = join(
		options.root,
		'node_modules',
		'electron',
		'dist',
		NAMED_BUNDLE,
		'Contents',
		'MacOS',
		'Electron',
	)
	return existsSync(named) ? named : options.electronPath
}

/** The arguments of the development launch: the application folder, then the given ones. */
export function launchArgs(args: string[]): string[] {
	return ['.', ...args]
}

function main(): number {
	const root = fileURLToPath(new URL('../..', import.meta.url))
	try {
		const result = nameElectron({
			root,
			platform: process.platform,
			install: () =>
				execFileSync(process.execPath, [join(root, 'node_modules', 'electron', 'install.js')], {
					cwd: root,
					stdio: 'inherit',
				}),
			plutil: (args) => {
				execFileSync('plutil', args)
			},
		})
		console.log(result.message)
	} catch (error) {
		// Naming is a nicety of the development launch: it never stops it.
		console.log(`The Electron bundle was left as it was: ${(error as Error).message}`)
	}
	return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exitCode = main()
}
