import { useEffect, useRef } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import { avatarLayer, figure, pictogram, svg } from './board/figure'

/** Side of a tile drawing, in pixels. */
const SIZE = 32
/** The lines and dashes of a tile are lighter than those of a shape, so that the pattern reads. */
const SCALE = 0.6
const NOTE_ICON = 'note'

/**
 * A kind drawn small, as the kit does with its tiles: the figure of the definition (a Base as a
 * circle, a Crew as a rounded square, a Forum as a white card with its rim), drawn by the same
 * function as the shape, plus its pictogram. A tile cannot disagree with its shape.
 */
export function Tile({ def }: { def: ShapeDef }) {
	const ref = useRef<SVGSVGElement>(null)

	useEffect(() => {
		const root = ref.current
		if (!root) return
		const inset = def.family === 'base' ? 1 : 3
		const inner = SIZE - 2 * inset
		const group = svg('g', { transform: `translate(${inset} ${inset})` })
		// An avatar tile is a small Member avatar: a white disc with the default smiley, drawn by the
		// function that draws the shape.
		if (def.avatar) group.append(...avatarLayer(def.avatar, undefined, inner, inner))
		else group.append(...figure(def, inner, inner, false, SCALE))
		const key = def.icon?.key ?? (def.family === 'note' ? NOTE_ICON : undefined)
		if (key) {
			const size = def.family === 'base' ? 14 : 16
			const color = def.icon?.color ?? '#7a6a1a'
			// A Base shows its house astride the bottom of the circle; the others center it.
			const at =
				def.family === 'base'
					? { x: (SIZE - size) / 2, y: SIZE - inset - size / 2 }
					: { x: (SIZE - size) / 2, y: (SIZE - size) / 2 }
			const icon = pictogram(key, at, size, color)
			if (icon) group.append(icon)
		}
		root.replaceChildren(group)
	}, [def])

	return (
		<svg
			ref={ref}
			width={SIZE}
			height={SIZE}
			viewBox={`0 0 ${SIZE} ${SIZE}`}
			aria-hidden="true"
			focusable="false"
			style={{ overflow: 'visible' }}
		/>
	)
}
