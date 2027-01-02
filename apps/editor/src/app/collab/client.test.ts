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
			cursorMs: number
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
				color: 0,
				cursorMs: fields.cursorMs ?? 50,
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
		onDelta: vi.fn((_listener: (delta: Delta) => void) => () => {}),
		setReadOnly: vi.fn(),
		setHeld: vi.fn((_ids: string[]) => {}),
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

/** A delta of the core whose selection is `ids` on page `page`. */
function selected(ids: string[], page = 'p1'): Delta {
	return {
		page,
		selection: ids.map((id) => ({ id, kind: 'postIt', x: 0, y: 0, w: 10, h: 10, angle: 0 })),
	} as unknown as Delta
}

/** The core gives the client a delta, as after a gesture of the user. */
function deltaOf(gateway: ReturnType<typeof fakeGateway>, delta: Delta): void {
	const listener = gateway.onDelta.mock.calls[0]?.[0]
	if (!listener) throw new Error('the client follows no delta')
	listener(delta)
}

/** The messages of type `t` the page sent. */
function sentOf(link: FakeLink, t: string): Record<string, unknown>[] {
	return link.sent.map((text) => JSON.parse(text)).filter((m) => m.t === t)
}

function peersMessage(peers: unknown[]): string {
	return JSON.stringify({ t: 'peers', peers })
}

