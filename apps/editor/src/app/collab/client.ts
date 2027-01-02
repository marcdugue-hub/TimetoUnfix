import type { Camera, Delta, Document, Input, Patch } from '../../core-pkg/board'
import type { BoardLink, BoardTransport, UploadAnswer } from '../../host/online'
import { retryDelay } from './backoff'
import { leaderOf, selfLeads, shouldGoto, slideOf } from './facilitation'
import { type MediaAddresses, mediaAddresses } from './media'
import { Pending } from './pending'
import { heldByOthers, keptSelection, type Peer, Throttle } from './presence'
import type {
	CursorMessage,
	FacilitationMessage,
	PatchMessage,
	Role,
	SelectMessage,
	ServerMessage,
	Slide,
} from './protocol'
import { ThumbnailSchedule } from './thumbnails'

/** What the views of the presence read (change `presence`, design D6). */
export interface Presence {
	self: string | null
	color: number | null
	peers: Peer[]
	cursors: Map<string, { page: string; x: number; y: number }>
}

/**
 * What the client of an owner needs to send the preview of the first page (change
 * `board-thumbnails`, design D2): its key after a change, its PNG (`null` blank, `undefined` try
 * later; the snapshot is taken at the call) and the upload for a revision.
 */
export interface ThumbnailSource {
	key(): string
	draw(): Promise<Uint8Array | null | undefined>
	upload(rev: number, png: Uint8Array | null): Promise<'sent' | 'stale' | 'failed'>
}

/** What the views of the facilitation read (change `facilitation`, design D4). */
export interface Facilitation {
	leader: Peer | null
	selfLeads: boolean
	slide: Slide | null
}

/** What the client needs of the gateway: the only path to the core (foundations, D1). */
export interface OnlineGateway {
	seed(doc: Document): void
	send(input: Input, record?: boolean): Delta
	onDelta(listener: (delta: Delta) => void): () => void
	/** Turns the board read-only while the link is lost (change `online-client`, design D4). */
	setReadOnly(on: boolean): void
	/** The elements the other participants hold (change `presence`, design D5). */
	setHeld(ids: string[]): void
	currentPage(): string
	pages(): readonly { id: string }[]
	switchPage(id: string): void
	camera(): Camera
	setCamera(camera: Camera): void
	/** Gives the gateway the way to share the images it takes in (change `online-images`, D9). */
	setSharing(sharing: AssetSharing | null): void
	/** True when the core holds the bytes of asset `id`. */
	hasAsset(id: string): boolean
	/** Takes in the bytes of a picture read from the server: the asset the core made, if any. */
	addAsset(bytes: Uint8Array): { assetId: string; fresh: boolean } | null
	/** Drops an asset taken in again. */
	discardAsset(id: string): void
	/** Draws the board again, once a picture arrived. */
	redraw(): void
}

/**
 * How the gateway shares an image of an online board (change `online-images`, design D9): it
 * uploads the prepared bytes of asset `id`; the answer is refused as `unsafe` when the server
 * stored them under another id, and `forbidden` without a request when the page holds no key.
 */
export interface AssetSharing {
	upload(bytes: Uint8Array, id: string): Promise<UploadAnswer>
	/**
	 * Resolves once no picture is being fetched or waiting, or after `ms` milliseconds (change
	 * `online-import-export`, design D4): a save waits for the pictures still on their way.
	 */
	settled(ms: number): Promise<void>
}

/** The pictures fetched at once (design D9). */
const FETCHES = 4

/** The assets the shapes of `doc` name, on every page. */
function namedAssets(doc: Document): Set<string> {
	const ids = new Set<string>()
	const shapes = [...(doc.shapes ?? []), ...(doc.pages ?? []).flatMap((p) => p.shapes ?? [])]
	for (const shape of shapes) if (shape.asset) ids.add(shape.asset)
	return ids
}

/** The assets the puts of `patch` name. */
function patchAssets(patch: Patch): string[] {
	const ids: string[] = []
	for (const op of patch.ops) {
		if (op.op === 'put' && op.shape.asset) ids.push(op.shape.asset)
		if (op.op === 'pageCreate') for (const s of op.page.shapes ?? []) if (s.asset) ids.push(s.asset)
	}
	return ids
}

