import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getThumbnail, putThumbnail, type ThumbnailResult, ThumbnailSchedule } from './thumbnails'

/** A fake `fetch` answering `status` with `body` (no body for 204). */
function fakeFetch(status: number, body?: BodyInit) {
	return vi.fn(
		async (_input: RequestInfo | URL, _init?: RequestInit) =>
			new Response(status === 204 ? null : (body ?? null), { status }),
	)
}

/** The header `name` of a call of a fake `fetch`. */
function header(init: RequestInit | undefined, name: string): string | null {
	return new Headers(init?.headers).get(name)
}

/** A schedule whose sends answer `result`, and the spy of its sends. */
function scheduled(result: ThumbnailResult = 'sent') {
	const send = vi.fn(async (_rev: number) => result)
	return { schedule: new ThumbnailSchedule(send), send }
}

/** Lets the promises of a send settle. */
async function settle(): Promise<void> {
	for (let i = 0; i < 5; i++) await Promise.resolve()
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

describe("An owner's editor sends the preview of the first page", () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('Reordering the pages replaces the preview — a new key fires after 2 seconds of calm', async () => {
		const { schedule, send } = scheduled()
		schedule.seen(3)
		schedule.changed('one-first')
		await vi.advanceTimersByTimeAsync(2000)
		expect(send).toHaveBeenCalledTimes(1)
		expect(send).toHaveBeenLastCalledWith(3)
		schedule.seen(4)
		schedule.changed('two-first')
		await vi.advanceTimersByTimeAsync(1000)
		// Another change within the 2 seconds starts them again.
		schedule.seen(5)
		schedule.changed('two-first-moved')
		await vi.advanceTimersByTimeAsync(1999)
		expect(send).toHaveBeenCalledTimes(1)
		await vi.advanceTimersByTimeAsync(1)
		expect(send).toHaveBeenCalledTimes(2)
		expect(send).toHaveBeenLastCalledWith(5)
	})

	it('An edit of the first page replaces a stale preview — no fire while an own patch waits', async () => {
		const { schedule, send } = scheduled()
		schedule.seen(3)
		schedule.pending(1)
		schedule.changed('edited')
		await vi.advanceTimersByTimeAsync(5000)
		expect(send).toHaveBeenCalledTimes(0)
		// The server numbers the patch: the revision is the one the picture shows.
		schedule.seen(4)
		schedule.pending(0)
		await vi.advanceTimersByTimeAsync(0)
		expect(send).toHaveBeenCalledTimes(1)
		expect(send).toHaveBeenLastCalledWith(4)
	})

	it('An edit of the first page replaces a stale preview — an unchanged key fires nothing', async () => {
		const { schedule, send } = scheduled()
		schedule.seen(1)
		schedule.changed('same')
		await vi.advanceTimersByTimeAsync(2000)
		await settle()
		expect(send).toHaveBeenCalledTimes(1)
		// A change of another page leaves the key of the first page as it was.
		schedule.seen(2)
		schedule.changed('same')
		await vi.advanceTimersByTimeAsync(5000)
		expect(send).toHaveBeenCalledTimes(1)
	})

	it('An edit of the first page replaces a stale preview — a send that throws is tried again at the next change', async () => {
		const send = vi.fn(async (_rev: number): Promise<ThumbnailResult> => {
			throw new Error('the picture could not be drawn')
		})
		const schedule = new ThumbnailSchedule(send)
		schedule.seen(1)
		schedule.changed('k')
		await vi.advanceTimersByTimeAsync(2000)
		await settle()
		schedule.changed('k')
		await vi.advanceTimersByTimeAsync(2000)
		expect(send).toHaveBeenCalledTimes(2)
	})

	it('Emptying the first page brings back the placeholder — a blank is sent as an empty body', async () => {
		const fetcher = fakeFetch(204)
		expect(await putThumbnail(fetcher, 'csrf-1', 'my board', 7, null)).toBe('sent')
		expect(fetcher).toHaveBeenCalledTimes(1)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/my%20board/thumbnail?rev=7')
		expect(init?.method).toBe('PUT')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
		expect(new Uint8Array(await new Response(init?.body ?? null).arrayBuffer())).toHaveLength(0)
		const withPicture = fakeFetch(204)
		expect(await putThumbnail(withPicture, 'csrf-1', 'a', 8, PNG)).toBe('sent')
		const [, sent] = withPicture.mock.calls[0] ?? []
		expect(header(sent, 'Content-Type')).toBe('image/png')
		expect(new Uint8Array(await new Response(sent?.body ?? null).arrayBuffer())).toEqual(PNG)
	})
})

describe('The server keeps one preview per board, by revision', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('An older or a future revision is refused — stale is dropped silently', async () => {
		const refused = fakeFetch(409, JSON.stringify({ code: 'stale' }))
		expect(await putThumbnail(refused, 'csrf-1', 'a', 2, PNG)).toBe('stale')
		const failed = fakeFetch(503, JSON.stringify({ code: 'unavailable' }))
		expect(await putThumbnail(failed, 'csrf-1', 'a', 2, PNG)).toBe('failed')
		// A stale answer is not sent again for the same key; a failure is, at the next change.
		const stale = scheduled('stale')
		stale.schedule.seen(2)
		stale.schedule.changed('k')
		await vi.advanceTimersByTimeAsync(2000)
		await settle()
		stale.schedule.changed('k')
		await vi.advanceTimersByTimeAsync(5000)
		expect(stale.send).toHaveBeenCalledTimes(1)
		const lost = scheduled('failed')
		lost.schedule.seen(2)
		lost.schedule.changed('k')
		await vi.advanceTimersByTimeAsync(2000)
		await settle()
		lost.schedule.changed('k')
		await vi.advanceTimersByTimeAsync(2000)
		expect(lost.send).toHaveBeenCalledTimes(2)
	})
})

describe('Each board row shows a preview of its first page', () => {
	it('A board row shows its first page — the preview of a revision is read with the token', async () => {
		const fetcher = fakeFetch(200, new Blob([PNG], { type: 'image/png' }))
		const blob = await getThumbnail(fetcher, 'csrf-1', 'my board', 4)
		expect(blob).not.toBeNull()
		expect(new Uint8Array(await (blob as Blob).arrayBuffer())).toEqual(PNG)
		const [address, init] = fetcher.mock.calls[0] ?? []
		expect(address).toBe('/board/my%20board/thumbnail?rev=4')
		expect(init?.method ?? 'GET').toBe('GET')
		expect(init?.credentials).toBe('same-origin')
		expect(header(init, 'X-CSRF-Token')).toBe('csrf-1')
		expect(await getThumbnail(fakeFetch(404, '{"code":"not-found"}'), 'csrf-1', 'a', 1)).toBeNull()
	})
})