describe('The presence of an online page (change presence, design D6)', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('sends one select with a growing n on each change of the selection', () => {
		const { transport, gateway } = joined()
		deltaOf(gateway, selected(['s1']))
		deltaOf(gateway, selected(['s1']))
		deltaOf(gateway, selected(['s1', 's2']))
		deltaOf(gateway, selected([]))
		expect(sentOf(transport.last, 'select')).toEqual([
			{ t: 'select', n: 1, page: 'p1', ids: ['s1'] },
			{ t: 'select', n: 2, page: 'p1', ids: ['s1', 's2'] },
			{ t: 'select', n: 3, page: 'p1', ids: [] },
		])
	})

	it('sends no select for a reader', () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		new OnlineClient(gateway as unknown as OnlineGateway, 'ws://host/board/a', transport)
		transport.last.welcome({ role: 'reader' })
		deltaOf(gateway, selected(['s1']))
		expect(sentOf(transport.last, 'select')).toEqual([])
	})

	it('gives the core the elements the others hold on the current page', () => {
		const { transport, gateway } = joined()
		transport.last.events.message(
			peersMessage([
				{ participant: 'u1', role: 'owner', color: 0, held: [], n: 0 },
				{ participant: 'p2', role: 'guest', color: 1, page: 'p1', held: ['s1', 's2'], n: 1 },
				{ participant: 'p3', role: 'guest', color: 2, page: 'p2', held: ['s9'], n: 1 },
			]),
		)
		expect(gateway.setHeld).toHaveBeenLastCalledWith(['s1', 's2'])
	})

	it('drops its selection when the server answers its last select with nothing', () => {
		const { transport, gateway } = joined()
		deltaOf(gateway, selected(['s1']))
		transport.last.events.message(
			peersMessage([{ participant: 'u1', role: 'owner', color: 0, page: 'p1', held: [], n: 1 }]),
		)
		expect(gateway.send).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'clearSelection' }),
			false,
		)
	})

	it('keeps its selection on an answer to an older select', () => {
		const { transport, gateway } = joined()
		deltaOf(gateway, selected(['s1']))
		deltaOf(gateway, selected(['s1', 's2']))
		gateway.send.mockClear()
		transport.last.events.message(
			peersMessage([{ participant: 'u1', role: 'owner', color: 0, page: 'p1', held: [], n: 1 }]),
		)
		expect(gateway.send).not.toHaveBeenCalledWith(
			expect.objectContaining({ type: 'clearSelection' }),
			expect.anything(),
		)
	})

	it('gives the views the list and the pointers of the others', () => {
		const { transport, client } = joined()
		const seen = vi.fn()
		client.onPresence(seen)
		transport.last.events.message(
			peersMessage([
				{ participant: 'u1', role: 'owner', color: 0, held: [], n: 0 },
				{ participant: 'p2', role: 'guest', name: 'Bob', color: 1, held: [], n: 0 },
			]),
		)
		transport.last.events.message(
			JSON.stringify({ t: 'cursor', from: 'p2', page: 'p1', x: 10, y: 20 }),
		)
		const last = seen.mock.calls.at(-1)?.[0]
		expect(last.self).toBe('u1')
		expect(last.peers.map((p: { participant: string }) => p.participant)).toEqual(['u1', 'p2'])
		expect(last.cursors.get('p2')).toEqual({ page: 'p1', x: 10, y: 20 })
		transport.last.events.message(JSON.stringify({ t: 'cursor', from: 'p2', page: null }))
		expect(seen.mock.calls.at(-1)?.[0].cursors.has('p2')).toBe(false)
	})

	it("throttles the pointer positions at the welcome's cursorMs", () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		const client = new OnlineClient(
			gateway as unknown as OnlineGateway,
			'ws://host/board/a',
			transport,
		)
		transport.last.welcome({ cursorMs: 100 })
		for (let i = 0; i < 10; i += 1) {
			client.cursor('p1', i, i)
			vi.advanceTimersByTime(5)
		}
		expect(sentOf(transport.last, 'cursor')).toEqual([{ t: 'cursor', page: 'p1', x: 0, y: 0 }])
		vi.advanceTimersByTime(100)
		expect(sentOf(transport.last, 'cursor')).toEqual([
			{ t: 'cursor', page: 'p1', x: 0, y: 0 },
			{ t: 'cursor', page: 'p1', x: 9, y: 9 },
		])
		client.cursor('p1', null)
		vi.advanceTimersByTime(100)
		expect(sentOf(transport.last, 'cursor').at(-1)).toEqual({ t: 'cursor', page: null })
	})

	it('sends its positions one interval and a margin apart, so that the server keeps the last', () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		const client = new OnlineClient(
			gateway as unknown as OnlineGateway,
			'ws://host/board/a',
			transport,
		)
		transport.last.welcome({ cursorMs: 100 })
		client.cursor('p1', 0, 0)
		vi.advanceTimersByTime(5)
		client.cursor('p1', 5, 5)
		// The server drops a position less than one interval after the last it relayed: a trailing
		// position sent exactly one interval later may arrive a little early.
		vi.advanceTimersByTime(105)
		expect(sentOf(transport.last, 'cursor')).toHaveLength(1)
		vi.advanceTimersByTime(10)
		expect(sentOf(transport.last, 'cursor')).toEqual([
			{ t: 'cursor', page: 'p1', x: 0, y: 0 },
			{ t: 'cursor', page: 'p1', x: 5, y: 5 },
		])
	})

	it('sends the patch of a step before the selection it made, so that the server holds a new element', () => {
		const { transport, gateway } = joined()
		const delta = {
			...selected(['n1']),
			patch: { v: 1, base: 1, ops: [{ op: 'put', shape: { id: 'n1' } }] },
		} as unknown as Delta
		deltaOf(gateway, delta)
		expect(transport.last.sent.map((text) => JSON.parse(text).t)).toEqual(['patch', 'select'])
	})

	it('hides the pointers and the holds of the others on a lost connection, keeps the list', () => {
		const { transport, gateway, client } = joined()
		const seen = vi.fn()
		client.onPresence(seen)
		transport.last.events.message(
			peersMessage([
				{ participant: 'u1', role: 'owner', color: 0, held: [], n: 0 },
				{ participant: 'p2', role: 'guest', color: 1, page: 'p1', held: ['s1'], n: 1 },
			]),
		)
		transport.last.events.message(
			JSON.stringify({ t: 'cursor', from: 'p2', page: 'p1', x: 1, y: 2 }),
		)
		expect(gateway.setHeld).toHaveBeenLastCalledWith(['s1'])
		transport.last.lose()
		expect(gateway.setHeld).toHaveBeenLastCalledWith([])
		const last = seen.mock.calls.at(-1)?.[0]
		expect(last.cursors.size).toBe(0)
		expect(last.peers).toHaveLength(2)
	})

	it('sends its selection again after a new welcome, the server having released it', () => {
		const { transport, gateway } = joined()
		deltaOf(gateway, selected(['s1']))
		transport.last.lose()
		vi.advanceTimersByTime(500)
		transport.last.welcome({ pages: ['p1', 'p2'] })
		deltaOf(gateway, selected(['s1']))
		expect(sentOf(transport.last, 'select')).toEqual([
			{ t: 'select', n: 2, page: 'p1', ids: ['s1'] },
		])
	})
})

