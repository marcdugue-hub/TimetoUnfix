import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { figure, svg } from './board/figure'
import type { BaseSession } from './board/gateway'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { WHITE as DISC_WHITE } from './colors'
import { FillPalette } from './FillPalette'
import { FontPalette } from './FontPalette'
import { IconButton, UiIcon } from './IconButton'
import { LockButton } from './LockButton'
import type { TextSizeGesture } from './text/size'
import { TextSizeControl } from './text/TextSizeControl'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: BaseSession
	definitions: readonly ShapeDef[]
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	onKind: (kind: string) => void
	onFill: (fill: string | undefined) => void
	/** The disc colour, with the slot of the document colours it was chosen from. */
	onIconFill: (fill: string | undefined, slot?: number) => void
	onFont: (font: string | undefined) => void
	/** The text colour, with the slot of the document colours it was chosen from. */
	onTextColor: (color: string | undefined, slot?: number) => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
	onMarker: () => void
	onResetTextBox: () => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'fill' | 'icon' | 'font' | 'text' | null

const MARGIN = 8
/**
 * Gap between the toolbar and the Base. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (base-toolbar, design D4).
 */
const GAP = 12
/** Side of a mini outline, in screen pixels. */
const TYPE_SIZE = 22
const TYPE_SCALE = 0.55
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

/**
 * The toolbar of the only selected Base (spec `base-toolbar`, design D4): above the Base, or below
 * it when there is no room, 12 screen pixels away from its edge, in screen pixels so that its size
 * does not follow the zoom, and kept inside the board. Four icon buttons change the kind in place;
 * one fill button shows the fill the Base holds and opens its palette of seven swatches. The marker
 * button after the text colour closes the row, and is shown only when the core offers a command for
 * the selection (spec `base-marker`). It decides no rule: every button sends one command to the
 * gateway and the core makes the one history entry. A press on a button keeps the focus on the
 * board, so that the keys of the board still work.
 */
export function BaseToolbar({
	session,
	definitions,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onKind,
	onFill,
	onIconFill,
	onFont,
	onTextColor,
	onTextSize,
	onMarker,
	onResetTextBox,
	onLock,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const types = definitions.filter((d) => d.family === 'base')
	const fill = session.fill === '' ? undefined : session.fill
	// One open sub-menu at a time: opening one closes the other without an undo step (D2).
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	// Placed after each render from its measured size: above the Base, below when there is no
	// room, and inside the board. A palette is out of the flow and is placed by itself.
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
			<FillPalette
				value={fill}
				label={t('base.fill')}
				paletteLabel={t('base.fills')}
				t={t}
				open={palette === 'fill'}
				onToggle={toggle('fill')}
				onClose={close}
				onChoose={onFill}
			/>
			<span aria-hidden="true" style={DIVIDER} />
			<ColorPalette
				documentColors={documentColors}
				value={session.iconFill}
				label={t('shape.iconColor')}
				paletteLabel={t('shape.iconColors')}
				t={t}
				open={palette === 'icon'}
				onToggle={toggle('icon')}
				onClose={close}
				onChoose={(hex) => onIconFill(hex === DISC_WHITE ? undefined : hex)}
				markedSlot={session.iconFillSlot}
				onChooseSlot={(slot, hex) => onIconFill(hex, slot)}
			/>
			<span aria-hidden="true" style={DIVIDER} />
			<FontPalette
				value={session.font}
				label={t('text.font')}
				paletteLabel={t('text.fonts')}
				t={t}
				open={palette === 'font'}
				onToggle={toggle('font')}
				onClose={close}
				onChoose={onFont}
			/>
			<ColorPalette
				documentColors={documentColors}
				value={session.textColor}
				defaultColor={session.automaticColor}
				testId="text-color"
				label={t('text.textColor')}
				paletteLabel={t('text.textColors')}
				t={t}
				open={palette === 'text'}
				onToggle={toggle('text')}
				onClose={close}
				onChoose={(hex) => onTextColor(hex)}
				markedSlot={session.textColorSlot}
				onChooseSlot={(slot, hex) => onTextColor(hex, slot)}
				automatic={{
					label: t('color.automatic'),
					current: session.textColor === undefined,
					color: session.automaticColor,
					onChoose: () => onTextColor(undefined),
				}}
			/>
			<TextSizeControl shown={session.textSize} t={t} onChange={onTextSize} />
			{session.markerCommand !== undefined && (
				<>
					<span aria-hidden="true" style={DIVIDER} />
					<IconButton
						label={t(session.markerCommand === 'enlarge' ? 'base.enlarge' : 'base.reduceToMarker')}
						testId="base-marker"
						onMouseDown={keepFocus}
						onClick={onMarker}
					>
						<UiIcon
							name={session.markerCommand === 'enlarge' ? 'ui-marker-enlarge' : 'ui-marker-reduce'}
						/>
					</IconButton>
				</>
			)}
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
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
