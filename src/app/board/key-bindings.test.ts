import { describe, expect, it } from 'vitest'
import { commandFor, KEY_BINDINGS, type KeyBinding, type Platform } from './key-bindings'

/**
 * The bindings the page executes itself, or blocks the browser default of (change `help-dialog`,
 * design D4). The table is what the gateway reads on every key press; this test pins what it
 * answers, so that the shortcuts the Help dialog documents cannot drift from the handler.
 */

const other = (platform: Platform): Platform => (platform === 'darwin' ? 'other' : 'darwin')

const pressOf = (binding: KeyBinding) => ({
	key: binding.key,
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
