import { describe, expect, it } from 'vitest'
import {
	commandFor,
	KEY_BINDINGS,
	type KeyBinding,
	type Platform,
	presentationAction,
} from './key-bindings'

/**
 * The bindings the page executes itself, or blocks the browser default of (change `help-dialog`,
 * design D4). The table is what the gateway reads on every key press; this test pins what it
 * answers, so that the shortcuts the Help dialog documents cannot drift from the handler.
 */

const other = (platform: Platform): Platform => (platform === 'darwin' ? 'other' : 'darwin')

const pressOf = (binding: KeyBinding) => ({
	key: binding.key,
	code: binding.code,
	accel: binding.accel,
	shift: binding.shift,
	alt: binding.alt,
	ctrl: binding.ctrl,
})

describe('The key bindings of the page', () => {
	it('answers the command of each of its bindings', () => {
		for (const { command, keys } of KEY_BINDINGS) {
			for (const binding of keys) {
				const platforms: Platform[] = binding.platform ? [binding.platform] : ['darwin', 'other']
				for (const platform of platforms) {
					expect(commandFor(pressOf(binding), platform), `${command} on ${platform}`).toBe(command)
				}
				if (binding.platform) {
					expect(commandFor(pressOf(binding), other(binding.platform)), command).toBeNull()
				}
			}
		}
	})

	it('answers nothing for a key it does not know', () => {
		for (const press of [
			{ key: 'q' },
			{ key: 'enter' },
			{ key: 'escape' },
			{ key: '?' },
			{ key: 'a', accel: true, alt: true },
			{ key: 'g', accel: true, alt: true },
			{ key: 'd', accel: true, alt: true },
		]) {
			expect(commandFor(press, 'darwin'), JSON.stringify(press)).toBeNull()
		}
	})

	it('needs the accelerator key for the file commands', () => {
		for (const key of ['n', 'o', 's']) {
			expect(commandFor({ key }, 'darwin'), key).toBeNull()
			expect(commandFor({ key }, 'other'), key).toBeNull()
		}
	})

	it('carries the modifiers of the commands of the core', () => {
		for (const key of ['z', 'y', 'd', 'g', 'a']) {
			expect(commandFor({ key }, 'darwin'), key).toBeNull()
			expect(commandFor({ key }, 'other'), key).toBeNull()
		}
		// Shift makes Save As and Ungroup; it does not make Save or Group.
		expect(commandFor({ key: 's', accel: true, shift: true }, 'darwin')).toBe('saveAs')
		expect(commandFor({ key: 's', accel: true }, 'darwin')).toBe('save')
		expect(commandFor({ key: 'g', accel: true, shift: true }, 'darwin')).toBe('ungroup')
		expect(commandFor({ key: 'g', accel: true }, 'darwin')).toBe('group')
	})

	it('reads redo as the combination of its platform', () => {
		expect(commandFor({ key: 'z', accel: true, shift: true }, 'darwin')).toBe('redo')
		expect(commandFor({ key: 'z', accel: true, shift: true }, 'other')).toBe('redo')
		expect(commandFor({ key: 'y', accel: true, ctrl: true }, 'other')).toBe('redo')
		expect(commandFor({ key: 'y', accel: true, shift: true, ctrl: true }, 'other')).toBeNull()
	})

	it('changes the page with Page Up and Page Down, with no modifier', () => {
		for (const platform of ['darwin', 'other'] as const) {
			expect(commandFor({ key: 'pageup' }, platform), platform).toBe('previousPage')
			expect(commandFor({ key: 'pagedown' }, platform), platform).toBe('nextPage')
			// `KeyboardEvent.key` is "PageUp" / "PageDown" on every layout; the gateway lowercases it.
			expect(commandFor({ key: 'PageDown' }, platform), platform).toBe('nextPage')
			for (const key of ['pageup', 'pagedown']) {
				for (const mod of [{ shift: true }, { alt: true }, { accel: true }, { ctrl: true }]) {
					expect(commandFor({ key, ...mod }, platform), `${key} ${JSON.stringify(mod)}`).toBeNull()
				}
			}
		}
	})

	it('gives no two commands the same binding', () => {
		const seen = new Set<string>()
		for (const { command, keys } of KEY_BINDINGS) {
			for (const binding of keys) {
				const id = [
					binding.key,
					binding.code,
					binding.accel === true,
					binding.shift === true,
					binding.alt === true,
					binding.ctrl === true,
					binding.platform ?? 'every',
				].join('|')
				expect(seen.has(id), `${command} repeats ${id}`).toBe(false)
				seen.add(id)
			}
		}
	})
})