/**
 * The online board address the page was opened with, or `null`: a page without one stays local
 * and opens no connection (spec `live-sync`). `?board=` holds a WebSocket address or a bare board
 * name, resolved on the host of the page; the `role` and `pages` of the page's address are passed
 * along (change `sync-server`, design D6, D10), which a server trusts only for tests and local
 * development. The token of a guest or reader link (`guest=` or `reader=`) is passed as `link`,
 * with the guest's `name` (change `guest-links`, design D3).
 */
export function onlineAddress(
	search: string,
	page: { protocol: string; host: string } = window.location,
	name?: string,
): string | null {
	const params = new URLSearchParams(search)
	const board = params.get('board')
	if (!board) return null
	const base = /^wss?:\/\//.test(board)
		? board
		: `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}/board/${encodeURIComponent(board)}`
	const passed = new URLSearchParams()
	for (const name of ['role', 'pages']) {
		const value = params.get(name)
		if (value !== null) passed.set(name, value)
	}
	const token = params.get('guest') ?? params.get('reader')
	if (token !== null) {
		passed.set('link', token)
		if (name !== undefined) passed.set('name', name)
	}
	const query = passed.toString()
	return query ? `${base}${base.includes('?') ? '&' : '?'}${query}` : base
}

/**
 * Where the page stands with its board (change `online-client`, design D1): the two refusals of an
 * owner join end the connection for good (change `owner-auth`, design D8).
 */
export type OnlineState = 'connecting' | 'joined' | 'reconnecting' | OwnerRefusal | LinkRefusal

/** The refusals of an owner join, which end the connection without reconnecting; `in-trash` is
 * a board put in the trash (change `documents-page`, design D6). */
export type OwnerRefusal = 'sign-in-required' | 'not-owner' | 'in-trash'

function isOwnerRefusal(code: string): code is OwnerRefusal {
	return code === 'sign-in-required' || code === 'not-owner' || code === 'in-trash'
}

/**
 * The refusals of a join by a link (change `guest-links`, design D7): a link that does not work,
 * was regenerated, or shares no page any more; they end the connection without reconnecting.
 */
export type LinkRefusal = 'link-invalid' | 'link-revoked' | 'no-shared-page'

/** True when `state` is a refusal of a join by a link. */
export function isLinkRefusal(state: string): state is LinkRefusal {
	return state === 'link-invalid' || state === 'link-revoked' || state === 'no-shared-page'
}

/**
 * The participant of one online board (change `sync-server`, design D10; change `online-client`,
 * design D3, D5): joins the board, seeds the page from the welcome, sends the patch of each step its
 * own user records, and applies the patches of the others as remote patches, with no history
 * entry. A second welcome (after a refused patch) gives the board back: the page shows the
 * server's state. A lost link turns the board read-only and the client joins again with a backoff;
 * the welcome that follows resynchronises the board and gives back the page's view.
 */
export class OnlineClient {
	private readonly pending = new Pending()
	private link: BoardLink | null = null
	private participant: string | null = null
	private current: OnlineState = 'connecting'
	private currentRole: Role | null = null
	private attempt = 0
	private retry: ReturnType<typeof setTimeout> | null = null
	private ended = false
	private readonly listeners = new Set<() => void>()
	/** True while the client applies a remote change: the deltas it gives are not sent back. */
	private applying = false
	private readonly stopDeltas: () => void
	private readonly media: MediaAddresses
	/** The account of the last welcome, given to a signed-in owner. */
	private currentAccount: { name: string } | null = null
	/** The upload key of the last welcome; none for a reader. */
	private key: string | null = null
	/** The pictures asked for in this session, so that each is fetched once. */
	private readonly requested = new Set<string>()
	/** The pictures waiting for a free fetch. */
	private readonly queue: string[] = []
	private fetching = 0
	/** The saves waiting until no picture is being fetched. */
	private idle: (() => void)[] = []
	/** The presence (change `presence`, design D6): the list of the last `peers`, the pointers of
	 * the others, the colour and pointer interval of the last welcome. */
	private peers: Peer[] = []
	private readonly cursors = new Map<string, { page: string; x: number; y: number }>()
	private color: number | null = null
	private cursorMs = 50
	private cursorThrottle = this.throttle()
	private readonly presenceListeners = new Set<(presence: Presence) => void>()
	private readonly cursorListeners = new Set<(cursors: Presence['cursors']) => void>()
	/** The number of the last `select` sent, and the selection it sent. */
	private selectN = 0
	private sentSelection: { page: string; ids: string[] } | null = null
	/** The held ids last given to the gateway, as a key. */
	private givenHeld = ''
	/** The facilitation (change `facilitation`, design D4): the page of the last `goto` sent,
	 * whether this page presents, the slide it follows. */
	private sentGoto: string | null = null
	private presenting = false
	private slide: Slide | null = null
	private readonly facilitationListeners = new Set<(facilitation: Facilitation) => void>()
	/** The last sequence number the server sent (change `board-thumbnails`). */
	private seq = 0
	private thumbnailSource: ThumbnailSource | null = null
	private thumbnails: ThumbnailSchedule | null = null

