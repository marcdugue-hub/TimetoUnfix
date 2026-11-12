import { useEffect, useRef } from 'react'
import type { Key } from '../../i18n'
import { UiIcon } from '../IconButton'
import { LaserPointer } from '../laser/LaserPointer'
import type { PresentationMode } from './mode'

/** The board background (V1): the color of the cover around the frame. */
const COVER = '#f2f2f2'

interface Props {
	mode: PresentationMode
	/** The index of the slide shown, from 0, and the number of slides. */
	index: number
	total: number
	/** The name of the frame of the slide shown. */
	name: string
	t: (key: Key) => string
	/** The highlighter is on: its indicator is shown and the pointer is a crosshair. */
	highlighter: boolean
}

/**
 * What the presentation shows over the board (change `presentation-mode`, design D4 and D7): the
 * cover that hides the outside of the frame, the number of the slide and the progress bar. It
 * exists only while the presentation runs.
 */
export function PresentationView({ mode, index, total, name, t, highlighter }: Props) {
	const position = total > 0 ? (index + 1) / total : 0
	// Each slide is announced when it is reached, the first one included (design D7).
	const announce = t('presentation.announce')
		.replace('{n}', String(index + 1))
		.replace('{total}', String(total))
		.replace('{name}', name)
		.trim()
	const cover = useRef<SVGPathElement>(null)
	const camera = useRef<SVGGElement>(null)
	const strokes = useRef<SVGGElement>(null)
	const root = useRef<HTMLElement>(null)
	const laser = useRef<HTMLCanvasElement>(null)

	// The laser is drawn by the presentation, with no input of its own (design D9).
	useEffect(() => {
		const area = root.current
		const canvas = laser.current
		if (!area || !canvas) return
		const pointer = new LaserPointer({ area, canvas, onLeave: () => {}, inputs: false })
		mode.attachLaser(pointer)
		return () => {
			pointer.stop()
			mode.attachLaser(null)
		}
	}, [mode])

	useEffect(() => {
		mode.attachStrokes(camera.current, strokes.current)
		mode.attachCover(cover.current)
		return () => {
			mode.attachCover(null)
			mode.attachStrokes(null, null)
		}
	}, [mode])

	return (
		<section
			ref={root}
			className="presentation-view"
			data-testid="presentation-view"
			aria-label={t('presentation.region')}
			// The laser dot replaces the system cursor; the highlighter shows a crosshair.
			style={{ cursor: highlighter ? 'crosshair' : 'none' }}
		>
			<svg className="presentation-layer" aria-hidden="true">
				{/* The strokes of the highlighter, above the shapes and under the cover (design D8). */}
				<g ref={camera}>
					<g ref={strokes} data-testid="presentation-strokes" />
				</g>
				<path ref={cover} data-testid="presentation-cover" fill={COVER} fillRule="evenodd" />
			</svg>
			<canvas ref={laser} className="presentation-layer" data-testid="presentation-laser" />
			<div
				className="presentation-progress"
				data-testid="presentation-progress"
				style={{ width: `${position * 100}%` }}
			/>
			<div className="presentation-status">
				{highlighter && (
					<span
						className="presentation-indicator"
						data-testid="presentation-highlighter"
						role="img"
						aria-label={t('presentation.highlighter')}
					>
						<UiIcon name="ui-highlighter" size={16} />
					</span>
				)}
				<span className="presentation-number" data-testid="presentation-number">
					{`${index + 1} / ${total}`}
				</span>
			</div>
			<div className="visually-hidden" data-testid="presentation-announce" aria-live="polite">
				{announce}
			</div>
		</section>
	)
}
