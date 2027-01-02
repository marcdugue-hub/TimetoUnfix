import {
	type CSSProperties,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../i18n'
import type { ShapeStyleSession } from './board/gateway'
import { dashArray, type StrokeStyle } from './board/strokes'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { IconButton, UiIcon } from './IconButton'
import { LockButton } from './LockButton'
import { SubPalette } from './SubPalette'
import { placeStyleBar } from './styleBarPlacement'
import { useTooltip } from './Tooltip'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: ShapeStyleSession
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	/** A stroke or a fill, with the slot of the document colours it was chosen from. */
	onStroke: (stroke: string, slot?: number) => void
	onFill: (fill: string, slot?: number) => void
	onNoFill: (on: boolean) => void
	onWidth: (width: number) => void
	onDash: (dash: StrokeStyle) => void
	/** A value of the slider: a preview while it moves, the commit at its native `change`. */
	onRadius: (radius: number, preview: boolean) => void
	onResetTextBox: () => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'stroke' | 'fill' | 'thickness' | 'dash' | null

/** The three thicknesses of the bar, in document units, thin to thick (spec `shapes`). */
export const THICKNESSES: readonly { name: 'thin' | 'medium' | 'thick'; width: number }[] = [
	{ name: 'thin', width: 1.5 },
	{ name: 'medium', width: 3 },
	{ name: 'thick', width: 5 },
]

/** The three stroke styles of the bar, in order: the keys of the one constant of `strokes.ts`. */
export const DASHES: readonly StrokeStyle[] = ['solid', 'dashed', 'dotted']

export const ENTRIES: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 }

/** The padding of the bar and its border, around the row of controls. */
const PADDING = 4
const BORDER = 1
/** The range of the corner radius slider, in document units (spec `shapes`). */
export const RADIUS_MIN = 0
export const RADIUS_MAX = 32

export const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
	alignItems: 'center',
	padding: PADDING,
	background: '#fff',
	border: `${BORDER}px solid #d0d0d0`,
	borderRadius: 6,
	boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
	zIndex: 10,
	userSelect: 'none',
}

export const DIVIDER: CSSProperties = {
	width: 1,
	alignSelf: 'stretch',
	background: '#e0e0e0',
	margin: '0 4px',
}

const RADIUS_VALUE: CSSProperties = {
	minWidth: 18,
	textAlign: 'right',
	fontSize: 12,
	fontVariantNumeric: 'tabular-nums',
	color: '#333',
	marginRight: 2,
}

/** A short line drawn in a stroke width and style, the picture of a thickness or a line style. */
export function LineSample({ width, dash }: { width: number; dash?: StrokeStyle }) {
	// The pattern of the one constant, at a width that keeps a dash and a gap inside the sample.
	const { dasharray, linecap } = dashArray(dash, Math.min(width, 1.5))
	return (
		<svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
			<line
				x1={2}
				y1={10}
				x2={18}
				y2={10}
				stroke="currentColor"
				strokeWidth={width}
				strokeDasharray={dasharray}
				strokeLinecap={linecap}
			/>
		</svg>
	)
}

/** The picture of the no fill switch: a square outline crossed by a diagonal. */
function NoFillIcon() {
	return (
		<svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
			<rect x={3} y={3} width={14} height={14} rx={2} fill="none" stroke="currentColor" />
			<line x1={4} y1={16} x2={16} y2={4} stroke="#bf3a39" strokeWidth={1.5} />
		</svg>
	)
}

/** A button of the bar that opens one of its list palettes (shared with the connector style bar). */
export function ListPalette({
	label,
	paletteLabel,
	testId,
	paletteTestId,
	open,
	onToggle,
	onClose,
	icon,
	children,
}: {
	label: string
	paletteLabel: string
	testId: string
	paletteTestId: string
	open: boolean
	onToggle: () => void
	onClose: () => void
	icon: ReactNode
	children?: ReactNode
}) {
	const trigger = useRef<HTMLButtonElement>(null)
	return (
		<>
			<IconButton
				ref={trigger}
				label={label}
				testId={testId}
				aria-haspopup="true"
				aria-expanded={open}
				onMouseDown={(e) => e.preventDefault()}
				onClick={onToggle}
			>
				{icon}
			</IconButton>
			<SubPalette
				open={open}
				label={paletteLabel}
				testId={paletteTestId}
				trigger={trigger}
				onClose={onClose}
			>
				{children}
			</SubPalette>
		</>
	)
}

/**
 * The corner radius slider: a native range with its value shown beside it. Each `input` event (the
 * thumb moving) is a preview that draws the corners at once; the native `change` event (the release
 * of a drag, or a key press) commits the value, so that a drag is one undo step (design D3).
 */