/** The core gives the client a delta on page `page`, as after the user switched page. */
function onPage(gateway: ReturnType<typeof fakeGateway>, page: string): void {
	gateway.view(page, { x: 0, y: 0, zoom: 1 })
	deltaOf(gateway, { page, selection: [] } as unknown as Delta)
}

/** The server marks `lead` on the entry of `leader` (none when `null`), of `u1` and `p2`. */
function leadBy(link: FakeLink, leader: string | null): void {
	link.events.message(
		peersMessage(
			['u1', 'p2'].map((participant) => ({
				participant,
				role: 'owner',
				name: participant === 'p2' ? 'Cleo' : 'Ada',
				color: 0,
				held: [],
				n: 0,
				...(participant === leader ? { lead: true } : {}),
			})),
		),
	)
}

describe('The facilitation of an online page (change facilitation, design D4)', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('lead(true) sends lead then the goto of the current page', () => {
		const { transport, gateway, client } = joined()
		gateway.view('p2', { x: 0, y: 0, zoom: 1 })
		client.lead(true)
		expect(
			transport.last.sent.map((text) => JSON.parse(text)).filter((m) => m.t !== 'select'),
		).toEqual([
			{ t: 'lead', on: true },
			{ t: 'goto', page: 'p2' },
		])
	})

	it('sends one goto on a change of page while it leads', () => {
		const { transport, gateway, client } = joined()
		client.lead(true)
		leadBy(transport.last, 'u1')
		onPage(gateway, 'p2')
		onPage(gateway, 'p2')
		expect(sentOf(transport.last, 'goto')).toEqual([
			{ t: 'goto', page: 'p1' },
			{ t: 'goto', page: 'p2' },
		])
	})

	it('sends no goto when it does not lead, nor while it presents', () => {
		const { transport, gateway, client } = joined()
		onPage(gateway, 'p2')
		expect(sentOf(transport.last, 'goto')).toEqual([])
		client.lead(true)
		leadBy(transport.last, 'u1')
		client.present('f1')
		onPage(gateway, 'p1')
		expect(sentOf(transport.last, 'goto')).toEqual([{ t: 'goto', page: 'p2' }])
	})

	it('stops sending goto once another owner took the lead over', () => {
		const { transport, gateway, client } = joined()
		client.lead(true)
		leadBy(transport.last, 'u1')
		leadBy(transport.last, 'p2')
		onPage(gateway, 'p2')
		expect(sentOf(transport.last, 'goto')).toEqual([{ t: 'goto', page: 'p1' }])
	})

	it('switches to the page of a received goto it holds, and ignores one it does not', () => {
		const { transport, gateway } = joined()
		transport.last.events.message(JSON.stringify({ t: 'goto', from: 'p2', page: 'p2' }))
		expect(gateway.switchPage).toHaveBeenLastCalledWith('p2')
		gateway.switchPage.mockClear()
		transport.last.events.message(JSON.stringify({ t: 'goto', from: 'p2', page: 'p9' }))
		expect(gateway.switchPage).not.toHaveBeenCalled()
	})

	it("sends nothing for a guest's lead and present", () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		const client = new OnlineClient(
			gateway as unknown as OnlineGateway,
			'ws://host/board/a',
			transport,
		)
		transport.last.welcome({ role: 'guest' })
		client.lead(true)
		client.present('f1')
		expect(transport.last.sent).toEqual([])
	})

	it('present sends the slide of an owner, and null at the end', () => {
		const { transport, client } = joined()
		client.present('f1')
		client.present(null)
		expect(sentOf(transport.last, 'present')).toEqual([
			{ t: 'present', frame: 'f1' },
			{ t: 'present', frame: null },
		])
	})

	it('gives the views the leader of the peers and the slide of a slide message', () => {
		const { transport, client } = joined()
		const seen = vi.fn()
		client.onFacilitation(seen)
		leadBy(transport.last, 'p2')
		expect(seen.mock.calls.at(-1)?.[0]).toMatchObject({
			leader: { participant: 'p2', name: 'Cleo' },
			selfLeads: false,
			slide: null,
		})
		transport.last.events.message(
			JSON.stringify({ t: 'slide', from: 'p2', frame: 'f2', n: 2, total: 3 }),
		)
		expect(seen.mock.calls.at(-1)?.[0].slide).toEqual({ frame: 'f2', n: 2, total: 3 })
		transport.last.events.message(JSON.stringify({ t: 'slide', frame: null }))
		expect(seen.mock.calls.at(-1)?.[0].slide).toBeNull()
		leadBy(transport.last, 'u1')
		expect(seen.mock.calls.at(-1)?.[0]).toMatchObject({ leader: null, selfLeads: true })
	})

	it('gives the views the slide of a welcome, and a welcome without one ends it', () => {
		const transport = new FakeTransport()
		const gateway = fakeGateway()
		const client = new OnlineClient(
			gateway as unknown as OnlineGateway,
			'ws://host/board/a',
			transport,
		)
		const seen = vi.fn()
		client.onFacilitation(seen)
		transport.last.isOpen = true
		transport.last.events.message(
			JSON.stringify({
				t: 'welcome',
				participant: 'u1',
				seed: 'ab',
				role: 'guest',
				seq: 1,
				document: { shapes: [], pages: [{ id: 'p1', name: 'p1', shapes: [] }] },
				slide: { frame: 'f2', n: 2, total: 2 },
			}),
		)
		expect(seen.mock.calls.at(-1)?.[0].slide).toEqual({ frame: 'f2', n: 2, total: 2 })
		transport.last.welcome({ role: 'guest' })
		expect(seen.mock.calls.at(-1)?.[0].slide).toBeNull()
	})
})

