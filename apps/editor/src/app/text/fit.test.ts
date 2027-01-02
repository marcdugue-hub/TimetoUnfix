import { describe, expect, it } from 'vitest'
import { type ContentMeasure, FitCache, fitFontSize, neededHeight, type TextSpec } from './fit'

const SPEC: TextSpec = {
	minFont: 8,
	maxFont: 72,
	padding: 12,
	lineHeight: 1.3,
	area: { top: 0, right: 0, bottom: 0, left: 0 },
	align: 'left',
	color: '#1f1f1f',
	grow: true,
	opensOnCreate: true,
	placement: { type: 'inside' },
	plain: false,
}

/**
 * A fake layout: every character is half a font size wide, and a line is `lineHeight` font sizes
 * high. The real one is the browser's; what is tested here is the search, not the layout.
 */
function fake(
	characters: number,
	calls: { n: number } = { n: 0 },
	longestWord = 1,
): ContentMeasure {
	return {
		wordWidth: (fontSize) => longestWord * fontSize * 0.5,
		height(fontSize, width) {
			calls.n++
			const perLine = Math.max(1, Math.floor(width / (fontSize * 0.5)))
			const lines = Math.max(1, Math.ceil(characters / perLine))
			return lines * fontSize * SPEC.lineHeight
		},
	}
}

/** A text of `characters` whose longest word has `longestWord` characters. */
const withWord = (characters: number, longestWord: number) =>
	fake(characters, { n: 0 }, longestWord)

/** The answer by brute force: the largest whole size that fits, from 72 down. */
function brute(measure: ContentMeasure, w: number, h: number): number {
	for (let size = SPEC.maxFont; size > SPEC.minFont; size--) {
		if (measure.height(size, w - 2 * SPEC.padding) <= h - 2 * SPEC.padding) return size
	}
	return SPEC.minFont
}

describe('Fit of the font size from a hint', () => {
	it('gives the same size as the search with no hint, whatever the hint', () => {
		for (const characters of [1, 20, 80, 300, 1200]) {
			for (const longestWord of [1, 8, 30]) {
				for (const [w, h] of [
					[200, 200],
					[120, 90],
					[400, 150],
					[60, 60],
					[800, 800],
				] as const) {
					const measure = withWord(characters, longestWord)
					const expected = fitFontSize(measure, SPEC, w, h)
					for (const hint of [0, 8, 9, 20, expected - 1, expected, expected + 1, 50, 72, 100]) {
						expect(
							fitFontSize(measure, SPEC, w, h, hint),
							`${characters} chars, word ${longestWord}, ${w}x${h}, hint ${hint}`,
						).toBe(expected)
					}
				}
			}
		}
	})

	it('measures less when the hint is the answer or next to it', () => {
		const answer = fitFontSize(fake(300), SPEC, 200, 200)
		for (const hint of [answer, answer - 1, answer + 1]) {
			const calls = { n: 0 }
			expect(fitFontSize(fake(300, calls), SPEC, 200, 200, hint)).toBe(answer)
			expect(calls.n, `hint ${hint}`).toBeLessThanOrEqual(4)
		}
	})
})

