import { type CSSProperties, useEffect, useLayoutEffect, useRef } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import type { StarSession } from './board/gateway'
import { ANNOTATION_ICON } from './board/star'
import { IconButton, UiIcon } from './IconButton'
import { LockButton } from './LockButton'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: StarSession
	definitions: readonly ShapeDef[]
	t: (key: Key) => string
	onKind: (kind: string) => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

const MARGIN = 8
/**
 * Gap between the toolbar and the star. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (investment-stars, design D5).
 */
const GAP = 12
/** The padding of the bar and its border, around the row of buttons. */
const PADDING = 4
const BORDER = 1

const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	padding: PADDING,
	background: '#fff',
	border: `${BORDER}px solid #d0d0d0`,
	borderRadius: 6,
	boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
	zIndex: 10,
	userSelect: 'none',
}

const GROUP: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	gap: 2,
	margin: 0,
	padding: 0,
	border: 0,
	minWidth: 0,
}

/**
 * The toolbar of the only selected Investment Horizon star (spec `investment-stars`, design D5):
 * above the star, or below it when there is no room, 12 screen pixels away from its edge, in screen
 * pixels so that its size does not follow the zoom, and kept inside the board. Four icon buttons
 * change the kind in place, each with the star pictogram in the colour of its kind. It decides no
 * rule: a press sends one command to the gateway and the core makes the one history entry. A press
 * keeps the focus on the board, so that the keys of the board still work.
 */
export function StarToolbar({ session, definitions, t, onKind, onLock }: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	// The four kinds of the annotation family, in the order of the table (the horizons).
	const types = definitions.filter((d) => d.family === 'annotation' && !d.numbered)

	// Placed after each render from its measured size: above the star, below when there is no
	// room, and inside the board.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		const row = bar?.querySelector('button')
		if (!bar || !board || !row) return
		const room = board.getBoundingClientRect()
		const { width, height } = bar.getBoundingClientRect()
		const rowHeight = row.getBoundingClientRect().height + 2 * PADDING + 2 * BORDER
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		const goAbove = roomAbove >= rowHeight || (roomBelow < rowHeight && roomAbove >= roomBelow)
		const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
		const top = goAbove ? anchor.y - GAP - height : anchor.y + anchor.h + GAP
		const placed = clearOfZoomCluster(
			{
				x: clamp(anchor.x + anchor.w / 2 - width / 2, MARGIN, room.width - width - MARGIN),
				y: clamp(top, MARGIN, room.height - height - MARGIN),
				w: width,
				h: height,
			},
			room,
		)
		bar.style.left = `${placed.x}px`
		bar.style.top = `${placed.y}px`
	}
	useLayoutEffect(() => place.current())
	useEffect(() => {
		const bar = ref.current
		if (!bar || typeof ResizeObserver === 'undefined') return
		const observer = new ResizeObserver(() => place.current())
		observer.observe(bar)
		return () => observer.disconnect()
	}, [])

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('star.toolbar')}
			data-testid="star-toolbar"
			data-star-ui=""
			style={BAR}
		>
			<fieldset aria-label={t('star.toolbar')} style={GROUP}>
				{types.map((def) => (
					<IconButton
						key={def.key}
						label={t(def.nameKey as Key)}
						testId={`star-type-${def.key}`}
						pressed={def.key === session.kind}
						onMouseDown={(e) => e.preventDefault()}
						onClick={() => onKind(def.key)}
					>
						<span style={{ color: def.style.fill ?? '#000', display: 'inline-flex' }}>
							<UiIcon name={ANNOTATION_ICON} size={20} />
						</span>
					</IconButton>
				))}
			</fieldset>
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