type Cursors = Map<string, { page: string; x: number; y: number }>

/**
 * Subscribes to the pointers of the others (change `online-pan-fluidity`, design D4), read through
 * a cast so that a client without `onCursors` fails the assertions rather than the compiler.
 */
function watchCursors(client: OnlineClient) {
	const seen = vi.fn<(cursors: Cursors) => void>()
	const subscribe = (client as unknown as { onCursors?: (l: (c: Cursors) => void) => unknown })
		.onCursors
	subscribe?.call(client, (cursors) => seen(new Map(cursors)))
	return seen
}

describe('Presence does not redraw the board page', () => {
	const twoPeers = peersMessage([
		{ participant: 'u1', role: 'owner', color: 0, held: [], n: 0 },
		{ participant: 'p2', role: 'guest', name: 'Bob', color: 1, held: [], n: 0 },
	])

	it('A received pointer calls the pointer listeners, not the presence listeners', () => {
		const { transport, client } = joined()
		transport.last.events.message(twoPeers)
		const presence = vi.fn()
		client.onPresence(presence)
		const cursors = watchCursors(client)
		transport.last.events.message(
			JSON.stringify({ t: 'cursor', from: 'p2', page: 'p1', x: 10, y: 20 }),
		)
		expect(cursors).toHaveBeenCalledTimes(1)
		expect(cursors.mock.calls[0]?.[0].get('p2')).toEqual({ page: 'p1', x: 10, y: 20 })
		expect(presence).not.toHaveBeenCalled()
	})

	it('A list of the participants calls the presence listeners', () => {
		const { transport, client } = joined()
		const presence = vi.fn()
		client.onPresence(presence)
		transport.last.events.message(twoPeers)
		expect(presence).toHaveBeenCalledTimes(1)
	})

	it('A participant who leaves takes its pointer from the pointer listeners', () => {
		const { transport, client } = joined()
		transport.last.events.message(twoPeers)
		const cursors = watchCursors(client)
		transport.last.events.message(
			JSON.stringify({ t: 'cursor', from: 'p2', page: 'p1', x: 10, y: 20 }),
		)
		transport.last.events.message(
			peersMessage([{ participant: 'u1', role: 'owner', color: 0, held: [], n: 0 }]),
		)
		expect(cursors.mock.calls.at(-1)?.[0].has('p2')).toBe(false)
	})
})
