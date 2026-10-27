import { app, BrowserWindow, Menu } from 'electron'
import { type Command, keyFor } from './keys'
import { LABELS, type MenuLanguage, menuLanguage } from './labels'
import { menuTemplate } from './menu-template'
import type { Windows } from './registry'

/**
 * A command of the menu, as the keyboard would give it: the key it stands for goes to the page of
 * the window that has the focus, which runs its own handler (see `keyFor`).
 */
export function pressKeyInFocusedWindow(id: Command): void {
	const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
	if (!win) return
	const { keyCode, modifiers } = keyFor(id, process.platform)
	win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
	win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
}

/** The windows' memory, and the locale the menu falls back to; set once, at ready. */
let windows: Windows | undefined
let hostLocale = 'en'
/** The language the installed menu is written in, so that a rebuild between two windows of one
 * language does nothing at all (design D5). */
let installed: MenuLanguage | null = null

/**
 * Installs the application menu at ready, in the language of the document of the focused window
 * (spec `desktop-shell`, "The menu follows the language of the document of the focused window").
 * Electron holds one menu per process, so the menu is the one of the window the user is looking
 * at; `refreshMenu` rebuilds it when the focus or that document's language changes.
 */
export function installMenu(registry: Windows): void {
	windows = registry
	hostLocale = app.getLocale()
	installed = null
	refreshMenu()
}

/**
 * Rebuilds the application menu in the language of the document of `win`, of the focused window
 * when none is given, or of the host when that document records none. Rebuilding is data: one
 * pure template and `setApplicationMenu` — no window, no document, no IPC to the page, no file. It
 * returns early when the language it would install is the one already there, so a focus change
 * between two windows of one language rebuilds nothing.
 */
export function refreshMenu(win?: BrowserWindow): void {
	if (!windows) return
	const target = win ?? BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
	const language = menuLanguage(hostLocale, target && windows.languageOf(target.webContents))
	if (language === installed) return
	installed = language
	Menu.setApplicationMenu(
		Menu.buildFromTemplate(
			menuTemplate({
				labels: LABELS[language],
				platform: process.platform,
				packaged: app.isPackaged,
				appName: app.name,
				send: pressKeyInFocusedWindow,
			}),
		),
	)
}
