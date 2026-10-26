import { describe, expect, it } from 'vitest'
import { groupButton } from './composition'

describe('The Group/Ungroup button of the composition palette', () => {
	it('shows Ungroup for exactly one selected group', () => {
		expect(groupButton(1, 1)).toBe('ungroup')
	})

	it('shows Group for two units and no group', () => {
		expect(groupButton(2, 0)).toBe('group')
	})

	it('shows Group for a group selected with another unit', () => {
		expect(groupButton(2, 1)).toBe('group')
	})

	it('shows Group for three units including a nested group', () => {
		expect(groupButton(3, 2)).toBe('group')
	})
})
