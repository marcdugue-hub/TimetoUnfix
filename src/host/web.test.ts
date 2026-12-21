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

	describe('Export', () => {
		function stubDownload() {
			const made: { blob?: Blob; download: string }[] = []
			const link = {
				href: '',
				download: '',
				click: () => made.push({ download: link.download, blob: lastBlob }),
				remove: () => {},
			}
			let lastBlob: Blob | undefined
			vi.stubGlobal('URL', {
				createObjectURL: (blob: Blob) => {
					lastBlob = blob
					return 'blob:x'
				},
				revokeObjectURL: () => {},
			})
			vi.stubGlobal('document', { createElement: () => link, body: { append: () => {} } })
			return made
		}

		it('downloads the bytes under the name given, with the media type of the format', async () => {
			const made = stubDownload()
			const host = webHost()
			const svg = { name: 'Plan 2027.svg', bytes: new Uint8Array([60, 115]) }
			const png = { name: 'Plan 2027.png', bytes: new Uint8Array([137, 80]) }
			expect(await host.saveExport(svg, 'svg')).toEqual({ name: 'Plan 2027.svg' })
			expect(await host.saveExport(png, 'png')).toEqual({ name: 'Plan 2027.png' })
			expect(made.map((m) => m.download)).toEqual(['Plan 2027.svg', 'Plan 2027.png'])
			expect(made.map((m) => m.blob?.type)).toEqual(['image/svg+xml', 'image/png'])
		})

		it('never answers null: a download cannot be canceled from the page', async () => {
			stubDownload()
			const answer = await webHost().saveExport(
				{ name: 'diagram.png', bytes: new Uint8Array([1]) },
				'png',
			)
			expect(answer).not.toBeNull()
		})

		it('rejects when the download cannot start', async () => {
			vi.stubGlobal('URL', {
				createObjectURL: () => {
					throw new Error('no blob')
				},
				revokeObjectURL: () => {},
			})
			vi.stubGlobal('document', { createElement: () => ({}), body: { append: () => {} } })
			await expect(
				webHost().saveExport({ name: 'a.svg', bytes: new Uint8Array([1]) }, 'svg'),
			).rejects.toThrow()
		})
	})

	describe('Export of all pages', () => {
		function stubDownloads(failOn?: number) {
			const made: { blob?: Blob; download: string }[] = []
			let lastBlob: Blob | undefined
			let calls = 0
			const link = {
				href: '',
				download: '',
				click: () => made.push({ download: link.download, blob: lastBlob }),
				remove: () => {},
			}
			vi.stubGlobal('URL', {
				createObjectURL: (blob: Blob) => {
					calls += 1
					if (calls === failOn) throw new Error('no blob')
					lastBlob = blob
					return `blob:${calls}`
				},
				revokeObjectURL: () => {},
			})
			vi.stubGlobal('document', { createElement: () => link, body: { append: () => {} } })
			return made
		}

		const FILES = [
			{ name: 'Plan-A.png', bytes: new Uint8Array([137, 80, 1]) },
			{ name: 'Plan-B.png', bytes: new Uint8Array([137, 80, 2]) },
			{ name: 'Plan-C.png', bytes: new Uint8Array([137, 80, 3]) },
		]

		afterEach(() => {
			vi.useRealTimers()
		})

		it('downloads every file in the order given, each under its name with the media type of the format', async () => {
			vi.useFakeTimers()
			const made = stubDownloads()
			const answer = webHost().saveExports(FILES, 'png')
			await vi.advanceTimersByTimeAsync(0)
			// One download at a time: the next one waits for a pause.
			expect(made.map((m) => m.download)).toEqual(['Plan-A.png'])
			await vi.advanceTimersByTimeAsync(1_000)
			await answer
			expect(made.map((m) => m.download)).toEqual(['Plan-A.png', 'Plan-B.png', 'Plan-C.png'])
			expect(made.map((m) => m.blob?.type)).toEqual(['image/png', 'image/png', 'image/png'])
		})

		it('answers the names written and no failure', async () => {
			vi.useFakeTimers()
			stubDownloads()
			const answer = webHost().saveExports(FILES.slice(0, 2), 'svg')
			await vi.advanceTimersByTimeAsync(1_000)
			expect(await answer).toEqual({ written: ['Plan-A.png', 'Plan-B.png'], failed: null })
		})

		it('never answers null', async () => {
			vi.useFakeTimers()
			stubDownloads()
			const answer = webHost().saveExports(FILES.slice(0, 1), 'png')
			await vi.advanceTimersByTimeAsync(1_000)
			expect(await answer).not.toBeNull()
		})

		it('stops at the first file whose download cannot start and answers its name in failed', async () => {
			vi.useFakeTimers()
			const made = stubDownloads(2)
			const answer = webHost().saveExports(FILES, 'png')
			await vi.advanceTimersByTimeAsync(1_000)
			expect(await answer).toEqual({ written: ['Plan-A.png'], failed: 'Plan-B.png' })
			expect(made.map((m) => m.download)).toEqual(['Plan-A.png'])
		})
	})

	describe('Import images', () => {
		interface FakeInput {
			type: string
			accept: string
			multiple: boolean
			hidden: boolean
			files: unknown[] | null
			listeners: Record<string, () => void>
			addEventListener(name: string, fn: () => void): void
			click(): void
			remove(): void
		}

		/** A file input that answers what the test hands it when it is clicked. */
		function stubInput(answer: (input: FakeInput) => void): FakeInput {
			const input: FakeInput = {
				type: '',
				accept: '',
				multiple: false,
				hidden: false,
				files: null,
				listeners: {},
				addEventListener(name, fn) {
					input.listeners[name] = fn
				},
				click() {
					answer(input)
				},
				remove: () => {},
			}
			vi.stubGlobal('document', { createElement: () => input, body: { append: () => {} } })
			return input
		}

		function file(name: string, size: number, bytes: number[] = [1, 2]) {
			const arrayBuffer = vi.fn(async () => new Uint8Array(bytes).buffer)
			return { name, size, arrayBuffer }
		}

		it('offers JPEG, PNG and SVG and allows several files', async () => {
			const input = stubInput((i) => i.listeners.cancel?.())
			await webHost().openImages()
			expect(input.type).toBe('file')
			expect(input.multiple).toBe(true)
			for (const wanted of [
				'image/jpeg',
				'image/png',
				'image/svg+xml',
				'.jpg',
				'.jpeg',
				'.png',
				'.svg',
			])
				expect(input.accept.split(',')).toContain(wanted)
		})

		it('answers the name and the bytes of every file chosen', async () => {
			stubInput((i) => {
				i.files = [file('a.png', 2, [9, 8]), file('b.svg', 2, [7, 6])]
				i.listeners.change?.()
			})
			const files = await webHost().openImages()
			expect(files).toEqual([
				{ name: 'a.png', bytes: new Uint8Array([9, 8]) },
				{ name: 'b.svg', bytes: new Uint8Array([7, 6]) },
			])
		})

		it('answers a file over the limit without reading it', async () => {
			const big = file('big.png', 20 * 1024 * 1024 + 1)
			const edge = file('edge.png', 20 * 1024 * 1024)
			stubInput((i) => {
				i.files = [big, edge]
				i.listeners.change?.()
			})
			const files = await webHost().openImages()
			expect(files?.[0]).toEqual({ name: 'big.png', bytes: null, reason: 'tooLarge' })
			expect(big.arrayBuffer).not.toHaveBeenCalled()
			expect(edge.arrayBuffer).toHaveBeenCalledOnce()
		})

		it('answers a file that cannot be read as unreadable and goes on', async () => {
			const broken = {
				name: 'x.png',
				size: 3,
				arrayBuffer: vi.fn().mockRejectedValue(new Error('x')),
			}
			stubInput((i) => {
				i.files = [broken, file('ok.png', 2)]
				i.listeners.change?.()
			})
			const files = await webHost().openImages()
			expect(files?.[0]).toEqual({ name: 'x.png', bytes: null, reason: 'unreadable' })
			expect(files?.[1]?.bytes).toEqual(new Uint8Array([1, 2]))
		})

		it('answers null when the chooser is canceled or answers nothing', async () => {
			stubInput((i) => i.listeners.cancel?.())
			expect(await webHost().openImages()).toBeNull()
			stubInput((i) => {
				i.files = []
				i.listeners.change?.()
			})
			expect(await webHost().openImages()).toBeNull()
		})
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
		const page = { title: 'TimeToUnfix' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentTitle('Plan 2027')
		expect(page.title).toBe('Plan 2027 - TimeToUnfix')
		host.setDocumentTitle(null)
		expect(page.title).toBe('TimeToUnfix')
	})

	it('shows the modified state with a dot before the title', () => {
		const page = { title: 'TimeToUnfix' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentModified(true)
		expect(page.title).toBe('• TimeToUnfix')
		// The dot comes first, before a title the page gave after the state was reported.
		host.setDocumentTitle('Plan 2027')
		expect(page.title).toBe('• Plan 2027 - TimeToUnfix')
		host.setDocumentModified(false)
		expect(page.title).toBe('Plan 2027 - TimeToUnfix')
	})

	it('keeps the dot of a state reported before the title of the document', () => {
		const page = { title: 'TimeToUnfix' }
		vi.stubGlobal('document', page)
		const host = webHost()
		host.setDocumentTitle('Plan 2027')
		host.setDocumentModified(true)
		expect(page.title).toBe('• Plan 2027 - TimeToUnfix')
		host.setDocumentTitle(null)
		expect(page.title).toBe('• TimeToUnfix')
	})

	it('takes the language of the document and does nothing with it', () => {
		// A browser has no application menu, and the `lang` attribute is already set by the page.
		const host = webHost()
		expect(() => host.setDocumentLanguage('fr')).not.toThrow()
		expect(() => host.setDocumentLanguage(null)).not.toThrow()
	})

	it('A menu command with no key reaches the page through a typed command channel › The web build receives no command', () => {
		const host = webHost()
		const listener = vi.fn()
		const stop = host.onCommand(listener)
		expect(typeof stop).toBe('function')
		expect(() => stop()).not.toThrow()
		expect(listener).not.toHaveBeenCalled()
	})

	describe('The window goes full screen for a presentation', () => {
		/** A document whose full screen the test drives: the element shown full screen, or none. */
		function fullScreenDocument(request?: () => Promise<void>) {
			const listeners: (() => void)[] = []
			const doc = {
				fullscreenElement: null as object | null,
				documentElement: {
					requestFullscreen: vi.fn(
						request ??
							(async () => {
								doc.fullscreenElement = doc.documentElement
							}),
					),
				},
				exitFullscreen: vi.fn(async () => {
					doc.fullscreenElement = null
				}),
				addEventListener: vi.fn((type: string, listener: () => void) => {
					if (type === 'fullscreenchange') listeners.push(listener)
				}),
				removeEventListener: vi.fn((type: string, listener: () => void) => {
					const at = listeners.indexOf(listener)
					if (type === 'fullscreenchange' && at >= 0) listeners.splice(at, 1)
				}),
			}
			const change = (element: object | null) => {
				doc.fullscreenElement = element
				for (const listener of [...listeners]) listener()
			}
			return { doc, change }
		}

		it('Presenting asks the host for full screen and Escape gives it back', async () => {
			const { doc } = fullScreenDocument()
			vi.stubGlobal('document', doc)
			const host = webHost()
			expect(await host.setFullScreen(true)).toBe(false)
			expect(doc.documentElement.requestFullscreen).toHaveBeenCalledOnce()
			expect(await host.setFullScreen(false)).toBe(true)
			expect(doc.exitFullscreen).toHaveBeenCalledOnce()
			// Leaving when nothing is full screen asks the browser nothing.
			expect(await host.setFullScreen(false)).toBe(false)
			expect(doc.exitFullscreen).toHaveBeenCalledOnce()
		})

		it('The host tells the page that the window left full screen', () => {
			const { doc, change } = fullScreenDocument()
			vi.stubGlobal('document', doc)
			const listener = vi.fn()
			const stop = webHost().onFullScreenLeft(listener)
			change(doc.documentElement)
			expect(listener).not.toHaveBeenCalled()
			change(null)
			expect(listener).toHaveBeenCalledOnce()
			stop()
			change(doc.documentElement)
			change(null)
			expect(listener).toHaveBeenCalledOnce()
		})

		it('A refused full screen resolves', async () => {
			const { doc } = fullScreenDocument(async () => {
				throw new TypeError('Permissions check failed')
			})
			vi.stubGlobal('document', doc)
			await expect(webHost().setFullScreen(true)).resolves.toBe(false)
			expect(doc.documentElement.requestFullscreen).toHaveBeenCalledOnce()
		})
	})
})

