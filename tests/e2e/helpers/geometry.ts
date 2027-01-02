import type { Shape } from '../../../apps/editor/src/core-pkg/board'

interface P {
	x: number
	y: number
}

const SAMPLES = 720

/** Points along the outline of a shape: an ellipse for a Base, a rectangle for anything else. */
function outlinePoints(s: Shape): P[] {
	const pts: P[] = []
	// Every kind of the Base family is an ellipse (spec `shape-definitions`), whatever its type.
	if (s.kind.startsWith('base')) {
		for (let i = 0; i < SAMPLES; i++) {
			const a = (i / SAMPLES) * 2 * Math.PI
			pts.push({
				x: s.x + s.w / 2 + (s.w / 2) * Math.cos(a),
				y: s.y + s.h / 2 + (s.h / 2) * Math.sin(a),
			})
		}
		return pts
	}
	const per = SAMPLES / 4
	for (let i = 0; i < per; i++) {
		const t = i / per
		pts.push({ x: s.x + t * s.w, y: s.y })
		pts.push({ x: s.x + s.w, y: s.y + t * s.h })
		pts.push({ x: s.x + s.w - t * s.w, y: s.y + s.h })
		pts.push({ x: s.x, y: s.y + s.h - t * s.h })
	}
	return pts
}

/**
 * The smallest distance between the outlines of two shapes, found by sampling them. It is
 * within a fraction of a unit of the true distance, which is enough to tell a gap of 16 from
 * a gap of 15, and it says nothing when one shape lies entirely inside the other.
 */
export function outlineDistance(a: Shape, b: Shape): number {
	const pb = outlinePoints(b)
	let best = Number.POSITIVE_INFINITY
	for (const p of outlinePoints(a)) {
		for (const q of pb) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y))
	}
	return best
}
