import type { Peer } from './presence'
import type { ServerMessage, Slide } from './protocol'

/**
 * The facilitation of an online board as the page holds it (change `facilitation`, design D4):
 * pure functions over the `peers` list and the messages the server sends.
 */

/** The facilitator's entry when another participant than `self` leads, else `null`. */
export function leaderOf(_peers: readonly Peer[], _self: string | null): Peer | null {
	throw new Error('not implemented')
}

/** True when `self` leads. */
export function selfLeads(_peers: readonly Peer[], _self: string | null): boolean {
	throw new Error('not implemented')
}

/** The slide a `slide` message or a welcome gives, `null` for none or the end. */
export function slideOf(_message: ServerMessage): Slide | null {
	throw new Error('not implemented')
}

/** What decides a `goto`: whether the page leads, presents, its current page and the last sent. */
export interface GotoState {
	leading: boolean
	presenting: boolean
	page: string
	sent: string | null
}

/** True when the page sends a `goto` of its current page. */
export function shouldGoto(_state: GotoState): boolean {
	throw new Error('not implemented')
}
