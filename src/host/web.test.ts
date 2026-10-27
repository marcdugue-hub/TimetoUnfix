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

	it('opens a blank tab on the starting board, with no hand-over', async () => {
		const calls: unknown[][] = []
		const open = vi.fn((...args: unknown[]) => {
			calls.push(args)
			return {}
		})
		vi.stubGlobal('window', { open })
		vi.stubGlobal('location', {
			origin: 'http://localhost:5173',
			pathname: '/',
			search: '?e2e=1',
		})
		expect(await webHost().newWindow()).toBe('opened')
		expect(calls).toEqual([['http://localhost:5173/?e2e=1&starter=1', '_blank']])
		expect(String(calls[0]?.[0])).not.toContain('#open')
	})

	it('opens the starting board in production too, where the flag is inert', async () => {
		const open = vi.fn((...args: unknown[]) => ({ args }))
		vi.stubGlobal('window', { open })
		vi.stubGlobal('location', { origin: 'http://localhost:5173', pathname: '/', search: '' })
		expect(await webHost().newWindow()).toBe('opened')
		expect(open).toHaveBeenCalledExactlyOnceWith('http://localhost:5173/?starter=1', '_blank')
	})

	it('answers blocked when the browser refuses the tab', async () => {
		vi.stubGlobal('window', { open: () => null })
		vi.stubGlobal('location', { origin: 'http://localhost:5173', pathname: '/', search: '' })
		expect(await webHost().newWindow()).toBe('blocked')
	})

	it('names the page after the title of its document, or the application alone', () => {
		const page = { title: 'unFIX board' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentTitle('Plan 2027')
		expect(page.title).toBe('Plan 2027 - unFIX board')
		host.setDocumentTitle(null)
		expect(page.title).toBe('unFIX board')
	})

	it('shows the modified state with a dot before the title', () => {
		const page = { title: 'unFIX board' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentModified(true)
		expect(page.title).toBe('• unFIX board')
		// The dot comes first, before a title the page gave after the state was reported.
		host.setDocumentTitle('Plan 2027')
		expect(page.title).toBe('• Plan 2027 - unFIX board')
		host.setDocumentModified(false)
		expect(page.title).toBe('Plan 2027 - unFIX board')
	})

	it('keeps the dot of a state reported before the title of the document', () => {
		const page = { title: 'unFIX board' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentTitle('Plan 2027')
		host.setDocumentModified(true)
		expect(page.title).toBe('• Plan 2027 - unFIX board')
		host.setDocumentTitle(null)
		expect(page.title).toBe('• unFIX board')
	})

	it('takes the language of the document and does nothing with it', () => {
		// A browser has no application menu, and the `lang` attribute is already set by the page.
		const host = webHost()
		expect(() => host.setDocumentLanguage('fr')).not.toThrow()
		expect(() => host.setDocumentLanguage(null)).not.toThrow()
	})
})
