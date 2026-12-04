import { describe, expect, it } from 'vitest'
import { rememberedName, rememberName } from './guestName'

/** A storage in memory. */
function memory() {
	const items = new Map<string, string>()
	return {
		items,
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => {
			items.set(key, value)
		},
	}
}

/** A storage whose every access throws, as a blocked one does. */
const blocked = {
	getItem: (): string | null => {
		throw new Error('blocked')
	},
	setItem: (): void => {
		throw new Error('blocked')
	},
}

describe('The remembered guest name (change guest-links, design D7)', () => {
	it('gives back the name remembered last', () => {
		const storage = memory()
		rememberName(storage, 'Ada')
		expect(storage.items.get('ttufx.guestName')).toBe('Ada')
		expect(rememberedName(storage)).toBe('Ada')
		rememberName(storage, 'Grace')
		expect(rememberedName(storage)).toBe('Grace')
	})

	it('gives an empty name when nothing is remembered', () => {
		expect(rememberedName(memory())).toBe('')
		expect(rememberedName(null)).toBe('')
	})

	it('gives an empty name and remembers nothing with a blocked storage', () => {
		expect(rememberedName(blocked)).toBe('')
		expect(() => rememberName(blocked, 'Ada')).not.toThrow()
	})
})
