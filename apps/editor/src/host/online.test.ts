import { afterEach, describe, expect, it, vi } from 'vitest'
import { webBoardTransport } from './online'

/** A stand-in `WebSocket`: records what is sent and lets the test fire its events. */
class StubSocket {
	static readonly OPEN = 1
	static last: StubSocket | null = null
	readyState = 0
	sent: string[] = []
	closed = false
	private readonly listeners = new Map<string, ((event: unknown) => void)[]>()
	constructor(readonly url: string) {
		StubSocket.last = this
	}
	addEventListener(type: string, listener: (event: unknown) => void): void {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
	}
	send(text: string): void {
		this.sent.push(text)
	}
	close(): void {
		this.closed = true
	}
	fire(type: string, event: unknown = {}): void {
		for (const listener of this.listeners.get(type) ?? []) listener(event)
	}
}

function events() {
	return { opened: vi.fn(), message: vi.fn(), closed: vi.fn() }
}

describe('The web board transport', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
		StubSocket.last = null
	})

	it('opens a WebSocket on the address and reports open and messages once each', () => {
		vi.stubGlobal('WebSocket', StubSocket)
		const e = events()
		webBoardTransport.open('ws://host/board/a', e)
		const socket = StubSocket.last
		expect(socket?.url).toBe('ws://host/board/a')
		socket?.fire('open')
		socket?.fire('message', { data: '{"t":"x"}' })
		expect(e.opened).toHaveBeenCalledTimes(1)
		expect(e.message).toHaveBeenCalledExactlyOnceWith('{"t":"x"}')
	})

	it('reports one closed for an error followed by a close', () => {
		vi.stubGlobal('WebSocket', StubSocket)
		const e = events()
		webBoardTransport.open('ws://host/board/a', e)
		StubSocket.last?.fire('error')
		StubSocket.last?.fire('close')
		expect(e.closed).toHaveBeenCalledTimes(1)
	})

	it('reports closed for a close alone', () => {
		vi.stubGlobal('WebSocket', StubSocket)
		const e = events()
		webBoardTransport.open('ws://host/board/a', e)
		StubSocket.last?.fire('close')
		expect(e.closed).toHaveBeenCalledTimes(1)
	})

	it('sends only while the socket is open', () => {
		vi.stubGlobal('WebSocket', StubSocket)
		const link = webBoardTransport.open('ws://host/board/a', events())
		const socket = StubSocket.last as StubSocket
		expect(link.send('early')).toBe(false)
		socket.readyState = StubSocket.OPEN
		expect(link.send('now')).toBe(true)
		expect(socket.sent).toEqual(['now'])
		link.close()
		expect(socket.closed).toBe(true)
	})
})
