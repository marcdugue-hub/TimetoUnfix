import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Delta } from '../../core-pkg/board'
import type { BoardLink, BoardLinkEvents, BoardTransport, UploadAnswer } from '../../host/online'
import { type AssetSharing, OnlineClient, type OnlineGateway, onlineAddress } from './client'

const page = { protocol: 'http:', host: 'localhost:5173' }

describe('The online address of a page', () => {
	it('is null without a board', () => {
		expect(onlineAddress('?e2e=1', page)).toBeNull()
	})

	it('resolves a bare board name on the host of the page', () => {
		expect(onlineAddress('?board=demo', page)).toBe('ws://localhost:5173/board/demo')
		expect(onlineAddress('?board=demo', { protocol: 'https:', host: 'boards.example' })).toBe(
			'wss://boards.example/board/demo',
		)
	})

	it('passes the role and the shared pages of the page along', () => {
		expect(onlineAddress('?board=demo&role=guest&pages=p1,p2', page)).toBe(
			'ws://localhost:5173/board/demo?role=guest&pages=p1%2Cp2',
		)
		expect(onlineAddress('?board=ws%3A%2F%2F127.0.0.1%3A7171%2Fboard%2Fa&role=reader', page)).toBe(
			'ws://127.0.0.1:7171/board/a?role=reader',
		)
	})

	it('passes the token of a guest or reader link as link, and the guest name (change guest-links)', () => {
		expect(onlineAddress('?board=demo&guest=T0k-en_1', page, 'Ada Lovelace')).toBe(
			'ws://localhost:5173/board/demo?link=T0k-en_1&name=Ada+Lovelace',
		)
		expect(onlineAddress('?board=demo&reader=T0k-en_2', page)).toBe(
			'ws://localhost:5173/board/demo?link=T0k-en_2',
		)
	})

	it('keeps a WebSocket address as it is', () => {
		expect(onlineAddress('?board=ws%3A%2F%2F127.0.0.1%3A7171%2Fboard%2Fa', page)).toBe(
			'ws://127.0.0.1:7171/board/a',
		)
	})
})

/** A link of the fake transport: the test opens it, sends it frames and closes it. */
class FakeLink implements BoardLink {
	isOpen = false
	closed = false
	sent: string[] = []
	constructor(readonly events: BoardLinkEvents) {}
	send(text: string): boolean {
		if (!this.isOpen) return false
		this.sent.push(text)
		return true
	}
	close(): void {
		this.closed = true
	}
	/** The server answers: the link opens and the welcome arrives. */
	welcome(
		fields: Partial<{
			role: string
			seq: number
			pages: string[]
			upload: string
			assets: string[]
		}> = {},
	): void {
		this.isOpen = true
		this.events.opened()
		const images = (fields.assets ?? []).map((asset, i) => ({
			id: `i${i}`,
			kind: 'image',
			x: 0,
			y: 0,
			w: 10,
			h: 10,
			asset,
		}))
		const pages = (fields.pages ?? ['p1']).map((id, i) => ({
			id,
			name: id,
			shapes: i === 0 ? images : [],
		}))
		this.events.message(
			JSON.stringify({
				t: 'welcome',
				participant: 'u1',
				seed: 'ab',
				role: fields.role ?? 'owner',
				seq: fields.seq ?? 1,
				document: { shapes: images, pages },
				...(fields.upload ? { upload: fields.upload } : {}),
			}),
		)
	}
	/** The connection is lost. */
	lose(): void {
		this.isOpen = false
		this.events.closed()
	}
}

class FakeTransport implements BoardTransport {
	links: FakeLink[] = []
	uploads: { address: string; key: string; bytes: Uint8Array }[] = []
	downloads: string[] = []
	/** What the server answers to an upload, and the bytes it serves for a download. */
	answer: UploadAnswer = { ok: true, id: 'x' }
	served: Uint8Array | null = new Uint8Array([1, 2, 3])
	open(_address: string, events: BoardLinkEvents): BoardLink {
		const link = new FakeLink(events)
		this.links.push(link)
		return link
	}
	async upload(address: string, key: string, bytes: Uint8Array): Promise<UploadAnswer> {
		this.uploads.push({ address, key, bytes })
		return this.answer
	}
	async download(address: string): Promise<Uint8Array | null> {
		this.downloads.push(address)
		return this.served
	}
	get last(): FakeLink {
		const link = this.links.at(-1)
		if (!link) throw new Error('no link opened')
		return link
	}
}

