import { afterEach, describe, expect, it, vi } from 'vitest'
import { webHost } from './web'

describe('Web host', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it('opens an address outside the page, without giving it the page', () => {
		const open = vi.fn()
		vi.stubGlobal('window', { open })
		webHost().openExternal('https://unfix.com')
		expect(open).toHaveBeenCalledExactlyOnceWith(
			'https://unfix.com',
			'_blank',
			'noopener,noreferrer',
		)
	})
})