describe('The host adapter carries the job and the result of a render', () => {
	it('A normal window has no render job', async () => {
		const host = webHost()
		expect(typeof host.renderJob).toBe('function')
		expect(await host.renderJob()).toBeNull()
		// The web build has no render window: a result goes nowhere and never throws.
		await expect(host.finishRender({ ok: false, code: 'failed' })).resolves.toBeUndefined()
	})
})

describe('The host adapter installs the agent skill', () => {
	it('The web build has no install function', () => {
		// The page disables the Agent skill button where the host has no install function.
		const host = webHost() as unknown as Record<string, unknown>
		expect(host).not.toHaveProperty('installSkill')
		expect(host.installSkill).toBeUndefined()
	})
})

describe('The host adapter carries the live mode', () => {
	it('The web build has no live mode', () => {
		const host = webHost() as unknown as Record<string, unknown>
		for (const name of [
			'agentLive',
			'setAgentLive',
			'regenerateAgentToken',
			'disconnectAgents',
			'copyAgentText',
			'onAgentLive',
			'onAgentRequest',
		]) {
			expect(host[name], name).toBeUndefined()
		}
	})
})

describe('The context menu runs the clipboard commands', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	/** A clipboard item of the asynchronous Clipboard API, holding blobs by type. */
	function clipboardItem(blobs: Record<string, Blob>) {
		return {
			types: Object.keys(blobs),
			getType: async (type: string) => {
				const blob = blobs[type]
				if (!blob) throw new Error('no such type')
				return blob
			},
		}
	}

	it('writes a text on the clipboard and answers true', async () => {
		const writeText = vi.fn(async () => undefined)
		vi.stubGlobal('navigator', { clipboard: { writeText } })
		expect(await webHost().writeClipboardText('copy')).toBe(true)
		expect(writeText).toHaveBeenCalledExactlyOnceWith('copy')
	})

	it('answers false when the browser refuses the write', async () => {
		const writeText = vi.fn(async () => {
			throw new DOMException('refused', 'NotAllowedError')
		})
		vi.stubGlobal('navigator', { clipboard: { writeText } })
		expect(await webHost().writeClipboardText('copy')).toBe(false)
		vi.stubGlobal('navigator', {})
		expect(await webHost().writeClipboardText('copy')).toBe(false)
	})

	it('reads the text, the HTML and the pictures of the clipboard', async () => {
		const png = new Uint8Array([137, 80, 78, 71])
		const read = vi.fn(async () => [
			clipboardItem({
				'text/plain': new Blob(['Plan'], { type: 'text/plain' }),
				'text/html': new Blob(['<b>Plan</b>'], { type: 'text/html' }),
			}),
			clipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) }),
		])
		vi.stubGlobal('navigator', { clipboard: { read } })
		const answer = await webHost().readClipboard()
		expect(answer).not.toBe('refused')
		if (answer === 'refused') return
		expect(answer.text).toBe('Plan')
		expect(answer.html).toBe('<b>Plan</b>')
		expect(answer.pictures).toHaveLength(1)
		expect(answer.pictures[0]?.type).toBe('image/png')
		expect(Array.from(answer.pictures[0]?.bytes ?? [])).toEqual(Array.from(png))
	})

	it('answers an empty read for an empty clipboard', async () => {
		vi.stubGlobal('navigator', { clipboard: { read: async () => [] } })
		expect(await webHost().readClipboard()).toEqual({ text: '', html: '', pictures: [] })
	})

	it('answers refused when the browser refuses the read or has no API', async () => {
		vi.stubGlobal('navigator', {
			clipboard: {
				read: async () => {
					throw new DOMException('refused', 'NotAllowedError')
				},
			},
		})
		expect(await webHost().readClipboard()).toBe('refused')
		vi.stubGlobal('navigator', {})
		expect(await webHost().readClipboard()).toBe('refused')
	})

	it('a browser does not peek at the clipboard', () => {
		expect(webHost().peeksClipboard).toBe(false)
	})
})