function fakeGateway() {
	let page = 'p1'
	let camera = { x: 0, y: 0, zoom: 1 }
	let pages = ['p1']
	return {
		seed: vi.fn((doc: { pages?: { id: string }[] }) => {
			pages = (doc.pages ?? []).map((p) => p.id)
			page = pages[0] ?? 'p1'
			camera = { x: 0, y: 0, zoom: 1 }
		}),
		send: vi.fn(() => ({}) as Delta),
		setSharing: vi.fn((_sharing: AssetSharing | null) => {}),
		held: new Set<string>(),
		hasAsset(id: string): boolean {
			return this.held.has(id)
		},
		/** The core takes the bytes in: the id it computes is `taken`. */
		taken: 'x' as string,
		addAsset: vi.fn(function (this: { taken: string }, _bytes: Uint8Array) {
			return { assetId: this.taken, fresh: true }
		}),
		discardAsset: vi.fn(),
		redraw: vi.fn(),
		onDelta: vi.fn(() => () => {}),
		setReadOnly: vi.fn(),
		currentPage: () => page,
		pages: () => pages.map((id) => ({ id })),
		switchPage: vi.fn((id: string) => {
			page = id
		}),
		camera: () => camera,
		setCamera: vi.fn((c: { x: number; y: number; zoom: number }) => {
			camera = c
		}),
		/** The user shows another page at another camera. */
		view(id: string, c: { x: number; y: number; zoom: number }) {
			page = id
			camera = c
		},
	}
}

function joined() {
	const transport = new FakeTransport()
	const gateway = fakeGateway()
	const client = new OnlineClient(
		gateway as unknown as OnlineGateway,
		'ws://host/board/a',
		transport,
	)
	transport.last.welcome({ pages: ['p1', 'p2'] })
	return { transport, gateway, client }
}

describe('The connection loop of an online page', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('turns the board read-only when the link closes and retries after 0.5 s, then 1 s', () => {
		const { transport, gateway, client } = joined()
		transport.last.lose()
		expect(gateway.setReadOnly).toHaveBeenLastCalledWith(true)
		vi.advanceTimersByTime(499)
		expect(transport.links).toHaveLength(1)
		vi.advanceTimersByTime(1)
		expect(transport.links).toHaveLength(2)
		transport.last.lose()
		vi.advanceTimersByTime(999)
		expect(transport.links).toHaveLength(2)
		vi.advanceTimersByTime(1)
		expect(transport.links).toHaveLength(3)
		expect(client.state()).toBe('reconnecting')
	})

	it('joins again on a welcome: editable, seeded, the same page and camera', () => {
		const { transport, gateway, client } = joined()
		gateway.view('p2', { x: 40, y: 50, zoom: 2 })
		transport.last.lose()
		vi.advanceTimersByTime(500)
		expect(transport.links).toHaveLength(2)
		const changes = vi.fn()
		client.onChange(changes)
		transport.last.welcome({ pages: ['p1', 'p2'], role: 'guest', seq: 7 })
		expect(gateway.seed).toHaveBeenCalledTimes(2)
		expect(gateway.setReadOnly).toHaveBeenLastCalledWith(false)
		expect(gateway.switchPage).toHaveBeenLastCalledWith('p2')
		expect(gateway.setCamera).toHaveBeenLastCalledWith({ x: 40, y: 50, zoom: 2 })
		expect(client.state()).toBe('joined')
		expect(client.role()).toBe('guest')
		expect(changes).toHaveBeenCalled()
	})

	it('resets the delay once joined again', () => {
		const { transport } = joined()
		transport.last.lose()
		vi.advanceTimersByTime(500)
		transport.last.lose()
		vi.advanceTimersByTime(1000)
		transport.last.welcome()
		transport.last.lose()
		vi.advanceTimersByTime(500)
		expect(transport.links).toHaveLength(4)
	})

	it('stops retrying once closed', () => {
		const { transport, client } = joined()
		transport.last.lose()
		client.close()
		vi.advanceTimersByTime(20_000)
		expect(transport.links).toHaveLength(1)
	})
})

const ID = 'ab'.repeat(32)
const OTHER = 'cd'.repeat(32)

/** The sharing the client gave the gateway last. */
function sharingOf(gateway: ReturnType<typeof fakeGateway>): AssetSharing {
	const sharing = gateway.setSharing.mock.calls.at(-1)?.[0]
	if (!sharing) throw new Error('no sharing given')
	return sharing
}

/** Lets the promises of the client run. */
async function settle(): Promise<void> {
	for (let i = 0; i < 10; i++) await Promise.resolve()
}

