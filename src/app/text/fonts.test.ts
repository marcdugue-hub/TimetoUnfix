import { describe, expect, it } from 'vitest'
import { FONTS, fontStack, SYSTEM_STACK } from './fonts'

/**
 * The catalogue of the four fonts bundled with the application (spec `text-style`, design D3). The
 * system font is the default and has no key of its own: an absent font means it.
 */
describe('The four bundled fonts', () => {
	it('holds inter, lora, caveat and jetbrains-mono in that order', () => {
		expect(FONTS.map((f) => f.key)).toEqual(['inter', 'lora', 'caveat', 'jetbrains-mono'])
	})

	it('names four distinct families', () => {
		const families = FONTS.map((f) => f.family)
		expect(families).toEqual(['Inter', 'Lora', 'Caveat', 'JetBrains Mono'])
		expect(new Set(families).size).toBe(4)
	})

	it('gives the system stack to an absent font and to a key the page does not know', () => {
		expect(fontStack(undefined)).toBe(SYSTEM_STACK)
		expect(fontStack('no-such-font')).toBe(SYSTEM_STACK)
	})

	it('leads the stack of each key with its family, backed by the system stack', () => {
		for (const font of FONTS) {
			expect(fontStack(font.key)).toBe(font.stack)
			expect(font.stack.startsWith(`"${font.family}"`)).toBe(true)
			expect(font.stack.endsWith(SYSTEM_STACK)).toBe(true)
		}
	})

	it('loads nothing from the network', () => {
		const stacks = [SYSTEM_STACK, ...FONTS.map((f) => f.stack)]
		for (const stack of stacks) {
			expect(stack).not.toMatch(/https?:|url\(|\/\//)
		}
	})
})
