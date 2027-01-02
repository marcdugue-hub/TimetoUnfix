import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
	fileMessage,
	fileOf,
	isOpenedForFile,
	isReady,
	isTrusted,
	readyMessage,
	receiveFile,
	serveFile,
	WAIT_MS,
} from './handover'

const ORIGIN = 'http://localhost:5173'

/** A window as far as the hand-over sees it: messages in, messages out. */
class Peer {
	listeners = new Set<(e: MessageEvent) => void>()
	sent: { data: unknown; origin: string; transfer: Transferable[] | undefined }[] = []
	addEventListener(_type: 'message', l: (e: MessageEvent) => void) {
		this.listeners.add(l)
	}
	removeEventListener(_type: 'message', l: (e: MessageEvent) => void) {
		this.listeners.delete(l)
	}
	postMessage(data: unknown, origin: string, transfer?: Transferable[]) {
		this.sent.push({ data, origin, transfer })
	}
	receive(data: unknown, source: unknown, origin = ORIGIN) {
		for (const l of [...this.listeners]) l({ data, source, origin } as MessageEvent)
	}
}

describe('The messages of the hand-over', () => {
	it('a window knows it was opened for a file by its address and its opener', () => {
		expect(isOpenedForFile('#open', {})).toBe(true)
		expect(isOpenedForFile('#open', null)).toBe(false)
		expect(isOpenedForFile('', {})).toBe(false)
		expect(isOpenedForFile('#other', {})).toBe(false)
	})

	it('recognizes its own messages and nothing else', () => {
		expect(isReady(readyMessage())).toBe(true)
		expect(isReady({ type: 'something-else' })).toBe(false)
		expect(isReady(null)).toBe(false)
		const file = { name: 'plan.ttufx', bytes: new Uint8Array([1, 2, 3]) }
		expect(fileOf(fileMessage(file))).toEqual(file)
		expect(fileOf({ type: 'ttufx:file', name: 3, bytes: new Uint8Array() })).toBeNull()
		expect(fileOf({ type: 'ttufx:file', name: 'a', bytes: 'not bytes' })).toBeNull()
		expect(fileOf('hello')).toBeNull()
		expect(fileOf(undefined)).toBeNull()
	})

	it('trusts a message only from the same origin and the expected window', () => {
		const child = {}
		expect(isTrusted({ origin: ORIGIN, source: child }, { origin: ORIGIN, source: child })).toBe(
			true,
		)
		expect(
			isTrusted(
				{ origin: 'https://evil.example', source: child },
				{ origin: ORIGIN, source: child },
			),
		).toBe(false)
		expect(isTrusted({ origin: ORIGIN, source: {} }, { origin: ORIGIN, source: child })).toBe(false)
		expect(isTrusted({ origin: ORIGIN, source: null }, { origin: ORIGIN, source: child })).toBe(
			false,
		)
	})
})

describe('Handing a file to the window that was opened for it', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('the new window asks, the opener answers with the file, and nothing is left behind', async () => {
		const opener = new Peer()
		const me = new Peer()
		const waiting = receiveFile(me, opener, ORIGIN)
		expect(opener.sent.map((m) => [m.data, m.origin])).toEqual([[readyMessage(), ORIGIN]])

		const child = new Peer()
		const mine = new Peer()
		const bytes = new Uint8Array([9, 8, 7])
		serveFile(mine, child, { name: 'plan.ttufx', bytes }, ORIGIN)
		mine.receive(readyMessage(), child)
		const [answer] = child.sent
		expect(answer?.origin).toBe(ORIGIN)
		expect(fileOf(answer?.data)).toEqual({ name: 'plan.ttufx', bytes })
		// The opener keeps its own copy, so that it can hand the file over again.
		expect(answer?.transfer?.[0]).not.toBe(bytes.buffer)
		expect(mine.listeners.size).toBe(0)

		me.receive(answer?.data, opener)
		expect(await waiting).toEqual({ name: 'plan.ttufx', bytes })
		expect(me.listeners.size).toBe(0)
	})

	it('the new window ignores a message from another window or another origin', async () => {
		const opener = new Peer()
		const me = new Peer()
		const waiting = receiveFile(me, opener, ORIGIN)
		const file = fileMessage({ name: 'x.ttufx', bytes: new Uint8Array([1]) })
		me.receive(file, {})
		me.receive(file, opener, 'https://evil.example')
		expect(me.listeners.size).toBe(1)
		await vi.advanceTimersByTimeAsync(WAIT_MS)
		expect(await waiting).toBeNull()
	})

	it('the new window starts blank when nobody answers within the wait', async () => {
		const opener = new Peer()
		const me = new Peer()
		const waiting = receiveFile(me, opener, ORIGIN)
		await vi.advanceTimersByTimeAsync(WAIT_MS - 1)
		expect(me.listeners.size).toBe(1)
		await vi.advanceTimersByTimeAsync(1)
		expect(await waiting).toBeNull()
		expect(me.listeners.size).toBe(0)
		expect(WAIT_MS).toBe(5000)
	})

	it('the opener answers only the window it opened, and only to a ready message', () => {
		const child = new Peer()
		const stranger = new Peer()
		const me = new Peer()
		serveFile(me, child, { name: 'a.ttufx', bytes: new Uint8Array([1]) }, ORIGIN)
		me.receive(readyMessage(), stranger)
		me.receive(readyMessage(), child, 'https://evil.example')
		me.receive({ type: 'noise' }, child)
		expect(child.sent).toEqual([])
		expect(stranger.sent).toEqual([])
		me.receive(readyMessage(), child)
		expect(child.sent).toHaveLength(1)
	})

	it('the opener stops listening when the window never asks', async () => {
		const me = new Peer()
		serveFile(me, new Peer(), { name: 'a.ttufx', bytes: new Uint8Array() }, ORIGIN)
		expect(me.listeners.size).toBe(1)
		await vi.advanceTimersByTimeAsync(60_000)
		expect(me.listeners.size).toBe(0)
	})
})
