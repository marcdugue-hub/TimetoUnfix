import type { Shape } from '../../core-pkg/board'
import type { NumberedOp, Op } from './protocol'

/**
 * The operations of one participant in flight (collab-spike, design D6): what its own gestures
 * changed and the server has not sent back yet, and the last known record of each shape.
 */
export class Pending {
	/** Records the shapes of the board as the welcome gave them. */
	seed(_shapes: readonly Shape[]): void {
		throw new Error('not implemented')
	}

	/** Takes the shapes a local delta changed and removed, keeping the ones that differ. */
	local(_changed: readonly Shape[], _removed: readonly string[]): void {
		throw new Error('not implemented')
	}

	/** The operations to send now, one per shape, each counted in flight. */
	flush(): Op[] {
		throw new Error('not implemented')
	}

	/** The remote operations of a message to apply; an own operation back leaves the flight. */
	incoming(_from: string, _ops: readonly NumberedOp[], _self: string): Op[] {
		throw new Error('not implemented')
	}
}
