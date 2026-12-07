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
}

/** The keys of the fallback names, by role. */
export type RoleNameKey = 'presence.owner' | 'presence.guest' | 'presence.reader'

/** The initials of a name: the first letters of its first two words, else the first two letters
 * of a one-word name, in capitals; the initial of the role when the name is blank. */
export function initials(_name: string, _role: Role): string {
	throw new Error('not implemented')
}

/** The name shown for a participant: its own, else the name of its role. */
export function displayName(_peer: Peer, _t: (key: RoleNameKey) => string): string {
	throw new Error('not implemented')
}

/** The participant itself first, then the others in the order they joined. */
export function ordered(_peers: readonly Peer[], _self: string | null): Peer[] {
	throw new Error('not implemented')
}

/** The avatars shown: all of them up to `max`, else `max - 1` and the count of the others. */
export function visible(
	_peers: readonly Peer[],
	_max = 8,
): { shown: Peer[]; more: number } {
	throw new Error('not implemented')
}

/** The elements of `page` the others hold, each with its holder. */
export function heldByOthers(
	_peers: readonly Peer[],
	_self: string | null,
	_page: string,
): Map<string, Peer> {
	throw new Error('not implemented')
}

/** The selection the page keeps once the server answered its last `select` (design D6). */
export function keptSelection(
	_selection: readonly string[],
	_self: Peer | undefined,
	_lastSentN: number,
): string[] {
	throw new Error('not implemented')
}

/** The clock a throttle reads, injected for the tests. */
export interface Clock {
	now(): number
	later(run: () => void, ms: number): unknown
}

/** A trailing throttle (design D2): the first value goes at once, then at most one per interval,
 * the last value of an interval sent at its end. */
export class Throttle<T> {
	constructor(
		readonly _interval: number,
		readonly _send: (value: T) => void,
		readonly _clock: Clock,
	) {}

	push(_value: T): void {
		throw new Error('not implemented')
	}
}
