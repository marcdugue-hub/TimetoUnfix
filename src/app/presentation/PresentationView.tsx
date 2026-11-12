import { useEffect, useRef } from 'react'
import type { PresentationMode } from './mode'

/** The board background (V1): the color of the cover around the frame. */
const COVER = '#f2f2f2'

interface Props {
	mode: PresentationMode
}

/**
 * What the presentation shows over the board (change `presentation-mode`, design D4 and D7): the
 * cover that hides the outside of the frame. It exists only while the presentation runs.
 */
export function PresentationView({ mode }: Props) {
	const cover = useRef<SVGPathElement>(null)

	useEffect(() => {
		mode.attachCover(cover.current)
		return () => mode.attachCover(null)
	}, [mode])

	return (
		<div className="presentation-view">
			<svg className="presentation-layer" aria-hidden="true">
				<path ref={cover} data-testid="presentation-cover" fill={COVER} fillRule="evenodd" />
			</svg>
		</div>
	)
}
