import type { IconSpec } from '../../core-pkg/board'

/** The position of the pictogram of a kind in a box of `w` by `h`, from its anchor and its size. */
export function iconPlacement(
	spec: Pick<IconSpec, 'size' | 'gap' | 'anchor'>,
	w: number,
	h: number,
): { x: number; y: number } {
	const { size, gap } = spec
	switch (spec.anchor) {
		case 'rightCenter':
			return { x: w - size - gap, y: (h - size) / 2 }
		case 'bottomCenter':
			return { x: (w - size) / 2, y: h - size - gap }
		case 'bottomCenterOnEdge':
			return { x: (w - size) / 2, y: h - size / 2 }
	}
}
