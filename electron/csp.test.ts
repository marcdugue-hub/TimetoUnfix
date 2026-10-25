import { describe, expect, it } from 'vitest'
import { CSP } from './csp'

describe('The Content Security Policy', () => {
	const directives = new Map(
		CSP.split(';').map((d) => {
			const [name = '', ...values] = d.trim().split(/\s+/)
			return [name, values] as const
		}),
	)

	it('never allows eval, and allows only the compilation of the core', () => {
		expect(CSP).not.toMatch(/(?<!wasm-)unsafe-eval/)
		expect(directives.get('script-src')).toEqual(["'self'", "'wasm-unsafe-eval'"])
	})

	it('denies by default and loads nothing from outside the application', () => {
		expect(directives.get('default-src')).toEqual(["'none'"])
		expect(CSP).not.toMatch(/https?:|\*/)
		expect(directives.get('frame-ancestors')).toEqual(["'none'"])
	})

	it('lets the page fetch its own font files and no other source', () => {
		expect(directives.get('font-src')).toEqual(["'self'"])
		expect(directives.get('default-src')).toEqual(["'none'"])
	})
})
