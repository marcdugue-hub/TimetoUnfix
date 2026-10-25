import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { figure, svg } from './board/figure'
import type { BaseSession } from './board/gateway'
import { ColorMenu } from './ColorMenu'
import { WHITE as DISC_WHITE } from './colors'
import { FontMenu } from './FontMenu'
import { IconButton, UiIcon } from './IconButton'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: BaseSession
	definitions: readonly ShapeDef[]
	t: (key: Key) => string
	onKind: (kind: string) => void
	onFill: (fill: string | undefined) => void
	onIconFill: (fill: string | undefined) => void
	onFont: (font: string | undefined) => void
	onTextColor: (color: string | undefined) => void
	onResetTextBox: () => void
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
/** The room the grid of disc colours needs on the side of the toolbar where it opens. */
const MIN_GRID_ROOM = 160
// 160 keeps the font list (about 140 pixels high) inside the side it opens on.
/** The padding of the bar and its border, around the row of buttons. */
const PADDING = 4
const BORDER = 1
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
	padding: PADDING,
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
export function BaseToolbar({
	session,
	definitions,
	t,
	onKind,
	onFill,
	onIconFill,
	onFont,
	onTextColor,
	onResetTextBox,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const types = definitions.filter((d) => d.role === 'container')
	const fill = session.fill === '' ? undefined : session.fill
	// Which side of the Base the bar is on, and the room the grid of disc colours has there. The
	// grid needs more room than the row of buttons when it is open.
	const [above, setAbove] = useState(true)
	const [gridMax, setGridMax] = useState(0)
	const [iconOpen, setIconOpen] = useState(false)
	const [fontOpen, setFontOpen] = useState(false)
	const [colorOpen, setColorOpen] = useState(false)
	// Any open menu reserves the room it needs on its side of the bar.
	const open = iconOpen || fontOpen || colorOpen

	// Placed after each render from its measured size: above the Base, below when there is no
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
		const need = rowHeight + (open ? MIN_GRID_ROOM : 0)
		const goAbove = roomAbove >= need || (roomBelow < need && roomAbove >= roomBelow)
		const side = goAbove ? roomAbove : roomBelow
		setAbove(goAbove)
		setGridMax(Math.max(0, side - rowHeight))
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
	// The bar grows when the grid of disc colours opens: it is placed again from its new size.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `open` is the signal, `place` reads it.
	useEffect(() => place.current(), [open])

	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('base.toolbar')}
			data-testid="base-toolbar"
			data-base-ui=""
			style={{ ...BAR, alignItems: above ? 'flex-end' : 'flex-start' }}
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
			<span aria-hidden="true" style={DIVIDER} />
			<ColorMenu
				value={session.iconFill}
				label={t('shape.iconColor')}
				gridLabel={t('shape.iconColors')}
				t={t}
				above={above}
				maxHeight={gridMax}
				onOpenChange={setIconOpen}
				onChoose={(hex) => onIconFill(hex === DISC_WHITE ? undefined : hex)}
			/>
			<span aria-hidden="true" style={DIVIDER} />
			<FontMenu
				value={session.font}
				label={t('text.font')}
				listLabel={t('text.fonts')}
				t={t}
				above={above}
				maxHeight={gridMax}
				onOpenChange={setFontOpen}
				onChoose={onFont}
			/>
			<ColorMenu
				value={session.textColor}
				defaultColor={session.automaticColor}
				testId="text-color"
				label={t('text.textColor')}
				gridLabel={t('text.textColors')}
				t={t}
				above={above}
				maxHeight={gridMax}
				onOpenChange={setColorOpen}
				onChoose={onTextColor}
				automatic={{
					label: t('color.automatic'),
					current: session.textColor === undefined,
					color: session.automaticColor,
					onChoose: () => onTextColor(undefined),
				}}
			/>
			{session.textBox && (
				<>
					<span aria-hidden="true" style={DIVIDER} />
					<IconButton
						label={t('textBox.reset')}
						testId="reset-text-box"
						onMouseDown={keepFocus}
						onClick={onResetTextBox}
					>
						<UiIcon name="ui-text-box-reset" />
					</IconButton>
				</>
			)}
		</div>
	)
}
