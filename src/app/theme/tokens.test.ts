import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOUNDARY_PAIRS, TEXT_PAIRS, THEME_TOKENS } from './tokens'

/** The base font of the page, outside the contract (decision 0132). */
const BASE_FONT_TOKEN = '--ttufx-font-base'

const TOKENS_CSS = join(__dirname, 'tokens.css')

/** The `--ttufx-` custom properties that `tokens.css` defines, with their raw values. */
function definedTokens(): Map<string, string> {
	const css = readFileSync(TOKENS_CSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
	const defined = new Map<string, string>()
	for (const match of css.matchAll(/(--ttufx-[a-z0-9-]+)\s*:\s*([^;}]+)/g)) {
		defined.set(match[1] ?? '', (match[2] ?? '').trim())
	}
	return defined
}

describe('The token names are a public contract', () => {
	it('The token names are a public contract › Every listed token has a default', () => {
		const defined = definedTokens()
		const missing = [...THEME_TOKENS, BASE_FONT_TOKEN].filter((name) => !defined.has(name))
		const extra = [...defined.keys()].filter(
			(name) => name !== BASE_FONT_TOKEN && !THEME_TOKENS.includes(name),
		)
		expect(THEME_TOKENS).toHaveLength(75)
		expect(missing).toEqual([])
		expect(extra).toEqual([])
		expect(defined.get(BASE_FONT_TOKEN)).toBe('system-ui, sans-serif')
	})
})

/** A text colour and the background it is shown on, both token names. */
type ColorPair = readonly [foreground: string, background: string]

/** The value of a token in the default theme, following `var()` references. */
function resolve(defined: Map<string, string>, name: string): string {
	let value = defined.get(name)
	for (let depth = 0; value?.startsWith('var(') && depth < 10; depth += 1) {
		value = defined.get(value.slice(4, -1).trim())
	}
	if (value === undefined) throw new Error(`${name} has no value`)
	return value
}

/** WCAG 2.1 relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
	const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
	if (!match) throw new Error(`${hex} is not a #rrggbb colour`)
	const linear = (part: string) => {
		const channel = Number.parseInt(part, 16) / 255
		return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
	}
	const [, r = '', g = '', b = ''] = match
	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** WCAG 2.1 contrast ratio of two colours. */
function contrast(first: string, second: string): number {
	const light = Math.max(luminance(first), luminance(second))
	const dark = Math.min(luminance(first), luminance(second))
	return (light + 0.05) / (dark + 0.05)
}

/** The pairs of a list whose contrast is under a minimum, named and rounded. */
function pairsUnder(pairs: readonly ColorPair[], minimum: number): string[] {
	const defined = definedTokens()
	return pairs
		.map(([foreground, background]) => ({
			name: `${foreground.replace('--ttufx-', '')} on ${background.replace('--ttufx-', '')}`,
			ratio: contrast(resolve(defined, foreground), resolve(defined, background)),
		}))
		.filter(({ ratio }) => ratio < minimum)
		.map(({ name, ratio }) => `${name} at ${ratio.toFixed(2)}`)
}

describe('Text colours of the default theme meet WCAG AA', () => {
	it('Text colours of the default theme meet WCAG AA › Every text pair reaches 4.5 to 1', () => {
		expect(TEXT_PAIRS.length).toBeGreaterThan(0)
		expect(pairsUnder(TEXT_PAIRS, 4.5)).toEqual([])
	})
})

describe('Control boundaries of the default theme meet WCAG 1.4.11', () => {
	it('Control boundaries of the default theme meet WCAG 1.4.11 › Every control boundary reaches 3 to 1', () => {
		expect(BOUNDARY_PAIRS.length).toBeGreaterThan(0)
		expect(pairsUnder(BOUNDARY_PAIRS, 3)).toEqual([])
	})
})
