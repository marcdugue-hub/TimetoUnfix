import { type CSSProperties, useEffect, useLayoutEffect, useRef } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { figure, svg } from './board/figure'
import type { BaseSession } from './board/gateway'
import { IconButton } from './IconButton'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: BaseSession
	definitions: readonly ShapeDef[]
	t: (key: Key) => string
	onKind: (kind: string) => void
	onFill: (fill: string | undefined) => void
}

const MARGIN = 8
/**
 * Gap between the toolbar and the Base. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (base-toolbar, design D4).
 */
const GAP = 12
/** Side of a mini outline and of a swatch, in screen pixels. */
const TYPE_SIZE = 22
const TYPE_SCALE = 0.55
const SWATCH_SIZE = 16
/** The white fill: a Base shown as a plain white card over what lies behind it. */
const WHITE = '#ffffff'

/** The five greys of the fill, in the order of the swatches, with the key of their name. */
const GREYS = [
	{ key: 'lightest', color: '#e8e8e8', name: 'base.fill.lightest' },
	{ key: 'light', color: '#d4d4d4', name: 'base.fill.light' },
	{ key: 'medium', color: '#bfbfbf', name: 'base.fill.medium' },
	{ key: 'dark', color: '#a6a6a6', name: 'base.fill.dark' },
	{ key: 'darkest', color: '#8c8c8c', name: 'base.fill.darkest' },
] as const

const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	padding: 4,
	background: '#fff',
	border: '1px solid #d0d0d0',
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

const DIVIDER: CSSProperties = {
	width: 1,
	alignSelf: 'stretch',
	background: '#e0e0e0',
	margin: '0 4px',
}

/** A type of Base drawn small, with the pattern of its outline, by the function of the shape. */
function MiniOutline({ def }: { def: ShapeDef }) {
	const ref = useRef<SVGSVGElement>(null)
	useLayoutEffect(() => {
		const root = ref.current
		if (!root) return
		const group = svg('g', { transform: 'translate(1 1)' })
		group.append(...figure(def, TYPE_SIZE - 2, TYPE_SIZE - 2, false, TYPE_SCALE))
		root.replaceChildren(group)
	}, [def])
	return (
		<svg
			ref={ref}
			width={TYPE_SIZE}
			height={TYPE_SIZE}
			viewBox={`0 0 ${TYPE_SIZE} ${TYPE_SIZE}`}
			aria-hidden="true"
			focusable="false"
			style={{ overflow: 'visible' }}
		/>
	)
}

/** A fill swatch: a square of its color, or an empty square with a border for "No fill". */
function Swatch({ color }: { color?: string }) {
	return (
		<span
			aria-hidden="true"
			style={{
				display: 'block',
				boxSizing: 'border-box',
				width: SWATCH_SIZE,
				height: SWATCH_SIZE,
				borderRadius: 2,
				border: '1px solid #b0b0b0',
				background: color ?? '#fff',
			}}
		/>
	)
}

/**
 * The toolbar of the only selected Base (base-toolbar, design D4): above the Base, or below it when
 * there is no room, 12 screen pixels away from its edge, in screen pixels so that its size does not
 * follow the zoom, and kept inside the board. Four icon buttons change the kind in place and seven
 * swatches give the Base a white or grey fill or take it away. It decides no rule: every button sends one
 * command to the gateway and the core makes the one history entry. A press on a button keeps the
 * focus on the board, so that the keys of the board still work.
 */
export function BaseToolbar({ session, definitions, t, onKind, onFill }: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const types = definitions.filter((d) => d.role === 'container')
	const fill = session.fill === '' ? undefined : session.fill

	// Placed after each render from its measured size: above the Base, below when there is no
	// room, and inside the board.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		if (!bar || !board) return
		const room = board.getBoundingClientRect()
		const { width, height } = bar.getBoundingClientRect()
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		const above = roomAbove >= height || (roomBelow < height && roomAbove >= roomBelow)
		const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
		const top = above ? anchor.y - GAP - height : anchor.y + anchor.h + GAP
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

	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('base.toolbar')}
			data-testid="base-toolbar"
			data-base-ui=""
			style={BAR}
		>
			<fieldset aria-label={t('base.types')} style={GROUP}>
				{types.map((def) => (
					<IconButton
						key={def.key}
						label={t(def.nameKey as Key)}
						testId={`base-kind-${def.key}`}
						pressed={def.key === session.kind}
						onMouseDown={keepFocus}
						onClick={() => onKind(def.key)}
					>
						<MiniOutline def={def} />
					</IconButton>
				))}
			</fieldset>
			<span aria-hidden="true" style={DIVIDER} />
			<fieldset aria-label={t('base.fills')} style={GROUP}>
				<IconButton
					label={t('base.fill.none')}
					testId="base-fill-none"
					// A color the toolbar does not offer keeps no button pressed, not "No fill".
					pressed={fill === undefined}
					onMouseDown={keepFocus}
					onClick={() => onFill(undefined)}
				>
					<Swatch />
				</IconButton>
				<IconButton
					label={t('base.fill.white')}
					testId="base-fill-ffffff"
					pressed={fill === WHITE}
					onMouseDown={keepFocus}
					onClick={() => onFill(WHITE)}
				>
					<Swatch color={WHITE} />
				</IconButton>
				{GREYS.map((grey) => (
					<IconButton
						key={grey.key}
						label={t(grey.name)}
						testId={`base-fill-${grey.color.slice(1)}`}
						pressed={fill === grey.color}
						onMouseDown={keepFocus}
						onClick={() => onFill(grey.color)}
					>
						<Swatch color={grey.color} />
					</IconButton>
				))}
			</fieldset>
		</div>
	)
}