describe('The four commands have keyboard shortcuts', () => {
	const PLATFORMS: Platform[] = ['darwin', 'other']

	it('brings to front with the right bracket and sends to back with the left one', () => {
		for (const platform of PLATFORMS) {
			expect(commandFor({ key: ']', code: 'BracketRight' }, platform), platform).toBe(
				'bringToFront',
			)
			expect(commandFor({ key: '[', code: 'BracketLeft' }, platform), platform).toBe('sendToBack')
		}
	})

	it('steps with Alt and the physical bracket keys, whatever they type', () => {
		// Windows and Linux type the bracket with Alt; macOS types a quotation mark.
		expect(commandFor({ key: ']', code: 'BracketRight', alt: true }, 'other')).toBe('bringForward')
		expect(commandFor({ key: '‘', code: 'BracketRight', alt: true }, 'darwin')).toBe('bringForward')
		expect(commandFor({ key: '[', code: 'BracketLeft', alt: true }, 'other')).toBe('sendBackward')
		expect(commandFor({ key: '“', code: 'BracketLeft', alt: true }, 'darwin')).toBe('sendBackward')
	})

	it('reads a bracket typed with modifiers on another layout', () => {
		// The French layout of macOS: Alt and Shift with the key 5 type the left bracket.
		expect(commandFor({ key: '[', code: 'Digit5', alt: true, shift: true }, 'darwin')).toBe(
			'sendToBack',
		)
		expect(commandFor({ key: ']', code: 'Minus', alt: true, shift: true }, 'darwin')).toBe(
			'bringToFront',
		)
		// AltGr on Windows and Linux is Ctrl and Alt together, which is not the accelerator.
		expect(
			commandFor({ key: '[', code: 'Digit5', alt: true, ctrl: true, accel: true }, 'other'),
		).toBe('sendToBack')
	})

	it('runs no stacking command with the accelerator key', () => {
		const right = { key: ']', code: 'BracketRight' }
		const left = { key: '[', code: 'BracketLeft' }
		expect(commandFor(right, 'darwin')).toBe('bringToFront')
		expect(commandFor({ ...right, accel: true }, 'darwin')).toBeNull()
		expect(commandFor({ ...right, accel: true, alt: true }, 'darwin')).toBeNull()
		expect(commandFor({ ...right, accel: true, ctrl: true }, 'other')).toBeNull()
		expect(commandFor({ ...left, accel: true, ctrl: true }, 'other')).toBeNull()
	})

	it('opens the context menu with Shift and F10 and with the Menu key', () => {
		for (const platform of PLATFORMS) {
			expect(commandFor({ key: 'F10', shift: true }, platform), platform).toBe('contextMenu')
			expect(commandFor({ key: 'ContextMenu' }, platform), platform).toBe('contextMenu')
			expect(commandFor({ key: 'F10' }, platform), platform).toBeNull()
		}
	})
})