	constructor(
		private readonly gateway: OnlineGateway,
		private readonly address: string,
		private readonly transport: BoardTransport,
	) {
		this.stopDeltas = gateway.onDelta((delta) => this.local(delta))
		this.media = mediaAddresses(address)
		this.connect()
	}

	/** The participant id the server gave, once welcomed. */
	id(): string | null {
		return this.participant
	}

	state(): OnlineState {
		return this.current
	}

	/** The role of the last welcome, `null` before the first. */
	role(): Role | null {
		return this.currentRole
	}

	/**
	 * Follows the pointers of the others (change `online-pan-fluidity`, design D4): called at each
	 * received position and when a pointer goes, with the current pointers. A received position
	 * calls no presence listener, so that it renders no page.
	 */
	onCursors(listener: (cursors: Presence['cursors']) => void): () => void {
		this.cursorListeners.add(listener)
		return () => this.cursorListeners.delete(listener)
	}

	/**
	 * Follows the presence of the participants (change `presence`, design D6): the participants,
	 * their names, colours, selections and holds, not their pointers (see `onCursors`).
	 */
	onPresence(listener: (presence: Presence) => void): () => void {
		this.presenceListeners.add(listener)
		return () => this.presenceListeners.delete(listener)
	}

	/** The presence as the views read it. */
	presence(): Presence {
		return { self: this.participant, color: this.color, peers: this.peers, cursors: this.cursors }
	}

	/** The pointer of the user over page `page` of the board, `null` when it left the board. */
	cursor(page: string, x: number | null, y = 0): void {
		this.cursorThrottle.push(x === null ? { t: 'cursor', page: null } : { t: 'cursor', page, x, y })
	}

	/** Turns leading on or off, an owner only (change `facilitation`, design D4). */
	lead(on: boolean): void {
		if (!this.facilitates()) return
		this.sendFacilitation({ t: 'lead', on })
		if (!on) return
		// Starting to lead takes the participants to the current page (design D8).
		const page = this.gateway.currentPage()
		this.sentGoto = page
		this.sendFacilitation({ t: 'goto', page })
	}

	/** The presenter's current slide, `null` at the end, an owner only (design D4). */
	present(frame: string | null): void {
		if (!this.facilitates()) return
		this.presenting = frame !== null
		this.sendFacilitation({ t: 'present', frame })
	}

	/** Follows the facilitation: the leader, whether the page leads, the followed slide. */
	onFacilitation(listener: (facilitation: Facilitation) => void): () => void {
		this.facilitationListeners.add(listener)
		return () => this.facilitationListeners.delete(listener)
	}

	/** The facilitation as the views read it. */
	facilitation(): Facilitation {
		return {
			leader: leaderOf(this.peers, this.participant),
			selfLeads: selfLeads(this.peers, this.participant),
			slide: this.slide,
		}
	}

	/** True when this page may lead and present: an owner who joined. */
	private facilitates(): boolean {
		return this.participant !== null && this.currentRole === 'owner'
	}

	private sendFacilitation(message: FacilitationMessage): void {
		this.link?.send(JSON.stringify(message))
	}

