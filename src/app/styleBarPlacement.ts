/**
 * Where the shape style bar goes (spec `shapes`, "Selecting free shapes shows the shape style bar";
 * shape-style, design D8). Pure, so that a unit test reads it.
 */

export interface Box {
	x: number
	y: number
	w: number
	h: number
}

export function placeStyleBar(
	_anchor: Box,
	_bar: { w: number; h: number },
	_room: { width: number; height: number },
	_composition?: Box,
): { x: number; y: number } {
	throw new Error('not implemented')
}