describe('The presentation starts from the panel, the keyboard and the menu', () => {
	it('The shortcut starts at the first slide', () => {
		// Cmd+Enter on macOS, Ctrl+Enter elsewhere (where the accelerator is the Control key).
		expect(commandFor({ key: 'enter', accel: true }, 'darwin')).toBe('present')
		expect(commandFor({ key: 'enter', accel: true, ctrl: true }, 'other')).toBe('present')
		for (const platform of ['darwin', 'other'] as const) {
			expect(commandFor({ key: 'enter' }, platform), platform).toBeNull()
			expect(commandFor({ key: 'enter', accel: true, shift: true }, platform), platform).toBeNull()
			expect(commandFor({ key: 'enter', accel: true, alt: true }, platform), platform).toBeNull()
		}
		// The physical Control key on macOS is not the accelerator.
		expect(commandFor({ key: 'enter', ctrl: true }, 'darwin')).toBeNull()
	})
})

describe('The keys and the click move through the slides', () => {
	it('Right, Down, Page Down and Space go to the next slide', () => {
		for (const key of ['ArrowRight', 'ArrowDown', 'PageDown', ' ']) {
			expect(presentationAction({ key }), key).toBe('next')
			expect(presentationAction({ key, shift: true }), key).toBeNull()
			expect(presentationAction({ key, accel: true }), key).toBeNull()
		}
	})

	it('Left, Up, Page Up and Backspace go to the previous slide', () => {
		for (const key of ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']) {
			expect(presentationAction({ key }), key).toBe('previous')
			expect(presentationAction({ key, alt: true }), key).toBeNull()
			expect(presentationAction({ key, ctrl: true }), key).toBeNull()
		}
	})

	it('Home and End go to the first and the last slide', () => {
		expect(presentationAction({ key: 'Home' })).toBe('first')
		expect(presentationAction({ key: 'End' })).toBe('last')
		expect(presentationAction({ key: 'End', shift: true })).toBeNull()
		// Escape ends the presentation; any other key has no action.
		expect(presentationAction({ key: 'Escape' })).toBe('exit')
		for (const key of ['Delete', 'Tab', '?', 'a', 'Enter'])
			expect(presentationAction({ key }), key).toBeNull()
	})
})

describe('The highlighter draws over the slides until the end', () => {
	it('H turns the highlighter on and off', () => {
		// The physical key: QWERTY and AZERTY type h there, another layout another character.
		expect(presentationAction({ key: 'h', code: 'KeyH' })).toBe('highlighter')
		expect(presentationAction({ key: 'H', code: 'KeyH' })).toBe('highlighter')
		expect(presentationAction({ key: 'р', code: 'KeyH' })).toBe('highlighter')
		expect(presentationAction({ key: 'e', code: 'KeyE' })).toBe('erase')
		expect(presentationAction({ key: 'у', code: 'KeyE' })).toBe('erase')
		expect(presentationAction({ key: 'h', code: 'KeyH', accel: true })).toBeNull()
		expect(presentationAction({ key: 'h', code: 'KeyJ' })).toBeNull()
	})
})

/** H and V, the keys of the Hand tool (change `hand-tool`, design D2). */
describe('The Hand tool keys', () => {
	it('H is the Hand tool and V the selection tool on both platforms', () => {
		for (const platform of ['darwin', 'other'] as const) {
			expect(commandFor({ key: 'h' }, platform)).toBe('handTool')
			expect(commandFor({ key: 'H' }, platform)).toBe('handTool')
			expect(commandFor({ key: 'v' }, platform)).toBe('selectTool')
		}
	})

	it('H or V with a modifier is neither', () => {
		for (const platform of ['darwin', 'other'] as const) {
			for (const key of ['h', 'v']) {
				for (const mod of [{ accel: true }, { ctrl: true }, { shift: true }, { alt: true }]) {
					expect(commandFor({ key, ...mod }, platform), `${key} ${JSON.stringify(mod)}`).toBeNull()
				}
			}
		}
	})
})