describe('Fit of the font size', () => {
	it('does not count a size at which a word would be broken', () => {
		// 20 characters: the height alone allows 40 and more, but a word of 20 characters is
		// 10 font sizes wide and the content is 176 wide, so the word is whole up to size 17.
		const measure = withWord(20, 20)
		expect(measure.height(40, 176)).toBeLessThanOrEqual(176)
		expect(fitFontSize(measure, SPEC, 200, 200)).toBe(17)
	})

	it('breaks a word only when it does not fit even at the smallest size', () => {
		// 100 characters wide is 400 at size 8, wider than the 176 of the content.
		expect(fitFontSize(withWord(100, 100), SPEC, 200, 200)).toBe(
			brute(withWord(100, 100), 200, 200),
		)
	})

	it('keeps the height rule when the words are short', () => {
		expect(fitFontSize(withWord(120, 5), SPEC, 200, 200)).toBe(
			fitFontSize(fake(120), SPEC, 200, 200),
		)
	})

	it('gives the largest whole size at which the text fits', () => {
		for (const characters of [1, 3, 20, 80, 300, 1200]) {
			for (const [w, h] of [
				[200, 200],
				[120, 90],
				[400, 150],
				[60, 60],
				[800, 800],
			] as const) {
				const measure = fake(characters)
				const size = fitFontSize(measure, SPEC, w, h)
				expect(Number.isInteger(size), `${characters} in ${w}x${h}`).toBe(true)
				expect(size, `${characters} in ${w}x${h}`).toBe(brute(measure, w, h))
			}
		}
	})

	it('fits the box and one size more would not', () => {
		const measure = fake(120)
		const size = fitFontSize(measure, SPEC, 200, 200)
		expect(size).toBeGreaterThan(SPEC.minFont)
		expect(size).toBeLessThan(SPEC.maxFont)
		expect(measure.height(size, 176)).toBeLessThanOrEqual(176)
		expect(measure.height(size + 1, 176)).toBeGreaterThan(176)
	})

	it('gives the largest size when a very short text fits at the largest', () => {
		expect(fitFontSize(fake(1), SPEC, 800, 800)).toBe(72)
	})

	it('gives the smallest size when nothing fits', () => {
		expect(fitFontSize(fake(100000), SPEC, 200, 200)).toBe(8)
	})

	it('keeps the bounds of the definition', () => {
		const narrow: TextSpec = { ...SPEC, minFont: 10, maxFont: 30 }
		expect(fitFontSize(fake(1), narrow, 800, 800)).toBe(30)
		expect(fitFontSize(fake(100000), narrow, 200, 200)).toBe(10)
	})

	it('never gives a smaller size to a larger box', () => {
		for (const characters of [5, 60, 400]) {
			const measure = fake(characters)
			let last = 0
			for (let side = 60; side <= 900; side += 20) {
				const size = fitFontSize(measure, SPEC, side, side)
				expect(size, `${characters} at ${side}`).toBeGreaterThanOrEqual(last)
				last = size
			}
			let widest = 0
			for (let w = 60; w <= 900; w += 20) {
				const size = fitFontSize(measure, SPEC, w, 200)
				expect(size).toBeGreaterThanOrEqual(widest)
				widest = size
			}
		}
	})

	it('measures a few times only, not at every size', () => {
		const calls = { n: 0 }
		fitFontSize(fake(300, calls), SPEC, 200, 200)
		expect(calls.n).toBeLessThanOrEqual(10)
	})
})

describe('Height the text needs', () => {
	it('is the height of the text at the smallest size, plus the padding of both sides', () => {
		const measure = fake(200)
		const need = neededHeight(measure, SPEC, 200)
		expect(need).toBe(measure.height(8, 176) + 24)
	})

	it('grows as the box gets narrower', () => {
		const measure = fake(600)
		expect(neededHeight(measure, SPEC, 100)).toBeGreaterThan(neededHeight(measure, SPEC, 300))
	})

	it('is the smallest size that fits when it is used as the height', () => {
		const measure = fake(900)
		const need = neededHeight(measure, SPEC, 180)
		expect(fitFontSize(measure, SPEC, 180, need)).toBe(8)
	})
})

describe('Cache of the fit', () => {
	it('computes once for the same text and box', () => {
		const cache = new FitCache()
		let computed = 0
		const compute = () => {
			computed++
			return 24
		}
		const key = FitCache.key('Bonjour', 200, 200)
		expect(cache.get(key, compute)).toBe(24)
		expect(cache.get(key, compute)).toBe(24)
		expect(computed).toBe(1)
	})

	it('keys on the text and on both sides of the box', () => {
		const keys = new Set([
			FitCache.key('a', 200, 200),
			FitCache.key('b', 200, 200),
			FitCache.key('a', 201, 200),
			FitCache.key('a', 200, 201),
			FitCache.key('', 200, 200),
		])
		expect(keys.size).toBe(5)
		expect(FitCache.key('a|b', 1, 2)).not.toBe(FitCache.key('a', 1, 2))
	})

	it('keys on the font too, so the same text and box in two fonts are fitted apart', () => {
		expect(FitCache.key('a', 200, 200, 'caveat')).not.toBe(FitCache.key('a', 200, 200, 'lora'))
		expect(FitCache.key('a', 200, 200, undefined)).not.toBe(FitCache.key('a', 200, 200, 'inter'))
		expect(FitCache.key('a', 200, 200, 'lora')).toBe(FitCache.key('a', 200, 200, 'lora'))
		// The font cannot be mistaken for the text.
		expect(FitCache.key('a', 200, 200, 'lora|a')).not.toBe(FitCache.key('a', 200, 200, 'lora'))
	})

	it('forgets the oldest entries when it is full', () => {
		const cache = new FitCache(3)
		let computed = 0
		const compute = () => ++computed
		for (const w of [1, 2, 3, 4]) cache.get(FitCache.key('t', w, 1), compute)
		expect(computed).toBe(4)
		cache.get(FitCache.key('t', 4, 1), compute)
		expect(computed).toBe(4)
		cache.get(FitCache.key('t', 1, 1), compute)
		expect(computed).toBe(5)
	})
})
