import type { Document, Patch } from '../../core-pkg/board'
import type { Peer } from './presence'

/**
 * The wire format of an online board (change `sync-server`, design D2): JSON text frames, one
 * message each. A participant sends the patch of each recorded step; the server numbers it and
 * sends it to every participant of the board, the sender included.
 */

/** What a participant sends. */
export interface PatchMessage {
	t: 'patch'
	patch: Patch
}

/** The pointer of a participant over a page of the board, `page: null` when it left the board
 * (change `presence`, design D1). */
export type CursorMessage =
	| { t: 'cursor'; page: string; x: number; y: number }
	| { t: 'cursor'; page: null }

/** The whole selection of a participant after a change of it, `n` counting up from 1 (change
 * `presence`, design D1). */
export interface SelectMessage {
	t: 'select'
	n: number
	page: string
	ids: string[]
}

/** The facilitation messages of an owner (change `facilitation`, design D1): turning leading on or
 * off, the facilitator's current page, the presenter's current slide (`null` at the end). */
export type FacilitationMessage =
	| { t: 'lead'; on: boolean }
	| { t: 'goto'; page: string }
	| { t: 'present'; frame: string | null }

/** The slide every participant but the presenter follows (change `facilitation`, design D1). */
export interface Slide {
	frame: string
	n: number
	total: number
}

/** The role of a participant on the document it joined (design D6). */
export type Role = 'owner' | 'guest' | 'reader'

/** What the server sends. */
export type ServerMessage =
	| {
			t: 'welcome'
			participant: string
			seed: string
			role: Role
			seq: number
			document: Document
			/** The upload key of an owner or a guest (change `online-images`, design D2). */
			upload?: string
			/** The account of a signed-in owner (change `owner-auth`, design D6). */
			account?: { name: string }
			/** The title of the board, which the document JSON leaves out (change `documents-page`,
			 * design D13). */
			title?: string
			/** The colour index of the participant, 0 to 7 (change `presence`, design D3). */
			color?: number
			/** The interval of the pointer positions, in ms (change `presence`, design D2). */
			cursorMs?: number
			/** The slide another participant presents (change `facilitation`, design D1). */
			slide?: Slide
	  }
	| { t: 'peers'; peers: Peer[] }
	| { t: 'cursor'; from: string; page: string | null; x?: number; y?: number }
	| { t: 'patch'; from: string; seq: number; patch: Patch }
	| { t: 'error'; code: string }
	| { t: 'goto'; from: string; page: string }
	| { t: 'slide'; from?: string; frame: string; n: number; total: number }
	| { t: 'slide'; from?: string; frame: null }
