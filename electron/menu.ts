import { BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron'
import { keyFor } from './keys'

/** The commands a menu item can send to the page; the preload checks the same list. */
export const COMMANDS = ['undo', 'redo', 'duplicate', 'save', 'open'] as const
export type Command = (typeof COMMANDS)[number]

const isMac = process.platform === 'darwin'

/**
 * A menu item that stands for a command of the page. Its accelerator is shown and not registered
 * (`registerAccelerator: false`): the key goes to the page, whose own handler runs, so a command
 * has one path from the keyboard and cannot run twice. The click, with the mouse, presses that key in
 * the focused window.
 */
function command(
	id: Command,
	label: string,
	accelerator: string,
	send: (id: Command) => void,
): MenuItemConstructorOptions {
	return { id, label, accelerator, registerAccelerator: false, click: () => send(id) }
}

export function buildMenu(send: (id: Command) => void): Menu {
	const template: MenuItemConstructorOptions[] = [
		...(isMac ? [{ role: 'appMenu' } satisfies MenuItemConstructorOptions] : []),
		{
			label: 'File',
			submenu: [
				command('open', 'Open...', 'CmdOrCtrl+O', send),
				command('save', 'Save', 'CmdOrCtrl+S', send),
				{ type: 'separator' },
				isMac ? { role: 'close' } : { role: 'quit' },
			],
		},
		{
			label: 'Edit',
			submenu: [
				// No `undo` or `redo` role: those act on the page's text, not on the history of the board.
				command('undo', 'Undo', 'CmdOrCtrl+Z', send),
				command('redo', 'Redo', isMac ? 'Shift+CmdOrCtrl+Z' : 'CmdOrCtrl+Y', send),
				{ type: 'separator' },
				{ id: 'cut', role: 'cut' },
				{ id: 'copy', role: 'copy' },
				{ id: 'paste', role: 'paste' },
				{ type: 'separator' },
				command('duplicate', 'Duplicate', 'CmdOrCtrl+D', send),
			],
		},
		{ role: 'windowMenu' },
	]
	return Menu.buildFromTemplate(template)
}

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

export function installMenu(): void {
	Menu.setApplicationMenu(buildMenu(pressKeyInFocusedWindow))
}
