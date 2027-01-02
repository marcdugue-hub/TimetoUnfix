import type { Peer } from './presence'
import type { ServerMessage, Slide } from './protocol'

/**
 * The facilitation of an online board as the page holds it (change `facilitation`, design D4):
 * pure functions over the `peers` list and the messages the server sends.
 */

/** The facilitator's entry when another participant than `self` leads, else `null`. */
export function leaderOf(peers: readonly Peer[], self: string | null): Peer | null {
	return peers.find((p) => p.lead === true && p.participant !== self) ?? null
}

/** True when `self` leads. */
export function selfLeads(peers: readonly Peer[], self: string | null): boolean {
	return self !== null && peers.some((p) => p.lead === true && p.participant === self)
}

/** The slide a `slide` message or a welcome gives, `null` for none or the end. */
export function slideOf(message: ServerMessage): Slide | null {
	if (message.t === 'welcome') return message.slide ?? null
	if (message.t !== 'slide' || message.frame === null) return null
	return { frame: message.frame, n: message.n, total: message.total }
}

/** What decides a `goto`: whether the page leads, presents, its current page and the last sent. */
export interface GotoState {
	leading: boolean
	presenting: boolean
	page: string
	sent: string | null
}

/** True when the page sends a `goto` of its current page. */
export function shouldGoto(state: GotoState): boolean {
	return state.leading && !state.presenting && state.page !== state.sent
}
