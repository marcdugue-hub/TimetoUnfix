import { afterEach, describe, expect, it, vi } from 'vitest'
import { electronHost, type TtufxApi } from './electron'

const FILE = { name: 'plan.ttufx', bytes: new Uint8Array([1, 2, 3]) }

function fakeApi(overrides: Partial<TtufxApi> = {}): TtufxApi {
	return {
		locale: vi.fn(() => 'fr-FR'),
		openFile: vi.fn(async () => ({ ...FILE, ref: 'token' })),
		openImages: vi.fn(async () => [{ name: 'a.png', bytes: new Uint8Array([1]) }]),
		saveFile: vi.fn(async (file) => ({ name: file.name })),
		saveExport: vi.fn(async (file) => ({ name: file.name })),
		openInNewWindow: vi.fn(async () => 'opened' as const),
		newWindow: vi.fn(async () => 'opened' as const),
		initialFile: vi.fn(async () => FILE),
		openExternal: vi.fn(),
		setDocumentTitle: vi.fn(),
		setDocumentModified: vi.fn(),
		setDocumentLanguage: vi.fn(),
		...overrides,
	}
}

describe('Electron host', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it('reads the preload API from the window', () => {
		const api = fakeApi()
		vi.stubGlobal('window', { ttufx: api })
		expect(electronHost().locale()).toBe('fr-FR')
		expect(api.locale).toHaveBeenCalledOnce()
	})

	it('refuses to start without the preload API', () => {
		vi.stubGlobal('window', {})
		expect(() => electronHost()).toThrow()
	})

	it('opens a file through the shell and keeps its reference', async () => {
		const api = fakeApi()
		expect(await electronHost(api).openFile()).toEqual({ ...FILE, ref: 'token' })
		expect(api.openFile).toHaveBeenCalledOnce()
		const canceled = fakeApi({ openFile: vi.fn(async () => null) })
		expect(await electronHost(canceled).openFile()).toBeNull()
	})

	it('imports images through the shell: names and bytes, or nothing when canceled', async () => {
		const api = fakeApi()
		expect(await electronHost(api).openImages()).toEqual([
			{ name: 'a.png', bytes: new Uint8Array([1]) },
		])
		expect(api.openImages).toHaveBeenCalledOnce()
		const canceled = fakeApi({ openImages: vi.fn(async () => null) })
		expect(await electronHost(canceled).openImages()).toBeNull()
	})

	it('saves with the mode it is given and returns the name written', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		expect(await host.saveFile(FILE, 'save')).toEqual({ name: 'plan.ttufx' })
		expect(await host.saveFile(FILE, 'saveAs')).toEqual({ name: 'plan.ttufx' })
		expect(api.saveFile).toHaveBeenNthCalledWith(1, FILE, 'save')
		expect(api.saveFile).toHaveBeenNthCalledWith(2, FILE, 'saveAs')
	})

	it('answers null when the user cancels the save dialog', async () => {
		const api = fakeApi({ saveFile: vi.fn(async () => null) })
		expect(await electronHost(api).saveFile(FILE, 'save')).toBeNull()
	})

	it('lets a failed save reject', async () => {
		const api = fakeApi({
			saveFile: vi.fn(async () => {
				throw new Error('disk full')
			}),
		})
		await expect(electronHost(api).saveFile(FILE, 'save')).rejects.toThrow('disk full')
	})

	it('exports through the shell: the bytes, the format, and the name that was written', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		const file = { name: 'plan.png', bytes: new Uint8Array([137, 80]) }
		expect(await host.saveExport(file, 'png')).toEqual({ name: 'plan.png' })
		expect(api.saveExport).toHaveBeenCalledExactlyOnceWith(file, 'png')
	})

	it('answers null when the user cancels the export dialog, and lets a failed write reject', async () => {
		const file = { name: 'plan.svg', bytes: new Uint8Array([60]) }
		const canceled = fakeApi({ saveExport: vi.fn(async () => null) })
		expect(await electronHost(canceled).saveExport(file, 'svg')).toBeNull()
		const failing = fakeApi({
			saveExport: vi.fn(async () => {
				throw new Error('disk full')
			}),
		})
		await expect(electronHost(failing).saveExport(file, 'svg')).rejects.toThrow('disk full')
	})

	it('hands the file with its reference to a new window', async () => {
		const api = fakeApi()
		const file = { ...FILE, ref: 'token' }
		expect(await electronHost(api).openInNewWindow(file)).toBe('opened')
		expect(api.openInNewWindow).toHaveBeenCalledExactlyOnceWith(file)
	})

	it('opens a blank window through the shell', async () => {
		const api = fakeApi()
		expect(await electronHost(api).newWindow()).toBe('opened')
		expect(api.newWindow).toHaveBeenCalledOnce()
	})

	it('asks for the initial file once, whoever asks', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		const [a, b] = await Promise.all([host.initialFile(), host.initialFile()])
		expect(a).toEqual(FILE)
		expect(b).toEqual(FILE)
		await host.initialFile()
		expect(api.initialFile).toHaveBeenCalledOnce()
	})

	it('opens an address through the shell and returns nothing', () => {
		const api = fakeApi()
		expect(electronHost(api).openExternal('https://unfix.com')).toBeUndefined()
		expect(api.openExternal).toHaveBeenCalledExactlyOnceWith('https://unfix.com')
	})

	it('gives the title of the document to the shell, or nothing', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentTitle('Plan 2027')
		host.setDocumentTitle(null)
		expect(api.setDocumentTitle).toHaveBeenNthCalledWith(1, 'Plan 2027')
		expect(api.setDocumentTitle).toHaveBeenNthCalledWith(2, null)
	})

	it('reports the modified state of its document to the shell', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentModified(true)
		host.setDocumentModified(false)
		expect(api.setDocumentModified).toHaveBeenNthCalledWith(1, true)
		expect(api.setDocumentModified).toHaveBeenNthCalledWith(2, false)
	})

	it('gives the language of its document to the shell, or nothing', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentLanguage('fr')
		host.setDocumentLanguage(null)
		expect(api.setDocumentLanguage).toHaveBeenNthCalledWith(1, 'fr')
		expect(api.setDocumentLanguage).toHaveBeenNthCalledWith(2, null)
	})
})