describe('The images of an online page', () => {
	it("keeps the welcome's upload key and gives it to the sharing", async () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a?role=guest', transport)
		transport.last.welcome({ upload: 'k1', role: 'guest' })
		transport.answer = { ok: true, id: ID }
		const bytes = new Uint8Array([9, 9])
		expect(await sharingOf(gateway).upload(bytes, ID)).toEqual({ ok: true, id: ID })
		expect(transport.uploads).toEqual([{ address: 'http://host/board/a/media', key: 'k1', bytes }])
		// An answered id that is not the page's own is refused as unsafe.
		transport.answer = { ok: true, id: OTHER }
		expect(await sharingOf(gateway).upload(bytes, ID)).toEqual({ ok: false, code: 'unsafe' })
	})

	it("answers a reader's sharing forbidden without a request", async () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a', transport)
		transport.last.welcome({ role: 'reader' })
		expect(await sharingOf(gateway).upload(new Uint8Array([1]), ID)).toEqual({
			ok: false,
			code: 'forbidden',
		})
		expect(transport.uploads).toEqual([])
	})

	it('downloads once an asset the welcome names and the gateway does not hold', async () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		gateway.taken = ID
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a', transport)
		transport.last.welcome({ upload: 'k1', assets: [ID] })
		await settle()
		expect(transport.downloads).toEqual([`http://host/media/${ID}`])
		expect(gateway.addAsset).toHaveBeenCalledWith(transport.served)
		expect(gateway.discardAsset).not.toHaveBeenCalled()
		expect(gateway.redraw).toHaveBeenCalled()
		transport.last.welcome({ upload: 'k1', assets: [ID] })
		await settle()
		expect(transport.downloads).toHaveLength(1)
	})

	it('discards a downloaded asset whose id differs', async () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		gateway.taken = OTHER
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a', transport)
		transport.last.welcome({ upload: 'k1', assets: [ID] })
		await settle()
		expect(gateway.addAsset).toHaveBeenCalled()
		expect(gateway.discardAsset).toHaveBeenCalledWith(OTHER)
	})
})

describe('A join refused for its owner ends the connection (change owner-auth, design D8)', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it.each(['sign-in-required', 'not-owner'] as const)(
		'ends on %s without reconnecting, and says so',
		(code) => {
			const transport = new FakeTransport()
			const gateway = fakeGateway()
			const client = new OnlineClient(
				gateway as unknown as OnlineGateway,
				'ws://host/board/a',
				transport,
			)
			const changes = vi.fn()
			client.onChange(changes)
			const link = transport.last
			link.isOpen = true
			link.events.opened()
			link.events.message(JSON.stringify({ t: 'error', code }))
			link.lose()
			vi.advanceTimersByTime(60_000)
			expect(transport.links).toHaveLength(1)
			expect(client.state()).toBe(code)
			expect(changes).toHaveBeenCalled()
		},
	)

	it('gives the account of the welcome of a signed-in owner', () => {
		const transport = new FakeTransport()
		const client = new OnlineClient(
			fakeGateway() as unknown as OnlineGateway,
			'ws://host/board/a',
			transport,
		)
		expect(client.account()).toBeNull()
		const link = transport.last
		link.isOpen = true
		link.events.message(
			JSON.stringify({
				t: 'welcome',
				participant: 'u1',
				seed: 'ab',
				role: 'owner',
				seq: 0,
				document: { shapes: [], pages: [{ id: 'p1', name: 'p1', shapes: [] }] },
				account: { name: 'Ada' },
			}),
		)
		expect(client.account()).toEqual({ name: 'Ada' })
	})
})

describe('A link that does not work ends the connection (change guest-links, design D7)', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it.each(['link-invalid', 'link-revoked', 'no-shared-page'] as const)(
		'ends on %s without reconnecting, and says so',
		(code) => {
			const transport = new FakeTransport()
			const client = new OnlineClient(
				fakeGateway() as unknown as OnlineGateway,
				'ws://host/board/a?link=t',
				transport,
			)
			const changes = vi.fn()
			client.onChange(changes)
			const link = transport.last
			link.welcome({ role: 'guest' })
			link.events.message(JSON.stringify({ t: 'error', code }))
			link.lose()
			vi.advanceTimersByTime(60_000)
			expect(transport.links).toHaveLength(1)
			expect(client.state()).toBe(code)
			expect(changes).toHaveBeenCalled()
		},
	)
})

describe("A reader's board is read-only (change guest-links, design D7)", () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('turns the board read-only at the welcome of a reader, and keeps it after a reconnection', () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a?link=t', transport)
		transport.last.welcome({ role: 'reader' })
		expect(gateway.setReadOnly).toHaveBeenLastCalledWith(true)
		transport.last.lose()
		vi.advanceTimersByTime(500)
		transport.last.welcome({ role: 'reader' })
		expect(gateway.setReadOnly).toHaveBeenLastCalledWith(true)
		expect(gateway.setReadOnly).not.toHaveBeenCalledWith(false)
	})

	it('keeps an owner editable', () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a', transport)
		transport.last.welcome({ role: 'owner' })
		expect(gateway.setReadOnly).not.toHaveBeenCalledWith(true)
	})
})
