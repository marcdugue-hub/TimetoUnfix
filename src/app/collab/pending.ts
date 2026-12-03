import type { Patch, Shape } from '../../core-pkg/board'
import type { NumberedOp, Op } from './protocol'

/**
 * The operations of one participant in flight (collab-spike, design D6): what its own gestures
 * changed and the server has not sent back yet, and the last known record of each shape.
 *
 * A remote operation on a shape with an own change waiting to be sent, or sent and not back yet,
 * is dropped: the own one comes later in the server's order and wins. Once every own operation on
 * the shape is back, remote operations apply again; after the last echo every page holds the
 * server's state.
 */
export class Pending {
	/** The last known record of each shape, as JSON text. */
	private readonly known = new Map<string, string>()
	/** The own operations not sent yet, one per shape, the last state. */
	private readonly buffered = new Map<string, Op>()
	/** The own operations sent and not back yet, counted per shape. */
	private readonly inFlight = new Map<string, number>()

	/** Records the keys of an own patch sent to the server (change `sync-server`, design D10). */
	sent(_patch: Patch): void {
		throw new Error('not implemented')
	}

	/** Forgets every patch in flight: the board was given back. */
	clear(): void {
		throw new Error('not implemented')
	}

	/** Records the shapes of the board as the welcome gave them. */
	seed(shapes: readonly Shape[]): void {
		this.known.clear()
		for (const shape of shapes) this.known.set(shape.id, JSON.stringify(shape))
	}

	/** Takes the shapes a local delta changed and removed, keeping the ones that differ. */
	local(changed: readonly Shape[], removed: readonly string[]): void {
		for (const shape of changed) {
			const text = JSON.stringify(shape)
			if (this.known.get(shape.id) === text) continue
			this.known.set(shape.id, text)
			this.buffered.set(shape.id, { op: 'put', shape })
		}
		for (const id of removed) {
			if (!this.known.delete(id)) continue
			this.buffered.set(id, { op: 'delete', id })
		}
	}

	/** The operations to send now, one per shape, each counted in flight. */
	flush(): Op[] {
		const ops = [...this.buffered.values()]
		this.buffered.clear()
		for (const op of ops) {
			const id = idOf(op)
			this.inFlight.set(id, (this.inFlight.get(id) ?? 0) + 1)
		}
		return ops
	}

	/** The remote operations of a message to apply; an own operation back leaves the flight. */
	incoming(from: string, ops: readonly NumberedOp[], self: string): Op[] {
		const apply: Op[] = []
		for (const numbered of ops) {
			const { seq: _, ...op } = numbered
			const id = idOf(op)
			if (from === self) {
				const left = (this.inFlight.get(id) ?? 1) - 1
				if (left > 0) this.inFlight.set(id, left)
				else this.inFlight.delete(id)
				continue
			}
			if (this.inFlight.has(id) || this.buffered.has(id)) continue
			if (op.op === 'put') this.known.set(id, JSON.stringify(op.shape))
			else this.known.delete(id)
			apply.push(op)
		}
		return apply
	}
}

function idOf(op: Op): string {
	return op.op === 'put' ? op.shape.id : op.id
}
