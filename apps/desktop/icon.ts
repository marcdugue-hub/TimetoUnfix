import { join } from 'node:path'

/**
 * The icon of the windows and of the Dock (spec `desktop-packaging`, "The icon is shown where the
 * application shows one", change `app-icon`, design D5). Two pure functions and one small call, so
 * that the choice is tested without Electron; nothing here goes through the page.
 *
 * `appDir` is the folder of the compiled shell, `apps/desktop/dist`: the repository root is two levels
 * above it.
 */

/** `tooling/build/icon.png` of the repository, for an application that is not packaged. */
function sourceIcon(appDir: string): string {
	return join(appDir, '..', '..', '..', 'tooling/build', 'icon.png')
}

/**
 * The image a window is given: the resource of the package (`extraResources`) or `tooling/build/icon.png`
 * unpackaged, on Linux and Windows. A macOS window has no icon, the Dock shows the application's.
 */
export function windowIcon(
	platform: NodeJS.Platform,
	packaged: boolean,
	resourcesPath: string,
	appDir: string,
): string | undefined {
	if (platform !== 'linux' && platform !== 'win32') return undefined
	return packaged ? join(resourcesPath, 'icon.png') : sourceIcon(appDir)
}

/**
 * The Dock icon to set: `tooling/build/icon.png` on macOS when the application is not packaged. A package
 * gets its icon from its bundle, and setting it would replace the system's own rendering.
 */
export function dockIconPath(
	platform: NodeJS.Platform,
	packaged: boolean,
	appDir: string,
): string | undefined {
	return platform === 'darwin' && !packaged ? sourceIcon(appDir) : undefined
}

/** Sets the Dock icon when there is one to set; `dock` is `app.dock`, absent off macOS. */
export function applyDockIcon(
	dock: { setIcon(path: string): void } | undefined,
	platform: NodeJS.Platform,
	packaged: boolean,
	appDir: string,
): void {
	const path = dockIconPath(platform, packaged, appDir)
	if (dock && path) dock.setIcon(path)
}
