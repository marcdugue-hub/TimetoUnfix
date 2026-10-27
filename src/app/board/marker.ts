import type { ShapeDef } from '../../core-pkg/board'
import type { TextSpec } from '../text/fit'

/**
 * The mode of a Base, read from its box (spec `base-marker`, design D7): a Base under the threshold
 * of its definition is drawn and behaves as a marker — a ring with a house inside and its name
 * below — and nothing about the mode is stored. The core computes the same rule from the same
 * `marker` part of the definition (`membership::is_marker`), and the two boundaries are pinned by a
 * test on each side.
 */
export function isMarker(def: ShapeDef | undefined, w: number, h: number): boolean {
	const marker = def?.marker
	return marker !== undefined && (w < marker.threshold || h < marker.threshold)
}

/**
 * The text part of the name of a marker: one plain line, centred under the ring, in the field of an
 * avatar name (spec `base-marker`, design D5). `undefined` for a kind whose definition states no
 * marker part.
 */
export function markerTextSpec(def: ShapeDef | undefined): TextSpec | undefined {
	return def?.marker?.text
}
