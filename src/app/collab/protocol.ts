import type { Shape } from '../../core-pkg/board'

/**
 * The wire format of an online board, spike version (collab-spike, design D4): JSON text frames.
 * Create and modify are both `put` of the whole record; the server keeps the last one per shape.
 */
export type Op = { op: 'put'; shape: Shape } | { op: 'delete'; id: string }

/** An operation as the server sends it back: with its sequence number on the board. */
export type NumberedOp = Op & { seq: number }

/** What a participant sends. */
export interface OpsMessage {
	t: 'ops'
	ops: Op[]
}

/** What the server sends. */
export type ServerMessage =
	| { t: 'welcome'; participant: string; seed: string; seq: number; shapes: Shape[] }
	| { t: 'ops'; from: string; ops: NumberedOp[] }
	| { t: 'error'; code: 'too-large' | 'board-full' | 'too-many-boards' | 'bad-message' }
