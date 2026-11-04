/** The commands of the menu that stand for a key of the page. */
export const COMMANDS = [
	'new',
	'undo',
	'redo',
	'selectAll',
	'duplicate',
	'group',
	'ungroup',
	'save',
	'saveAs',
	'export',
	'open',
	'help',
] as const
export type Command = (typeof COMMANDS)[number]

export interface KeyPress {
	keyCode: string
	modifiers: ('meta' | 'control' | 'shift')[]
}

/**
 * The key press a menu command stands for. The menu does what the keyboard does by sending this
 * key to the page (`webContents.sendInputEvent`): the page's own handler runs, for the focused
 * element, so one gesture is one undoable step, in a text as on the board (decision 0017).
 */
export function keyFor(command: Command, platform: NodeJS.Platform): KeyPress {
	const accel = platform === 'darwin' ? 'meta' : 'control'
	switch (command) {
		case 'new':
			return { keyCode: 'N', modifiers: [accel] }
		case 'undo':
			return { keyCode: 'Z', modifiers: [accel] }
		case 'redo':
			return platform === 'darwin'
				? { keyCode: 'Z', modifiers: ['meta', 'shift'] }
				: { keyCode: 'Y', modifiers: ['control'] }
		case 'selectAll':
			return { keyCode: 'A', modifiers: [accel] }
		case 'duplicate':
			return { keyCode: 'D', modifiers: [accel] }
		case 'group':
			return { keyCode: 'G', modifiers: [accel] }
		case 'ungroup':
			return { keyCode: 'G', modifiers: [accel, 'shift'] }
		case 'save':
			return { keyCode: 'S', modifiers: [accel] }
		case 'saveAs':
			return { keyCode: 'S', modifiers: [accel, 'shift'] }
		case 'export':
			return { keyCode: 'E', modifiers: [accel, 'shift'] }
		case 'open':
			return { keyCode: 'O', modifiers: [accel] }
		case 'help':
			// The character of the page's own listener: no modifier, and no accelerator shown.
			return { keyCode: '?', modifiers: [] }
	}
}
