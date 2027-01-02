import { afterEach, describe, expect, it, vi } from 'vitest'
import { FONTS, fontStack, loadFonts, SYSTEM_STACK } from './fonts'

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

/**
 * `loadFonts` runs before the first draw, so it must never reject: a woff2 that is missing, blocked
 * or cut makes `document.fonts.load` reject with a `NetworkError`, and a rejection here kept the
 * board from starting at all (spec `text-style`, design D3).
 */
describe('The loading of the fonts', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it('never rejects when a face fails to load', async () => {
		const load = vi.fn(() => Promise.reject(new Error('NetworkError')))
		vi.stubGlobal('document', { fonts: { load, ready: Promise.resolve() } })
		await expect(loadFonts()).resolves.toBeUndefined()
		// Every face is asked for, and one failure does not stop the others.
		expect(load).toHaveBeenCalledTimes(14)
	})

	it('never rejects when the wait for the faces fails', async () => {
		vi.stubGlobal('document', {
			fonts: {
				load: vi.fn(() => Promise.resolve([])),
				get ready(): Promise<void> {
					return Promise.reject(new Error('NetworkError'))
				},
			},
		})
		await expect(loadFonts()).resolves.toBeUndefined()
	})
})
