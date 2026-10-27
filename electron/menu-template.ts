import type { MenuItemConstructorOptions } from 'electron'
import { devToolsAllowed } from './hook'
import { type Command, keyFor } from './keys'
import type { MenuLabels } from './labels'

export type MenuItem = MenuItemConstructorOptions

export interface MenuOptions {
	labels: MenuLabels
	platform: NodeJS.Platform
	packaged: boolean
	/** The name of the application, the title of the first menu on macOS. */
	appName: string
	/** Does what the command's key does, in the focused window. */
	send: (command: Command) => void
}

/** The accelerator a command shows, in Electron's notation. */
function accelerator(command: Command, platform: NodeJS.Platform): string {
	const { keyCode, modifiers } = keyFor(command, platform)
	const shift = modifiers.includes('shift') ? 'Shift+' : ''
	return `${shift}CmdOrCtrl+${keyCode}`
}

/**
 * A menu item that stands for a command of the page. Its accelerator is shown and not registered
 * (`registerAccelerator: false`): the key goes to the page, whose own handler runs, so a command
 * has one path from the keyboard and cannot run twice. The click, with the mouse, presses that key
 * in the focused window (decision 0017, M1).
 */
function command(id: Command, label: string, o: MenuOptions): MenuItem {
	return {
		id,
		label,
		accelerator: accelerator(id, o.platform),
		registerAccelerator: false,
		click: () => o.send(id),
	}
}

/**
 * A menu item that stands for a character of the page, not for a combination: it shows no
 * accelerator and registers none, because the `?` key of Help is not a shortcut (change
 * `help-dialog`, design D8). Its click still presses that character in the focused window, so the
 * entry and the key have one path.
 */
function character(id: Command, label: string, o: MenuOptions): MenuItem {
	return {
		id,
		label,
		registerAccelerator: false,
		click: () => o.send(id),
	}
}

/**
 * The application menu as data: the words come from `labels` (the host's language), the commands
 * from the keys of the page. Pure, so that its shape is tested without Electron.
 */
export function menuTemplate(o: MenuOptions): MenuItem[] {
	const { labels: l, platform } = o
	const isMac = platform === 'darwin'
	return [
		...(isMac
			? [
					{
						label: o.appName,
						submenu: [
							{ role: 'about', label: `${l.about} ${o.appName}` },
							{ type: 'separator' },
							{ role: 'hide', label: l.hide },
							{ role: 'hideOthers', label: l.hideOthers },
							{ role: 'unhide', label: l.showAll },
							{ type: 'separator' },
							{ role: 'quit', label: l.quit },
						],
					} satisfies MenuItem,
				]
			: []),
		{
			label: l.file,
			submenu: [
				command('new', l.new, o),
				command('open', l.open, o),
				{ type: 'separator' },
				command('save', l.save, o),
				command('saveAs', l.saveAs, o),
				{ type: 'separator' },
				isMac ? { role: 'close', label: l.close } : { role: 'quit', label: l.quit },
			],
		},
		{
			label: l.edit,
			submenu: [
				// No `undo` or `redo` role: those act on the page's text, not on the history of the board.
				command('undo', l.undo, o),
				command('redo', l.redo, o),
				{ type: 'separator' },
				{ id: 'cut', role: 'cut', label: l.cut },
				{ id: 'copy', role: 'copy', label: l.copy },
				{ id: 'paste', role: 'paste', label: l.paste },
				command('selectAll', l.selectAll, o),
				{ type: 'separator' },
				command('duplicate', l.duplicate, o),
				command('group', l.group, o),
				command('ungroup', l.ungroup, o),
			],
		},
		...(devToolsAllowed(o.packaged)
			? [
					{
						label: l.view,
						submenu: [{ id: 'devtools', role: 'toggleDevTools', label: l.toggleDevTools }],
					} satisfies MenuItem,
				]
			: []),
		{
			label: l.window,
			role: 'window',
			submenu: [
				{ role: 'minimize', label: l.minimize },
				{ role: 'zoom', label: l.zoom },
				...(isMac ? [{ type: 'separator' } as const, { role: 'front' } as const] : []),
				{ role: 'close', label: l.close },
			],
		},
		// The Help menu is the last one of the bar on every platform, and holds one entry today
		// (change `help-dialog`, spec `desktop-shell`).
		{
			label: l.help,
			submenu: [character('help', l.help, o)],
		},
	]
}