function RadiusSlider({
	value,
	label,
	onRadius,
}: {
	value: number
	label: string
	onRadius: (radius: number, preview: boolean) => void
}) {
	const { handlers, tooltip } = useTooltip(label)
	const [shown, setShown] = useState(value)
	const ref = useRef<HTMLInputElement>(null)
	const commit = useRef(onRadius)
	commit.current = onRadius
	useEffect(() => setShown(value), [value])
	useEffect(() => {
		const input = ref.current
		if (!input) return
		// React's onChange is the `input` event: the commit listens to the native `change` event.
		const done = () => commit.current(Number(input.value), false)
		input.addEventListener('change', done)
		return () => input.removeEventListener('change', done)
	}, [])
	return (
		<>
			<input
				type="range"
				min={RADIUS_MIN}
				max={RADIUS_MAX}
				step={1}
				ref={ref}
				value={shown}
				aria-label={label}
				data-testid="shape-radius"
				style={{ width: 96 }}
				onChange={(e) => {
					const radius = Number(e.currentTarget.value)
					setShown(radius)
					onRadius(radius, true)
				}}
				{...handlers}
			/>
			<output data-testid="shape-radius-value" style={RADIUS_VALUE}>
				{shown}
			</output>
			{tooltip}
		</>
	)
}

/**
 * The shape style bar of the selected free shapes (spec `shapes`, shape-style design D8): the same
 * kind of floating toolbar as the Post-it one, above the box of the shapes, below it when there is
 * no room or when the composition palette is shown above it, in screen pixels and inside the board.
 * It holds the stroke color, the fill color and the no fill switch, the thickness and the stroke
 * style, the corner radius slider when the selection holds a rectangle, and the reset button of a
 * moved text box. It decides no rule: a choice sends one command to the gateway and the core makes
 * the one history entry.
 */
export function ShapeStyleToolbar({
	session,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onStroke,
	onFill,
	onNoFill,
	onWidth,
	onDash,
	onRadius,
	onResetTextBox,
	onLock,
}: Props) {
	const { anchor, values } = session
	const ref = useRef<HTMLDivElement>(null)
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	// Placed after each render from its measured size, and from the box of the composition palette
	// when it is shown above the same shapes.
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

	const width = values.width === 'mixed' ? 3 : values.width
	const dash = values.dash === 'mixed' ? 'solid' : values.dash

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('shapeStyle.toolbar')}
			data-testid="shape-style-toolbar"
			style={BAR}
		>
			<ColorPalette
				documentColors={documentColors}
				value={values.strokeShown}
				marked={values.stroke === 'mixed' ? null : values.stroke}
				testId="shape-stroke"
				label={t('shapeStyle.stroke')}
				paletteLabel={t('shapeStyle.strokes')}
				t={t}
				open={palette === 'stroke'}
				onToggle={toggle('stroke')}
				onClose={close}
				onChoose={(hex) => onStroke(hex)}
				markedSlot={values.strokeSlot}
				onChooseSlot={(slot, hex) => onStroke(hex, slot)}
			/>
			<ColorPalette
				documentColors={documentColors}
				value={values.fillShown}
				marked={values.fill === 'mixed' ? null : values.fill}
				testId="shape-fill"
				label={t('shapeStyle.fill')}
				paletteLabel={t('shapeStyle.fills')}
				t={t}
				open={palette === 'fill'}
				onToggle={toggle('fill')}
				onClose={close}
				onChoose={(hex) => onFill(hex)}
				markedSlot={values.fillSlot}
				onChooseSlot={(slot, hex) => onFill(hex, slot)}
				light
			/>
			<IconButton
				label={t('shapeStyle.noFill')}
				testId="shape-no-fill"
				checked={values.noFill}
				onMouseDown={(e) => e.preventDefault()}
				onClick={() => onNoFill(!values.noFill)}
			>
				<NoFillIcon />
			</IconButton>
			<span aria-hidden="true" style={DIVIDER} />
			<ListPalette
				label={t('shapeStyle.thickness')}
				paletteLabel={t('shapeStyle.thicknesses')}
				testId="shape-thickness"
				paletteTestId="thickness-palette"
				open={palette === 'thickness'}
				onToggle={toggle('thickness')}
				onClose={close}
				icon={<LineSample width={Math.min(width, 4)} />}
			>
				<div style={ENTRIES}>
					{THICKNESSES.map((level) => (
						<IconButton
							key={level.name}
							label={t(`shapeStyle.${level.name}`)}
							testId={`thickness-${level.name}`}
							pressed={values.width === level.width}
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => {
								close()
								onWidth(level.width)
							}}
						>
							<LineSample width={level.width} />
						</IconButton>
					))}
				</div>
			</ListPalette>
			<ListPalette
				label={t('shapeStyle.dash')}
				paletteLabel={t('shapeStyle.dashes')}
				testId="shape-dash"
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
			{values.radius !== undefined && (
				<>
					<span aria-hidden="true" style={DIVIDER} />
					<RadiusSlider value={values.radius} label={t('shapeStyle.radius')} onRadius={onRadius} />
				</>
			)}
			{session.textBox && (
				<>
					<span aria-hidden="true" style={DIVIDER} />
					<IconButton
						label={t('textBox.reset')}
						testId="reset-text-box"
						onMouseDown={(e) => e.preventDefault()}
						onClick={onResetTextBox}
					>
						<UiIcon name="ui-text-box-reset" />
					</IconButton>
				</>
			)}
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
