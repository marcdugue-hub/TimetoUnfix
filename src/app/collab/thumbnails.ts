import type { Fetcher } from './auth'

/** What a send of a preview gave. */
export type ThumbnailResult = 'sent' | 'stale' | 'failed' | 'busy'

/** When the editor of an owner sends the preview of the first page (change `board-thumbnails`). */
export class ThumbnailSchedule {
	constructor(_send: (rev: number) => Promise<ThumbnailResult>) {}
	seen(_seq: number): void {}
	pending(_count: number): void {}
	changed(_key: string): void {}
}

export async function putThumbnail(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_rev: number,
	_png: Uint8Array | null,
): Promise<'sent' | 'stale' | 'failed'> {
	throw new Error('not implemented')
}

export async function getThumbnail(
	_fetcher: Fetcher,
	_csrf: string,
	_board: string,
	_rev: number,
): Promise<Blob | null> {
	throw new Error('not implemented')
}
