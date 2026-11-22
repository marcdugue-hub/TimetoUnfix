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
