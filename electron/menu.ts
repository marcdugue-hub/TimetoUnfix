import { app, BrowserWindow, Menu } from 'electron'
import { type Command, keyFor } from './keys'
import { labelsFor } from './labels'
import { menuTemplate } from './menu-template'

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

/** Installs the application menu, written in the language of the host (French, or English). */
export function installMenu(locale: string): void {
	Menu.setApplicationMenu(
		Menu.buildFromTemplate(
			menuTemplate({
				labels: labelsFor(locale),
				platform: process.platform,
				packaged: app.isPackaged,
				appName: app.name,
				send: pressKeyInFocusedWindow,
			}),
		),
	)
}
