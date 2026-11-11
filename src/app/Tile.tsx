import { useEffect, useRef } from 'react'
import type { ShapeDef, Stage } from '../core-pkg/board'
import {
	avatarLayer,
	DISC_FILL,
	discDiameter,
	discNode,
	figure,
	frameTile,
	pictogram,
	svg,
} from './board/figure'
import { ANNOTATION_ICON } from './board/star'

/** Side of a tile drawing, in pixels. */
const SIZE = 32
/** The lines and dashes of a tile are lighter than those of a shape, so that the pattern reads. */
const SCALE = 0.6
const NOTE_ICON = 'note'
/** The color of the text of a free text, when the definition gives none. */
const TEXT_COLOR = '#1f1f1f'

/** Three plain lines, the writing a kind with no surface creates (free-text, design D6). */
function writingLines(color: string): SVGElement[] {
	return [8, 14, 20].map((y, i) => {
		const line = svg('line', {
			x1: 6,
			x2: i === 2 ? 18 : 26,
			y1: y,
			y2: y,
			stroke: color,
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'vector-effect': 'non-scaling-stroke',
		})
		line.setAttribute('data-part', 'tile-line')
		return line
	})
}

/**
 * A kind drawn small, as the kit does with its tiles: the figure of the definition (a Base as a
 * circle, a Crew as a rounded square, a Forum as a white card with its rim), drawn by the same
 * function as the shape, plus its pictogram. A tile cannot disagree with its shape. A kind whose
 * figure draws nothing (the free text) shows its writing instead, in the color of its text. The
 * tile of a numbered kind (the lifecycle badge) shows the badge of the first stage, drawn by the
 * same function as the badge of the board (lifecycle-badges, design D6).
 */
export function Tile({ def, stages = [] }: { def: ShapeDef; stages?: readonly Stage[] }) {
	const ref = useRef<SVGSVGElement>(null)

	useEffect(() => {
		const root = ref.current
		if (!root) return
		const inset = def.family === 'base' ? 1 : 3
		const inner = SIZE - 2 * inset
		const group = svg('g', { transform: `translate(${inset} ${inset})` })
		// An avatar tile is a small avatar of its kind: the disc, the ring of a Lead and the face it
		// creates, drawn by the function that draws the shape (palette-reorg, design D7). The role
		// and the face come from the definition, so the tile cannot disagree with its avatar.
		// An annotation tile is its pictogram alone, tinted with the colour of its kind: no figure,
		// no disc, no text (investment-stars, design D7).
		// A Frame tile is a small frame: a dashed 16:9 rectangle and the bar of its name (frames).
		if (def.frame) {
			group.append(...frameTile(inner))
			root.replaceChildren(group)
			return
		}
		if (def.numbered) {
			group.append(
				...figure(def, inner, inner, false, 1, undefined, { number: 1, stages, vector: true }),
			)
			root.replaceChildren(group)
			return
		}
		// A team tile is the figure of the Steady Team, the same as the board draws, at two to one in
		// the width of the tile: no pictogram, no disc, no text (teaming-options, design D6).
		if (def.primitive.type === 'team') {
			const side = SIZE - 2
			const wrap = svg('g', { transform: `translate(1 ${(SIZE - side / 2) / 2})` })
			wrap.append(...figure(def, side, side / 2, false))
			root.replaceChildren(wrap)
			return
		}
		// A free shape tile is its outline pictogram alone, in the colour of the interface text: no
		// figure, no fill, no disc, no text (shapes-core, design D8).
		if (def.tileIcon) {
			const icon = pictogram(def.tileIcon, { x: 0, y: 0 }, inner, 'currentColor')
			if (icon) {
				icon.setAttribute('data-tile-icon', def.tileIcon)
				group.append(icon)
			}
			root.replaceChildren(group)
			return
		}
		if (def.family === 'annotation') {
			const star = pictogram(
				ANNOTATION_ICON,
				{ x: 0, y: 0 },
				SIZE - 2 * inset,
				def.style.fill ?? '#000',
			)
			if (star) group.append(star)
			root.replaceChildren(group)
			return
		}
		const drawn = def.avatar
			? avatarLayer(
					def.avatar,
					{ face: def.avatar.defaultFace, lead: def.avatar.defaultLead },
					inner,
					inner,
				)
			: figure(def, inner, inner, false, SCALE)
		group.append(...drawn)
		// A tile whose figure draws nothing shows the writing it creates, and no pictogram.
		const writing = !def.avatar && drawn.length === 0
		if (writing) group.append(...writingLines(def.text?.color ?? TEXT_COLOR))
		const key = writing
			? undefined
			: (def.icon?.key ?? (def.family === 'note' ? NOTE_ICON : undefined))
		if (key) {
			const size = def.family === 'base' ? 14 : 16
			const color = def.icon?.color ?? '#7a6a1a'
			// A Base shows its house astride the bottom of the circle; the others center it.
			const at =
				def.family === 'base'
					? { x: (SIZE - size) / 2, y: SIZE - inset - size / 2 }
					: { x: (SIZE - size) / 2, y: (SIZE - size) / 2 }
			// The disc of a tile is the default white and keeps the proportion of the shape, at the
			// size of the pictogram of the tile (icon-discs, design D6). The note pictogram that the
			// Post-it tile adds as a decoration of its family is not the pictogram of a kind: no disc.
			if (def.icon)
				group.append(discNode(at, size, DISC_FILL, discDiameter(def.icon, size / def.icon.size)))
			const icon = pictogram(key, at, size, color)
			if (icon) group.append(icon)
		}
		root.replaceChildren(group)
	}, [def, stages])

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