	private facilitationChanged(): void {
		const facilitation = this.facilitation()
		for (const listener of this.facilitationListeners) listener(facilitation)
	}

	/** Sends the `goto` of the page of `delta` while the page leads and does not present. */
	private sendGoto(delta: Delta): void {
		const state = {
			leading: selfLeads(this.peers, this.participant),
			presenting: this.presenting,
			page: delta.page,
			sent: this.sentGoto,
		}
		if (!this.facilitates() || !shouldGoto(state)) return
		this.sentGoto = delta.page
		this.sendFacilitation({ t: 'goto', page: delta.page })
	}

	/**
	 * Sends the preview of the first page while the page is joined as owner (change
	 * `board-thumbnails`, design D2): given by the page of a signed-in owner with its CSRF token;
	 * a guest or a reader never sends one.
	 */
	sendThumbnails(source: ThumbnailSource): void {
		this.thumbnailSource = source
		this.startThumbnails()
	}

	/** Starts the schedule of the previews once joined as owner with a source. */
	private startThumbnails(): void {
		const source = this.thumbnailSource
		if (this.thumbnails || !source || this.participant === null || this.currentRole !== 'owner')
			return
		this.thumbnails = new ThumbnailSchedule(async (rev) => {
			const png = await source.draw()
			return png === undefined ? 'busy' : source.upload(rev, png)
		})
		this.thumbnailsChanged()
	}

	/** Gives the schedule the revision, the own patches in flight and the key of the first page. */
	private thumbnailsChanged(): void {
		if (!this.thumbnails || !this.thumbnailSource) return
		this.thumbnails.seen(this.seq)
		this.thumbnails.pending(this.pending.size())
		this.thumbnails.changed(this.thumbnailSource.key())
	}

	/** The account of a signed-in owner, given by its welcome (change `owner-auth`, design D8). */
	account(): { name: string } | null {
		return this.currentAccount
	}

	/** Follows the state and the role; answers the function that stops following. */
	onChange(listener: () => void): () => void {
		this.listeners.add(listener)
		return () => this.listeners.delete(listener)
	}

	close(): void {
		this.ended = true
		if (this.retry !== null) clearTimeout(this.retry)
		this.retry = null
		this.stopDeltas()
		this.thumbnails?.stop()
		this.gateway.setSharing(null)
		this.link?.close()
	}

	/** The sharing of this page: uploads with the key of the last welcome (design D9). */
	private sharing(): AssetSharing {
		return {
			upload: async (bytes, id) => {
				const key = this.key
				if (key === null) return { ok: false, code: 'forbidden' }
				const answer = await this.transport.upload(this.media.upload, key, bytes)
				if (answer.ok && answer.id !== id) return { ok: false, code: 'unsafe' }
				return answer
			},
			settled: (ms) =>
				this.fetching === 0 && this.queue.length === 0
					? Promise.resolve()
					: new Promise<void>((resolve) => {
							this.idle.push(resolve)
							setTimeout(resolve, ms)
						}),
		}
	}

	/** Asks for the pictures of `ids` the core does not hold, each once per session (design D9). */
	private want(ids: Iterable<string>): void {
		for (const id of ids) {
			if (this.requested.has(id) || this.gateway.hasAsset(id)) continue
			this.requested.add(id)
			this.queue.push(id)
		}
		this.pump()
	}

	private pump(): void {
		while (this.fetching < FETCHES && this.queue.length > 0) {
			const id = this.queue.shift() as string
			this.fetching += 1
			void this.fetchPicture(id).finally(() => {
				this.fetching -= 1
				this.pump()
			})
		}
		if (this.fetching === 0 && this.queue.length === 0) {
			const waiting = this.idle
			this.idle = []
			for (const resolve of waiting) resolve()
		}
	}

	private async fetchPicture(id: string): Promise<void> {
		const bytes = await this.transport.download(this.media.picture(id))
		if (this.ended) return
		if (bytes === null) {
			// A failed fetch is tried again at the next welcome.
			this.requested.delete(id)
			return
		}
		const taken = this.gateway.addAsset(bytes)
		if (taken === null) return
		if (taken.assetId !== id) {
			// Bytes altered on the way: the placeholder stays.
			if (taken.fresh) this.gateway.discardAsset(taken.assetId)
			return
		}
		this.gateway.redraw()
	}

