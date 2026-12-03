import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Delta } from '../../core-pkg/board'
import type { BoardLink, BoardLinkEvents, BoardTransport } from '../../host/online'
import { OnlineClient, type OnlineGateway, onlineAddress } from './client'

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
	welcome(fields: Partial<{ role: string; seq: number; pages: string[] }> = {}): void {
		this.isOpen = true
		this.events.opened()
		const pages = (fields.pages ?? ['p1']).map((id) => ({ id, name: id, shapes: [] }))
		this.events.message(
			JSON.stringify({
				t: 'welcome',
				participant: 'u1',
				seed: 'ab',
				role: fields.role ?? 'owner',
				seq: fields.seq ?? 1,
				document: { shapes: [], pages },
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
	open(_address: string, events: BoardLinkEvents): BoardLink {
		const link = new FakeLink(events)
		this.links.push(link)
		return link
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
