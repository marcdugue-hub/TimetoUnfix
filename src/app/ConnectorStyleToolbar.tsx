import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Route } from '../core-pkg/board'
import type { Key } from '../i18n'
import { type HeadKind, headAt } from './board/arrowheads'
import type { ConnectorStyleSession } from './board/gateway'
import type { StrokeStyle } from './board/strokes'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { IconButton, UiIcon } from './IconButton'
import { LockButton } from './LockButton'
import { BAR, DASHES, DIVIDER, ENTRIES, LineSample, ListPalette } from './ShapeStyleToolbar'
import { placeStyleBar } from './styleBarPlacement'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: ConnectorStyleSession
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	/** A line colour, with the slot of the document colours it was chosen from. */
	onStroke: (stroke: string, slot?: number) => void
	onDash: (dash: StrokeStyle) => void
	onHead: (end: 'start' | 'end', head: HeadKind) => void
	onRoute: (route: Route) => void
	/** Reset path: the selected connectors drop their manual path (change `edit-bezier-connectors`). */
	onResetPath: () => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/** The five arrowheads of a palette, in order (spec `connectors`). */
const HEADS: readonly HeadKind[] = ['none', 'arrow', 'triangle', 'circle', 'diamond']

/** The three paths of a palette, in order: right angle, straight, curve (spec `connectors`). */
const ROUTES: readonly Route[] = ['elbow', 'straight', 'curve']

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'stroke' | 'dash' | 'startHead' | 'endHead' | 'route' | null

/**
 * A short line with the head `kind` at its left end (the start) or its right end (the end), the
 * picture of an arrowhead, drawn with the one constant of the heads.
 */
export function HeadSample({ kind, end }: { kind: HeadKind; end: 'start' | 'end' }) {
	const width = 1.5
	const [left, right] = [3, 17]
	const tip = { x: end === 'start' ? left : right, y: 10 }
	const from = { x: end === 'start' ? right : left, y: 10 }
	const head = headAt(kind, tip, from, width)
	return (
		<svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
			<line x1={left} y1={10} x2={right} y2={10} stroke="currentColor" strokeWidth={width} />
			{head?.shape === 'arrow' && (
				<polyline
					points={head.points.map((p) => `${p.x},${p.y}`).join(' ')}
					fill="none"
					stroke="currentColor"
					strokeWidth={width}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			)}
			{head?.shape === 'circle' && head.points[0] && (
				<circle
					cx={head.points[0].x}
					cy={head.points[0].y}
					r={head.radius}
					fill="currentColor"
					stroke="currentColor"
					strokeWidth={width}
				/>
			)}
			{(head?.shape === 'triangle' || head?.shape === 'diamond') && (
				<polygon
					points={head.points.map((p) => `${p.x},${p.y}`).join(' ')}
					fill="currentColor"
					stroke="currentColor"
					strokeWidth={width}
					strokeLinejoin="round"
				/>
			)}
		</svg>
	)
}

/** The picture of a path: an L for the right angle, a diagonal for straight, an S for the curve. */
export function RouteSample({ route }: { route: Route }) {
	const d =
		route === 'elbow'
			? 'M 3 5 L 10 5 L 10 15 L 17 15'
			: route === 'straight'
				? 'M 3 5 L 17 15'
				: 'M 3 5 C 12 5 8 15 17 15'
	return (
		<svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
			<path d={d} fill="none" stroke="currentColor" strokeWidth={1.5} />
		</svg>
	)
}

/**
 * The connector style bar of the selected connectors (spec `connectors`, connector-style design
 * D7): the same kind of floating toolbar as the shape style bar, above the box of the routes, below
 * it when there is no room or when the composition palette is shown above it, in screen pixels and
 * inside the board. It holds the line color and the dash style, the start and the end arrowheads,
 * and the path. No thickness control: the width of a connector stays 2. It decides no rule: a
 * choice sends one command to the gateway and the core makes the one history entry.
 */
