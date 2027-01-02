import { describe, expect, it, vi } from 'vitest'
import { readTheme } from './theme'

/** A fake `fetch` answering `status` with `body` (JSON unless it is a string). */
function fakeFetch(status: number, body: unknown) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
	)
}

const described = {
	stylesheet: '/theme/theme.css',
	logo: { src: '/theme/logo.svg', alt: 'Example organisation', link: 'https://example.org' },
}

describe('The theme of the server on the page (change server-theme, design D7)', () => {
	it('keeps the stylesheet and the logo of the description', async () => {
		const fetcher = fakeFetch(200, described)
		expect(await readTheme(fetcher)).toEqual(described)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/theme')
		expect(init?.cache).toBe('no-store')
	})

	it('keeps a logo without a link', async () => {
		const theme = await readTheme(
			fakeFetch(200, {
				stylesheet: null,
				logo: { src: '/theme/logo.png', alt: 'Example', link: null },
			}),
		)
		expect(theme).toEqual({
			stylesheet: null,
			logo: { src: '/theme/logo.png', alt: 'Example', link: null },
		})
	})

	it('drops a logo outside /theme/ and keeps the stylesheet', async () => {
		const theme = await readTheme(
			fakeFetch(200, { ...described, logo: { ...described.logo, src: 'https://evil.test/a.svg' } }),
		)
		expect(theme).toEqual({ stylesheet: '/theme/theme.css', logo: null })
	})

	it('drops a link that is not https and keeps the logo', async () => {
		for (const link of ['http://example.org', 'javascript:alert(1)', '/relative']) {
			const theme = await readTheme(
				fakeFetch(200, { ...described, logo: { ...described.logo, link } }),
			)
			expect(theme).toEqual({
				stylesheet: '/theme/theme.css',
				logo: { src: '/theme/logo.svg', alt: 'Example organisation', link: null },
			})
		}
	})

	it('drops a stylesheet outside /theme/', async () => {
		const theme = await readTheme(
			fakeFetch(200, { ...described, stylesheet: 'https://evil.test/a.css' }),
		)
		expect(theme.stylesheet).toBeNull()
		expect(theme.logo).toEqual(described.logo)
	})

	it('reads the neutral default from a failed or foreign answer', async () => {
		const none = { stylesheet: null, logo: null }
		expect(await readTheme(fakeFetch(500, described))).toEqual(none)
		expect(await readTheme(fakeFetch(200, '<!doctype html><html></html>'))).toEqual(none)
		const failing = vi.fn(async () => {
			throw new Error('offline')
		})
		expect(await readTheme(failing)).toEqual(none)
	})
})
