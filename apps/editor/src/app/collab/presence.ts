import type { Role } from './protocol'

/**
 * The presence of the participants of an online board as the page holds it (change `presence`,
 * design D6): pure functions over the `peers` list the server sends, and the trailing throttle of
 * the pointer positions.
 */

/** One entry of the `peers` message (design D1). */
export interface Peer {
	participant: string
	name?: string
	role: Role
	color: number
	page?: string
	held: string[]
	n: number
	/** True on the facilitator's entry (change `facilitation`, design D1). */
	lead?: boolean
}

/** The keys of the fallback names, by role. */
export type RoleNameKey = 'presence.owner' | 'presence.guest' | 'presence.reader'

/** The initials of a name: the first letters of its first two words, else the first two letters
 * of a one-word name, in capitals; the initial of the role when the name is blank. */
export function initials(name: string, role: Role): string {
	const [first, second] = name.trim().split(/\s+/).filter(Boolean)
	if (first === undefined) return role.charAt(0).toUpperCase()
	const letters =
		second === undefined ? [...first].slice(0, 2).join('') : `${[...first][0]}${[...second][0]}`
	return letters.toUpperCase()
}

/** The name shown for a participant: its own, else the name of its role. */
export function displayName(peer: Peer, t: (key: RoleNameKey) => string): string {
	const name = peer.name?.trim()
	return name ? name : t(`presence.${peer.role}`)
}

/** The rank of a participant id (`p<n>`, numbered as they join). */
function rank(id: string): number {
	const n = Number(id.replace(/^\D+/, ''))
	return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER
}

/** The participant itself first, then the others in the order they joined. */
export function ordered(peers: readonly Peer[], self: string | null): Peer[] {
	return [...peers].sort((a, b) => {
		if (a.participant === self) return -1
		if (b.participant === self) return 1
		return rank(a.participant) - rank(b.participant)
	})
}

/** The avatars shown: all of them up to `max`, else `max - 1` and the count of the others. */
export function visible(peers: readonly Peer[], max = 8): { shown: Peer[]; more: number } {
	if (peers.length <= max) return { shown: [...peers], more: 0 }
	return { shown: peers.slice(0, max - 1), more: peers.length - (max - 1) }
}

/** The elements of `page` the others hold, each with its holder. */
export function heldByOthers(
	peers: readonly Peer[],
	self: string | null,
	page: string,
): Map<string, Peer> {
	const held = new Map<string, Peer>()
	for (const peer of peers) {
		if (peer.participant === self || peer.page !== page) continue
		for (const id of peer.held) held.set(id, peer)
	}
	return held
}

/** The selection the page keeps once the server answered its last `select` (design D6): when the
 * answer is to the last one sent, what the server did not give is dropped. */
export function keptSelection(
	selection: readonly string[],
	self: Peer | undefined,
	lastSentN: number,
): string[] {
	if (!self || self.n !== lastSentN) return [...selection]
	const held = new Set(self.held)
	return selection.filter((id) => held.has(id))
}

/** The clock a throttle reads, injected for the tests. */
export interface Clock {
	now(): number
	later(run: () => void, ms: number): unknown
}

/** A trailing throttle (design D2): the first value goes at once, then at most one per interval,
 * the last value of an interval sent at its end. */
export class Throttle<T> {
	private last = Number.NEGATIVE_INFINITY
	private waiting: { value: T } | null = null
	private scheduled = false

	constructor(
		private readonly interval: number,
		private readonly send: (value: T) => void,
		private readonly clock: Clock,
	) {}

	push(value: T): void {
		const now = this.clock.now()
		if (!this.scheduled && now - this.last >= this.interval) {
			this.last = now
			this.send(value)
			return
		}
		this.waiting = { value }
		if (this.scheduled) return
		this.scheduled = true
		this.clock.later(() => this.flush(), this.last + this.interval - now)
	}

	private flush(): void {
		this.scheduled = false
		const waiting = this.waiting
		this.waiting = null
		if (waiting === null) return
		this.last = this.clock.now()
		this.send(waiting.value)
	}
}
