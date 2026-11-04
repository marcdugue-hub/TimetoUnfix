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

	it('lets the page draw its own blobs as images and no other image source', () => {
		expect(directives.get('img-src')).toEqual(["'self'", 'blob:'])
		expect(CSP).not.toMatch(/data:|file:/)
		// Nothing else takes blob: or any other new source.
		for (const [name, values] of directives)
			if (name !== 'img-src') expect(values, name).not.toContain('blob:')
	})
})

describe('Exporting widens no policy of the page', () => {
	const directives = new Map(
		CSP.split(';').map((d) => {
			const [name = '', ...values] = d.trim().split(/\s+/)
			return [name, values] as const
		}),
	)

	it('The policy is as it was', () => {
		expect([...directives.entries()]).toEqual([
			['default-src', ["'none'"]],
			['script-src', ["'self'", "'wasm-unsafe-eval'"]],
			['style-src', ["'self'", "'unsafe-inline'"]],
			['img-src', ["'self'", 'blob:']],
			['font-src', ["'self'"]],
			['connect-src', ["'self'"]],
			['object-src', ["'none'"]],
			['base-uri', ["'none'"]],
			['form-action', ["'none'"]],
			['frame-ancestors', ["'none'"]],
		])
	})
})
