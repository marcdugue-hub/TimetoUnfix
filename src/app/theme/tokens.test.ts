import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_TOKENS } from './tokens'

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
