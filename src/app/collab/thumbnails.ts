/**
 * The previews of the boards on the documents page (change `board-thumbnails`, design D2): the
 * only module of the page that names the route `/board/<name>/thumbnail`, on the page's own origin
 * with the CSRF token of the owner's session, and the schedule of the sends of an owner's editor.
 * It takes `fetch` as a parameter, so that tests drive it without a server.
 */

import type { Fetcher } from './auth'

/** What a send of a preview gave: `busy` when the editor could not draw it yet. */
export type ThumbnailResult = 'sent' | 'stale' | 'failed' | 'busy'

/** The calm, in ms, after the last change of the first page before its preview is sent. */
export const THUMBNAIL_CALM_MS = 2000

/** The address of the preview of `board` for revision `rev`. */
function thumbnailAddress(board: string, rev: number): string {
	return `/board/${encodeURIComponent(board)}/thumbnail?rev=${rev}`
}

/**
 * When the editor of an owner sends the preview of the first page (design D2): 2 seconds after the
 * last change of the key of the first page (the first key, given at the join, counts as a change),
 * only when no own patch waits for the server, so that the revision sent is the one the picture
 * shows. A key equal to the last one sent fires nothing; a `stale` answer is dropped (a newer
 * preview exists); a failure is sent again at the next change, and a busy editor 2 seconds later.
 */
export class ThumbnailSchedule {
	private seq = 0
	private waiting = 0
	private key: string | undefined
	private sentKey: string | undefined
	private timer: ReturnType<typeof setTimeout> | undefined
	private due = false

	constructor(private readonly send: (rev: number) => Promise<ThumbnailResult>) {}

	/** The last sequence number received from the server. */
	seen(seq: number): void {
		this.seq = seq
	}

	/** The number of own patches the server has not numbered yet. */
	pending(count: number): void {
		this.waiting = count
		if (count === 0 && this.due) this.fire()
	}

	/** The key of the first page after a delta. */
	changed(key: string): void {
		// The same key as the one waiting: its 2 seconds go on.
		if (key === this.key && (this.timer !== undefined || this.due)) return
		this.key = key
		this.due = false
		if (this.timer !== undefined) clearTimeout(this.timer)
		this.timer = undefined
		if (key !== this.sentKey) this.arm()
	}

	/** Stops the schedule (the page leaves the board). */
	stop(): void {
		if (this.timer !== undefined) clearTimeout(this.timer)
		this.timer = undefined
		this.due = false
	}

	private arm(): void {
		this.timer = setTimeout(() => {
			this.timer = undefined
			this.due = true
			if (this.waiting === 0) this.fire()
		}, THUMBNAIL_CALM_MS)
	}

	private fire(): void {
		this.due = false
		const key = this.key
		this.sentKey = key
		const sent = this.send(this.seq).catch((): ThumbnailResult => 'failed')
		void sent.then((result) => {
			if (result === 'failed' && this.sentKey === key) this.sentKey = undefined
			if (result === 'busy' && this.sentKey === key) {
				this.sentKey = undefined
				if (this.timer === undefined) this.arm()
			}
		})
	}
}

/** Sends the preview of `board` computed for revision `rev`: a PNG, or `null` for a blank page. */
export async function putThumbnail(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	rev: number,
	png: Uint8Array | null,
): Promise<'sent' | 'stale' | 'failed'> {
	try {
		const answer = await fetcher(thumbnailAddress(board, rev), {
			method: 'PUT',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { 'X-CSRF-Token': csrf, 'Content-Type': 'image/png' },
			body: (png ?? new Uint8Array()) as BodyInit,
		})
		if (answer.ok) return 'sent'
		const text = await answer.text().catch(() => '')
		let code: unknown
		try {
			code = (JSON.parse(text) as { code?: unknown }).code
		} catch {
			code = undefined
		}
		return answer.status === 409 && code === 'stale' ? 'stale' : 'failed'
	} catch {
		return 'failed'
	}
}

/** The stored preview of `board` for revision `rev`, or `null` when there is none. */
export async function getThumbnail(
	fetcher: Fetcher,
	csrf: string,
	board: string,
	rev: number,
): Promise<Blob | null> {
	try {
		// The address holds the revision and the answer is immutable: the browser's cache may serve it.
		const answer = await fetcher(thumbnailAddress(board, rev), {
			method: 'GET',
			credentials: 'same-origin',
			headers: { 'X-CSRF-Token': csrf },
		})
		return answer.ok ? await answer.blob() : null
	} catch {
		return null
	}
}