	private connect(): void {
		const link = this.transport.open(this.address, {
			opened: () => {},
			message: (text) => {
				if (this.link === link) this.receive(text)
			},
			closed: () => {
				if (this.link === link) this.lost()
			},
		})
		this.link = link
	}

	private lost(): void {
		this.link = null
		if (this.ended) return
		if (this.current === 'joined') {
			this.current = 'reconnecting'
			this.attempt = 0
			this.pending.clear()
			this.gateway.setReadOnly(true)
			// The pointers and holds of the others are hidden until the next welcome; the list stays.
			this.cursors.clear()
			this.giveHeld()
			this.presenceChanged()
			this.cursorsChanged()
			this.changed()
		} else {
			this.attempt += 1
		}
		this.retry = setTimeout(() => {
			this.retry = null
			if (!this.ended) this.connect()
		}, retryDelay(this.attempt))
	}

	private throttle(): Throttle<CursorMessage> {
		// A margin over the server's interval, so that the jitter of the network never brings a
		// position to the server less than one interval after the last it relayed (design D10).
		return new Throttle<CursorMessage>(
			this.cursorMs + Math.max(10, this.cursorMs / 5),
			(message) => {
				if (this.participant !== null) this.link?.send(JSON.stringify(message))
			},
			{ now: () => Date.now(), later: (run, ms) => setTimeout(run, ms) },
		)
	}

	private cursorsChanged(): void {
		for (const listener of this.cursorListeners) listener(this.cursors)
	}

	private presenceChanged(): void {
		const presence = this.presence()
		for (const listener of this.presenceListeners) listener(presence)
	}

	/** Gives the gateway the elements the others hold on the current page, when they changed. */
	private giveHeld(): void {
		const ids =
			this.current === 'reconnecting'
				? []
				: [...heldByOthers(this.peers, this.participant, this.gateway.currentPage()).keys()]
		const key = ids.join('\u0000')
		if (key === this.givenHeld) return
		this.givenHeld = key
		this.gateway.setHeld(ids)
	}

	/** Sends the selection of `delta` when it changed since the last one sent (design D6). */
	private sendSelection(delta: Delta): void {
		if (this.participant === null || !this.link || this.currentRole === 'reader') return
		const ids = (delta.selection ?? []).map((o) => o.id)
		const sent = this.sentSelection
		if (sent && sent.page === delta.page && sent.ids.join('\u0000') === ids.join('\u0000')) {
			return
		}
		if (!sent && ids.length === 0) return
		this.selectN += 1
		const message: SelectMessage = { t: 'select', n: this.selectN, page: delta.page, ids }
		this.sentSelection = { page: delta.page, ids }
		this.link.send(JSON.stringify(message))
	}

	/** The list of the participants arrived (design D6). */
	private peersArrived(peers: Peer[]): void {
		this.peers = peers
		// A participant who left takes its pointer away.
		let gone = false
		for (const id of [...this.cursors.keys()]) {
			if (!peers.some((p) => p.participant === id)) gone = this.cursors.delete(id)
		}
		this.giveHeld()
		const self = peers.find((p) => p.participant === this.participant)
		const selection = this.sentSelection?.ids ?? []
		const kept = keptSelection(selection, self, this.selectN)
		// The server gave nothing of the last selection (the hold timed out): the page drops it.
		// The elements another participant won leave the selection through `setHeld`.
		if (selection.length > 0 && kept.length === 0) {
			this.gateway.send({ type: 'clearSelection', t: 0 }, false)
		}
		this.presenceChanged()
		if (gone) this.cursorsChanged()
		this.facilitationChanged()
	}

	private changed(): void {
		for (const listener of this.listeners) listener()
	}

	private local(delta: Delta): void {
		if (this.applying) return
		const patch = delta.patch
		if (this.participant !== null && patch && this.link) {
			const message: PatchMessage = { t: 'patch', patch }
			if (this.link.send(JSON.stringify(message))) this.pending.sent(patch)
			this.thumbnailsChanged()
		}
		// After the patch, so that the server holds an element the step made (design D6).
		this.sendSelection(delta)
		this.giveHeld()
		this.sendGoto(delta)
	}

