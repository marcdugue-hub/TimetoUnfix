import { execFileSync } from 'node:child_process'
import type { ElectronApplication } from '@playwright/test'

/** The native-key tests run only on macOS, on request, with the Accessibility permission. */
export const OS_KEYS = process.platform === 'darwin' && process.env.TTUFX_OS_KEYS === '1'
export const OS_KEYS_REASON =
	'Real OS keys: macOS only, run with TTUFX_OS_KEYS=1 (the terminal needs the Accessibility permission)'

function osa(script: string): string {
	return execFileSync('osascript', ['-e', script], { encoding: 'utf8', timeout: 10_000 }).trim()
}

/** Puts the app in front, so that the keys the test sends go to it and to nothing else. */
export function bringToFront(app: ElectronApplication): void {
	const pid = app.process().pid
	osa(
		`tell application "System Events" to set frontmost of (first process whose unix id is ${pid}) to true`,
	)
}

function assertFront(app: ElectronApplication): void {
	const pid = app.process().pid
	const front = osa(
		'tell application "System Events" to get unix id of first process whose frontmost is true',
	)
	if (Number(front) !== pid) throw new Error(`the app lost the focus (front process ${front})`)
}

/** A real key press through the system, as the keyboard sends it. */
export function osKey(
	app: ElectronApplication,
	key: string,
	mods: ('command' | 'shift' | 'control' | 'option')[] = [],
): void {
	assertFront(app)
	const using = mods.length ? ` using {${mods.map((m) => `${m} down`).join(', ')}}` : ''
	osa(`tell application "System Events" to keystroke "${key}"${using}`)
}

/** A real click on an item of the native menu bar. */
export function osMenu(app: ElectronApplication, menu: string, item: string): void {
	assertFront(app)
	const pid = app.process().pid
	osa(
		`tell application "System Events" to tell (first process whose unix id is ${pid}) to click menu item "${item}" of menu "${menu}" of menu bar 1`,
	)
}

/**
 * Whether this shell runs in a graphical login session of macOS, the only kind of session in which
 * the system registers running applications with LaunchServices and reports their names:
 * `launchctl managername` prints `Aqua` and `lsappinfo front` prints an application (`ASN:`).
 * It depends on the session only, never on the app under test (design of `flaky-desktop-tests`, D4).
 */
export function graphicalSession(): boolean {
	try {
		const manager = execFileSync('launchctl', ['managername'], { encoding: 'utf8' }).trim()
		if (manager !== 'Aqua') return false
		const front = execFileSync('lsappinfo', ['front'], { encoding: 'utf8' })
		return front.includes('ASN:')
	} catch {
		return false
	}
}

export const NO_GRAPHICAL_SESSION_REASON =
	'The system registers applications only in a graphical login session (launchctl managername is not Aqua, or lsappinfo reaches no application): there is no system name to read from this shell'

/**
 * The name in the output of `lsappinfo info -only name`, in the two formats seen so far: a
 * `"LSDisplayName"="X"` line (the macOS on which decision 0056 checked the test), else the leading
 * quoted value of the header, `"X" ASN:…` (macOS 27.2), which is the value of the requested key
 * (`[ NULL ]` there means no name). Empty when neither gives one.
 */
function nameInInfo(info: string): string {
	const line = /"LSDisplayName"="([^"]*)"/.exec(info)
	if (line) return line[1] ?? ''
	return /^\s*"([^"]*)"\s+ASN:/.exec(info)?.[1] ?? ''
}

/**
 * The name LaunchServices knows the running application by: the one the menu bar and the
 * application switcher show (the Dock labels it by its bundle path, see `systemBundlePath`). Empty
 * while the application is not registered yet.
 */
export function systemName(pid: number): string {
	try {
		const asn = execFileSync('lsappinfo', ['find', `pid=${pid}`], { encoding: 'utf8' }).trim()
		if (!asn) return ''
		const info = execFileSync('lsappinfo', ['info', '-only', 'name', asn], { encoding: 'utf8' })
		return nameInInfo(info)
	} catch {
		return ''
	}
}

/**
 * The bundle path LaunchServices registered the running application from, read in the output of
 * `lsappinfo info -only bundlepath`, in the two formats of `nameInInfo`. Empty while it is not
 * registered.
 */
export function systemBundlePath(pid: number): string {
	try {
		const asn = execFileSync('lsappinfo', ['find', `pid=${pid}`], { encoding: 'utf8' }).trim()
		if (!asn) return ''
		const info = execFileSync('lsappinfo', ['info', '-only', 'bundlepath', asn], {
			encoding: 'utf8',
		})
		// `bundle path="<path>"` (macOS 27.2), or `"LSBundlePath"="<path>"` as the name is printed on
		// other versions (see `nameInInfo`).
		return /(?:bundle path|"LSBundlePath")\s*=\s*"([^"]*)"/.exec(info)?.[1] ?? ''
	} catch {
		return ''
	}
}
