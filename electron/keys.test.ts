import { describe, expect, it } from 'vitest'
import { keyFor } from './keys'

describe('The key a menu command stands for', () => {
	it('is the accelerator key of the platform and the key the board handles', () => {
		expect(keyFor('undo', 'darwin')).toEqual({ keyCode: 'Z', modifiers: ['meta'] })
		expect(keyFor('redo', 'darwin')).toEqual({ keyCode: 'Z', modifiers: ['meta', 'shift'] })
		expect(keyFor('duplicate', 'darwin')).toEqual({ keyCode: 'D', modifiers: ['meta'] })
		expect(keyFor('new', 'darwin')).toEqual({ keyCode: 'N', modifiers: ['meta'] })
		expect(keyFor('save', 'darwin')).toEqual({ keyCode: 'S', modifiers: ['meta'] })
		expect(keyFor('open', 'darwin')).toEqual({ keyCode: 'O', modifiers: ['meta'] })
		expect(keyFor('saveAs', 'darwin')).toEqual({ keyCode: 'S', modifiers: ['meta', 'shift'] })
		expect(keyFor('group', 'darwin')).toEqual({ keyCode: 'G', modifiers: ['meta'] })
		expect(keyFor('ungroup', 'darwin')).toEqual({
			keyCode: 'G',
			modifiers: ['meta', 'shift'],
		})
	})

	it('gives Select All the accelerator key of the platform', () => {
		expect(keyFor('selectAll', 'darwin')).toEqual({ keyCode: 'A', modifiers: ['meta'] })
		for (const platform of ['win32', 'linux'] as const)
			expect(keyFor('selectAll', platform)).toEqual({ keyCode: 'A', modifiers: ['control'] })
	})

	it('is Control elsewhere, with Ctrl+Y for redo', () => {
		for (const platform of ['win32', 'linux'] as const) {
			expect(keyFor('undo', platform)).toEqual({ keyCode: 'Z', modifiers: ['control'] })
			expect(keyFor('redo', platform)).toEqual({ keyCode: 'Y', modifiers: ['control'] })
			expect(keyFor('new', platform)).toEqual({ keyCode: 'N', modifiers: ['control'] })
			expect(keyFor('save', platform)).toEqual({ keyCode: 'S', modifiers: ['control'] })
			expect(keyFor('saveAs', platform)).toEqual({ keyCode: 'S', modifiers: ['control', 'shift'] })
			expect(keyFor('group', platform)).toEqual({ keyCode: 'G', modifiers: ['control'] })
			expect(keyFor('ungroup', platform)).toEqual({
				keyCode: 'G',
				modifiers: ['control', 'shift'],
			})
		}
	})

	it('presses Shift and the accelerator key with E for Export', () => {
		expect(keyFor('export', 'darwin')).toEqual({ keyCode: 'E', modifiers: ['meta', 'shift'] })
		for (const platform of ['win32', 'linux'] as const)
			expect(keyFor('export', platform)).toEqual({ keyCode: 'E', modifiers: ['control', 'shift'] })
	})

	it('presses the question mark with no modifier for Help', () => {
		// The `?` key is the character of the page's own listener, not a combination: no modifier,
		// and no accelerator in the menu (change `help-dialog`, design D8).
		for (const platform of ['darwin', 'win32', 'linux'] as const)
			expect(keyFor('help', platform)).toEqual({ keyCode: '?', modifiers: [] })
	})
})
