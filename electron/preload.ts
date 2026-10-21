import { contextBridge, ipcRenderer } from 'electron'

// A sandboxed preload cannot load other files of the shell, so the names below are repeated from
// main.ts and menu.ts on purpose; both sides check them.
const MENU_COMMAND = 'menu-command'
const COMMANDS: readonly string[] = ['undo', 'redo', 'duplicate', 'save', 'open']

/**
 * What the page may call (`window.ttufx`). The page never receives `ipcRenderer` or the IPC event:
 * a command reaches it as one plain string, and only a command of the list.
 */
contextBridge.exposeInMainWorld(
	'ttufx',
	Object.freeze({
		platform: process.platform,
		onMenuCommand(callback: (command: string) => void): () => void {
			const listener = (_event: unknown, command: unknown) => {
				if (typeof command === 'string' && COMMANDS.includes(command)) callback(command)
			}
			ipcRenderer.on(MENU_COMMAND, listener)
			return () => {
				ipcRenderer.removeListener(MENU_COMMAND, listener)
			}
		},
	}),
)