	private receive(text: string): void {
		const message = JSON.parse(text) as ServerMessage
		if (message.t === 'error' && (isOwnerRefusal(message.code) || isLinkRefusal(message.code))) {
			// The owner must sign in, the board is another owner's, or the link does not work: no
			// reconnection.
			this.ended = true
			this.current = message.code
			this.link?.close()
			this.changed()
		} else if (message.t === 'welcome') {
			this.joined(message)
		} else if (message.t === 'patch' && this.participant !== null) {
			this.seq = Math.max(this.seq, message.seq)
			const patch = this.pending.incoming(message.from, this.participant, message.patch)
			if (patch === null) {
				// An own patch back: the server numbered it.
				this.thumbnailsChanged()
				return
			}
			this.applying = true
			try {
				this.gateway.send({ type: 'remotePatch', patch, seq: message.seq, t: 0 }, false)
			} finally {
				this.applying = false
			}
			this.want(patchAssets(patch))
			this.thumbnailsChanged()
		} else if (message.t === 'peers') {
			this.peersArrived(message.peers)
		} else if (message.t === 'cursor') {
			if (message.page === null) this.cursors.delete(message.from)
			else
				this.cursors.set(message.from, { page: message.page, x: message.x ?? 0, y: message.y ?? 0 })
			this.cursorsChanged()
		} else if (message.t === 'goto') {
			// The welcome that brings a newly shared page comes before (design D4).
			if (this.gateway.pages().some((p) => p.id === message.page)) {
				this.gateway.switchPage(message.page)
			}
		} else if (message.t === 'slide') {
			this.slide = slideOf(message)
			this.facilitationChanged()
		}
	}

	/** The first welcome and every later one (design D1, D5). */
	private joined(message: Extract<ServerMessage, { t: 'welcome' }>): void {
		const back = this.current === 'reconnecting'
		const page = back ? this.gateway.currentPage() : null
		const camera = back ? this.gateway.camera() : null
		this.applying = true
		try {
			this.gateway.seed(message.document)
			this.gateway.send({ type: 'setAuthorSeed', seed: message.seed, t: 0 }, false)
			// The base version of the session is the server's (design D10).
			// It carries the board's title, outside the history (change `documents-page`, D13).
			const base: Patch = {
				v: 1,
				base: message.seq,
				ops:
					message.title === undefined
						? []
						: [
								{
									op: 'properties',
									properties: {
										title: message.title,
										author: undefined,
										description: message.document.description,
										language: message.document.language,
									},
								},
							],
			}
			this.gateway.send({ type: 'remotePatch', patch: base, seq: message.seq, t: 0 }, false)
			if (back) {
				if (page !== null && this.gateway.pages().some((p) => p.id === page)) {
					this.gateway.switchPage(page)
				}
				if (camera) this.gateway.setCamera(camera)
			}
			// A reader's board stays read-only, without the banner of a lost link (design D7).
			if (message.role === 'reader') this.gateway.setReadOnly(true)
			else if (back) this.gateway.setReadOnly(false)
		} finally {
			this.applying = false
		}
		this.pending.clear()
		this.seq = message.seq
		this.participant = message.participant
		this.currentRole = message.role
		this.key = message.upload ?? null
		this.currentAccount = message.account ?? null
		// The server released the selection of the lost connection: it is sent again on its next
		// change (design D6).
		this.sentSelection = null
		this.color = message.color ?? null
		if (message.cursorMs !== undefined && message.cursorMs !== this.cursorMs) {
			this.cursorMs = message.cursorMs
			this.cursorThrottle = this.throttle()
		}
		this.gateway.setSharing(this.sharing())
		this.current = 'joined'
		this.attempt = 0
		this.changed()
		// A welcome without a slide ends a followed presentation (design D4).
		this.slide = slideOf(message)
		this.facilitationChanged()
		this.want(namedAssets(message.document))
		this.startThumbnails()
		this.thumbnailsChanged()
	}
}