/** The accelerator with `=`, `-` and `0` (change `zoom-shortcuts-fit`, design D1). */
describe('The zoom shortcuts step and reset the zoom', () => {
	const PLATFORMS: Platform[] = ['darwin', 'other']
	// On Windows and Linux the accelerator is the physical Control key, so a real press carries both.
	const accel = (platform: Platform) =>
		platform === 'darwin' ? { accel: true } : { accel: true, ctrl: true }

	it('zooms in with the accelerator and = or +, typed or physical, with or without Shift', () => {
		for (const platform of PLATFORMS) {
			for (const press of [
				{ key: '=' },
				{ key: '+' },
				{ key: '+', shift: true },
				{ key: '=', shift: true },
				{ key: '≠', code: 'Equal' },
				{ key: '+', code: 'NumpadAdd' },
			]) {
				expect(
					commandFor({ ...press, ...accel(platform) }, platform),
					`${platform} ${JSON.stringify(press)}`,
				).toBe('zoomIn')
			}
		}
	})

	it('zooms out with the accelerator and -, typed or physical', () => {
		for (const platform of PLATFORMS) {
			for (const press of [
				{ key: '-' },
				{ key: '_', code: 'Minus', shift: true },
				{ key: '–', code: 'Minus' },
				{ key: '-', code: 'NumpadSubtract' },
			]) {
				expect(
					commandFor({ ...press, ...accel(platform) }, platform),
					`${platform} ${JSON.stringify(press)}`,
				).toBe('zoomOut')
			}
		}
	})

	it('sets 100 % with the accelerator and 0, typed or physical', () => {
		for (const platform of PLATFORMS) {
			for (const press of [
				{ key: '0' },
				{ key: 'à', code: 'Digit0' },
				{ key: '0', shift: true },
				{ key: '0', code: 'Numpad0' },
			]) {
				expect(
					commandFor({ ...press, ...accel(platform) }, platform),
					`${platform} ${JSON.stringify(press)}`,
				).toBe('zoomReset')
			}
		}
	})

	it('is no zoom shortcut with Alt, with no accelerator or with the Control key alone on macOS', () => {
		// These pass as soon as they are written: they pin the boundary the binding must not cross.
		for (const key of ['=', '+', '-', '0']) {
			for (const platform of PLATFORMS) {
				expect(
					commandFor({ key, ...accel(platform), alt: true }, platform),
					`${key} Alt`,
				).toBeNull()
				expect(commandFor({ key }, platform), `${key} plain`).toBeNull()
			}
			expect(commandFor({ key, ctrl: true }, 'darwin'), `${key} Control on macOS`).toBeNull()
		}
	})
})

/** Shift with the physical keys 1 and 2 (change `zoom-shortcuts-fit`, design D1). */
describe('The fit keys are the physical keys and act on the board', () => {
	const PLATFORMS: Platform[] = ['darwin', 'other']

	it('fits the content with Shift and the physical key 1, whatever it types', () => {
		for (const platform of PLATFORMS) {
			for (const key of ['!', '&', '1']) {
				expect(
					commandFor({ key, code: 'Digit1', shift: true }, platform),
					`${platform} ${key}`,
				).toBe('fitContent')
			}
		}
	})

	it('fits the selection with Shift and the physical key 2, whatever it types', () => {
		for (const platform of PLATFORMS) {
			for (const key of ['@', 'é', '2']) {
				expect(
					commandFor({ key, code: 'Digit2', shift: true }, platform),
					`${platform} ${key}`,
				).toBe('fitSelection')
			}
		}
	})

	it('is no fit key without Shift, with the accelerator, with Alt, or on another key', () => {
		// These pass as soon as they are written: they pin the boundary the binding must not cross.
		for (const platform of PLATFORMS) {
			for (const code of ['Digit1', 'Digit2']) {
				const key = code === 'Digit1' ? '1' : '2'
				expect(commandFor({ key, code }, platform), `${platform} ${code} plain`).toBeNull()
				expect(
					commandFor({ key, code, shift: true, accel: true, ctrl: platform === 'other' }, platform),
					`${platform} ${code} accelerator`,
				).toBeNull()
				expect(
					commandFor({ key, code, shift: true, alt: true }, platform),
					`${platform} ${code} Alt`,
				).toBeNull()
			}
			expect(commandFor({ key: '#', code: 'Digit3', shift: true }, platform), platform).toBeNull()
		}
	})
})
