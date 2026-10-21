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

	it('answers a save with the name of the download, whatever the mode', async () => {
		const clicks: string[] = []
		const link = {
			href: '',
			download: '',
			click: () => clicks.push(link.download),
			remove: () => {},
		}
		vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
		vi.stubGlobal('document', { createElement: () => link, body: { append: () => {} } })
		const file = { name: 'plan.ttufx', bytes: new Uint8Array([1]) }
		expect(await webHost().saveFile(file, 'save')).toEqual({ name: 'plan.ttufx' })
		expect(await webHost().saveFile(file, 'saveAs')).toEqual({ name: 'plan.ttufx' })
		expect(clicks).toEqual(['plan.ttufx', 'plan.ttufx'])
	})
})