export function ConnectorStyleToolbar({
	session,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onStroke,
	onDash,
	onHead,
	onRoute,
	onResetPath,
	onLock,
}: Props) {
	const { anchor, values } = session
	const ref = useRef<HTMLDivElement>(null)
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	// Placed after each render from its measured size, and from the box of the composition palette
	// when it is shown above the same connectors.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		if (!bar || !board) return
		const room = board.getBoundingClientRect()
		const { width, height } = bar.getBoundingClientRect()
		const palette = session.composition
			? board.querySelector('[data-testid="composition-palette"]')?.getBoundingClientRect()
			: undefined
		const composition = palette
			? { x: palette.x - room.x, y: palette.y - room.y, w: palette.width, h: palette.height }
			: undefined
		const at = placeStyleBar(anchor, { w: width, h: height }, room, composition)
		const placed = clearOfZoomCluster({ ...at, w: width, h: height }, room)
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

	const dash = values.dash === 'mixed' ? 'solid' : values.dash
	const startHead = values.startHead === 'mixed' ? 'none' : values.startHead
	const endHead = values.endHead === 'mixed' ? 'arrow' : values.endHead
	const route = values.route === 'mixed' ? 'elbow' : values.route

	// The five entries of a head palette, each drawn with its head at the end it is for.
	const headEntries = (end: 'start' | 'end') => (
		<div style={ENTRIES}>
			{HEADS.map((kind) => (
				<IconButton
					key={kind}
					label={t(`connectorStyle.head.${kind}`)}
					testId={`head-${kind}`}
					pressed={(end === 'start' ? values.startHead : values.endHead) === kind}
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => {
						close()
						onHead(end, kind)
					}}
				>
					<HeadSample kind={kind} end={end} />
				</IconButton>
			))}
		</div>
	)

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('connectorStyle.toolbar')}
			data-testid="connector-style-toolbar"
			style={BAR}
		>
			<ColorPalette
				documentColors={documentColors}
				value={values.strokeShown}
				marked={values.stroke === 'mixed' ? null : values.stroke}
				testId="connector-stroke"
				label={t('connectorStyle.stroke')}
				paletteLabel={t('connectorStyle.strokes')}
				t={t}
				open={palette === 'stroke'}
				onToggle={toggle('stroke')}
				onClose={close}
				onChoose={(hex) => onStroke(hex)}
				markedSlot={values.lineSlot}
				onChooseSlot={(slot, hex) => onStroke(hex, slot)}
			/>
			<ListPalette
				label={t('shapeStyle.dash')}
				paletteLabel={t('shapeStyle.dashes')}
				testId="connector-dash"
				paletteTestId="dash-palette"
				open={palette === 'dash'}
				onToggle={toggle('dash')}
				onClose={close}
				icon={<LineSample width={2} dash={dash} />}
			>
				<div style={ENTRIES}>
					{DASHES.map((style) => (
						<IconButton
							key={style}
							label={t(`shapeStyle.${style}`)}
							testId={`dash-${style}`}
							pressed={values.dash === style}
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => {
								close()
								onDash(style)
							}}
						>
							<LineSample width={2} dash={style} />
						</IconButton>
					))}
				</div>
			</ListPalette>
			<span aria-hidden="true" style={DIVIDER} />
			<ListPalette
				label={t('connectorStyle.startHead')}
				paletteLabel={t('connectorStyle.startHeads')}
				testId="connector-start-head"
				paletteTestId="head-palette"
				open={palette === 'startHead'}
				onToggle={toggle('startHead')}
				onClose={close}
				icon={<HeadSample kind={startHead} end="start" />}
			>
				{headEntries('start')}
			</ListPalette>
			<ListPalette
				label={t('connectorStyle.endHead')}
				paletteLabel={t('connectorStyle.endHeads')}
				testId="connector-end-head"
				paletteTestId="head-palette"
				open={palette === 'endHead'}
				onToggle={toggle('endHead')}
				onClose={close}
				icon={<HeadSample kind={endHead} end="end" />}
			>
				{headEntries('end')}
			</ListPalette>
			<span aria-hidden="true" style={DIVIDER} />
			<ListPalette
				label={t('connectorStyle.route')}
				paletteLabel={t('connectorStyle.routes')}
				testId="connector-route"
				paletteTestId="route-palette"
				open={palette === 'route'}
				onToggle={toggle('route')}
				onClose={close}
				icon={<RouteSample route={route} />}
			>
				<div style={ENTRIES}>
					{ROUTES.map((kind) => (
						<IconButton
							key={kind}
							label={t(`connectorStyle.route.${kind}`)}
							testId={`route-${kind}`}
							pressed={values.route === kind}
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => {
								close()
								onRoute(kind)
							}}
						>
							<RouteSample route={kind} />
						</IconButton>
					))}
				</div>
			</ListPalette>
			{values.hasPath && (
				<IconButton
					label={t('connectorStyle.resetPath')}
					testId="connector-reset-path"
					onMouseDown={(e) => e.preventDefault()}
					onClick={onResetPath}
				>
					<UiIcon name="ui-reset-path" />
				</IconButton>
			)}
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
