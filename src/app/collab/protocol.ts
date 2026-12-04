import type { Document, Patch } from '../../core-pkg/board'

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
	  }
	| { t: 'patch'; from: string; seq: number; patch: Patch }
	| { t: 'error'; code: string }
