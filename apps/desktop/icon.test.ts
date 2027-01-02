import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { applyDockIcon, dockIconPath, windowIcon } from './icon'

/**
 * The icon the shell gives to its windows and to the Dock (spec `desktop-packaging`, "The icon is
 * shown where the application shows one", change `app-icon`, design D5 and D6): Electron has no
 * getter for either icon, so the options the shell builds are what a test can check.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
/** The folder of the compiled shell, `apps/desktop/dist`, three levels under the root. */
const APP_DIR = join(ROOT, 'apps/desktop', 'dist')
const RESOURCES = join(ROOT, 'fake-resources')

describe('The icon is shown where the application shows one', () => {
	it('The window is given the icon on Linux and Windows', () => {
		for (const platform of ['linux', 'win32'] as const) {
			// A package: the resource that sits next to the application.
			expect(windowIcon(platform, true, RESOURCES, APP_DIR), platform).toBe(
				join(RESOURCES, 'icon.png'),
			)
			// Unpackaged: tooling/build/icon.png of the repository, which exists.
			const unpackaged = windowIcon(platform, false, RESOURCES, APP_DIR)
			expect(unpackaged, platform).toBe(join(ROOT, 'tooling/build', 'icon.png'))
			expect(existsSync(unpackaged ?? ''), platform).toBe(true)
		}
		// A macOS window has no icon: the Dock shows the one of the application.
		expect(windowIcon('darwin', true, RESOURCES, APP_DIR)).toBeUndefined()
		expect(windowIcon('darwin', false, RESOURCES, APP_DIR)).toBeUndefined()
	})

	it('The Dock shows the icon in development on macOS', () => {
		const path = dockIconPath('darwin', false, APP_DIR)
		expect(path).toBe(join(ROOT, 'tooling/build', 'icon.png'))
		expect(existsSync(path ?? '')).toBe(true)
		// A package gets its icon from its bundle, and no other system has a Dock.
		expect(dockIconPath('darwin', true, APP_DIR)).toBeUndefined()
		expect(dockIconPath('linux', false, APP_DIR)).toBeUndefined()
		expect(dockIconPath('win32', false, APP_DIR)).toBeUndefined()

		// The call itself, on a fake Dock: set once in development, never in a package.
		const calls: string[] = []
		const dock = { setIcon: (file: string) => void calls.push(file) }
		applyDockIcon(dock, 'darwin', false, APP_DIR)
		expect(calls).toEqual([join(ROOT, 'tooling/build', 'icon.png')])
		applyDockIcon(dock, 'darwin', true, APP_DIR)
		applyDockIcon(dock, 'linux', false, APP_DIR)
		expect(calls).toHaveLength(1)
		// No Dock object (every system but macOS) is no error.
		expect(() => applyDockIcon(undefined, 'darwin', false, APP_DIR)).not.toThrow()
	})
})
