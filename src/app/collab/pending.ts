import type { Patch, PatchOp } from '../../core-pkg/board'

/**
 * The key of the element an operation changes (change `sync-server`, design D10): a shape, a
 * group, a page, or a part of the document.
 */
export function keyOf(op: PatchOp): string {
	switch (op.op) {
		case 'put':
			return `shape:${op.shape.id}`
		case 'delete':
		case 'order':
			return `shape:${op.id}`
		case 'group':
			return `group:${op.group.id}`
		case 'ungroup':
			return `group:${op.id}`
		case 'pageCreate':
			return `page:${op.page.id}`
		case 'pageDelete':
		case 'pageRename':
		case 'pageMove':
		case 'pageBackground':
		case 'pageTools':
			return `page:${op.id}`
		case 'slides':
			return 'slides'
		case 'documentColors':
			return 'colors'
		case 'settings':
			return 'settings'
		case 'properties':
			return 'properties'
	}
}

/**
 * The own patches of one participant in flight (change `sync-server`, design D10): sent and not
 * sent back by the server yet, in order.
 *
 * A remote operation on an element an own patch in flight changes is dropped: the own patch comes
 * later in the server's order and wins. Once every own patch on the element is back, remote
 * operations on it apply again.
 */
export class Pending {
	/** The keys of each own patch in flight, oldest first. */
	private readonly inFlight: Set<string>[] = []

	/** Records the keys of an own patch sent to the server. */
	sent(patch: Patch): void {
		this.inFlight.push(new Set(patch.ops.map(keyOf)))
	}

	/** The number of own patches in flight (change `board-thumbnails`). */
	size(): number {
		return this.inFlight.length
	}

	/** Forgets every patch in flight: the board was given back. */
	clear(): void {
		this.inFlight.length = 0
	}

	/**
	 * A patch the server numbered: `null` for an own patch back (it leaves the flight and is not
	 * applied again), else the patch without its operations on an element in flight.
	 */
	incoming(from: string, self: string, patch: Patch): Patch | null {
		if (from === self) {
			this.inFlight.shift()
			return null
		}
		const held = (op: PatchOp) => this.inFlight.some((keys) => keys.has(keyOf(op)))
		return { ...patch, ops: patch.ops.filter((op) => !held(op)) }
	}
}
