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
import { figure, pictogram, svg } from './board/figure'
import type { ShapeSession } from './board/gateway'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { WHITE } from './colors'
import { FontPalette } from './FontPalette'
import { IconButton, UiIcon } from './IconButton'
import type { TextSizeGesture } from './text/size'
import { TextSizeControl } from './text/TextSizeControl'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: ShapeSession
	/** The defined kinds: the Turf toolbar draws one button per Turf type (palette-reorg D6). */
	definitions: readonly ShapeDef[]
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	onKind: (kind: string) => void
	/** The disc colour, with the slot of the document colours it was chosen from. */
	onIconFill: (fill: string | undefined, slot?: number) => void
	onFont: (font: string | undefined) => void
	/** The text colour, with the slot of the document colours it was chosen from. */
	onTextColor: (color: string | undefined, slot?: number) => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
	onResetTextBox: () => void
	/** The lock button: locks the shape, or unlocks it when it is locked (change `shape-lock`). */
	onLock: (locked: boolean) => void
}

/** The sub-menus of the bar, in their order: at most one of them is open (`sub-palettes`, D2). */
type OpenPalette = 'icon' | 'font' | 'text' | null

const MARGIN = 8
/**
 * Gap between the toolbar and the shape. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (design D8).
 */
const GAP = 12
/** Side of a mini band and of its pictogram, in screen pixels. */
const TYPE_SIZE = 22
const TYPE_SCALE = 0.55
const TYPE_ICON = 12
/** The padding of the bar and its border, around the row of buttons. */
const PADDING = 4
const BORDER = 1

const BAR: CSSProperties = {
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

const DIVIDER: CSSProperties = {
	width: 1,
	alignSelf: 'stretch',
	background: '#e0e0e0',
	margin: '0 4px',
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
 * A Turf type drawn small for its type button: a grey band with the pictogram of the type, by the
 * functions that draw the shape and its pictogram (palette-reorg, design D6).
 */
function MiniBand({ def }: { def: ShapeDef }) {
	const ref = useRef<SVGSVGElement>(null)
	useLayoutEffect(() => {
		const root = ref.current
		if (!root) return
		const height = Math.round((TYPE_SIZE * def.defaultSize.h) / def.defaultSize.w)
		const top = Math.round((TYPE_SIZE - height) / 2)
		const group = svg('g', { transform: `translate(0 ${top})` })
		group.append(...figure(def, TYPE_SIZE, height, false, TYPE_SCALE))
		const icon = def.icon
		if (icon) {
			const node = pictogram(
				icon.key,
				{ x: (TYPE_SIZE - TYPE_ICON) / 2, y: (height - TYPE_ICON) / 2 },
				TYPE_ICON,
				icon.color,
			)
			if (node) group.append(node)
		}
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
 * The toolbar of the only selected Crew, Forum or Turf (spec `shape-toolbar`, design D8): above
 * the shape, or below it when there is no room, 12 screen pixels away from its edge, in screen
 * pixels so that its size does not follow the zoom, and kept inside the board. It holds the icon
 * colour, the font and the text colour sub-menus, each in the secondary palette of `sub-palettes`,
 * so that opening one never changes its size. It decides no rule: the button sends one command to
 * the gateway and the core makes the one history entry.
 */
export function ShapeToolbar({
	session,
	definitions,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onKind,
	onIconFill,
	onFont,
	onTextColor,
	onTextSize,
	onResetTextBox,
	onLock,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	// A Turf of any type, and the old `turf` kind, hold the four type buttons first (palette-reorg,
	// design D6). The component decides it from the definition of the family, not from a key.
	const def = definitions.find((d) => d.key === session.kind)
	const turfTypes =
		def?.family === 'turf' ? definitions.filter((d) => d.family === 'turf' && !d.legacy) : []
	// One open sub-menu at a time: opening one closes the other without an undo step D2).
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	// Placed after each render from its measured size: above the shape, below when there is no
	// room, and inside the board. A palette is out of the flow and is placed by itself.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		const row = bar?.querySelector('button')
		if (!bar || !board || !row) return
		const room = board.getBoundingClientRect()
		const rowHeight = row.getBoundingClientRect().height + 2 * PADDING + 2 * BORDER
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		const goAbove = roomAbove >= rowHeight || roomAbove >= roomBelow
		const { width, height } = bar.getBoundingClientRect()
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

	// The lock button ends the bar; a locked shape shows it alone, as Unlock (change `shape-lock`,
	// design D4).
	const lockButton = (
		<IconButton
			label={t(session.locked ? 'lock.unlock' : 'lock.lock')}
			testId="shape-toolbar-lock"
			onMouseDown={(e) => e.preventDefault()}
			onClick={() => onLock(!session.locked)}
		>
			<UiIcon name={session.locked ? 'ui-unlock' : 'ui-lock'} />
		</IconButton>
	)
	if (session.locked)
		return (
			<div
				ref={ref}
				role="toolbar"
				aria-label={t('shape.toolbar')}
				data-testid="shape-toolbar"
				data-shape-ui=""
				style={BAR}
			>
				{lockButton}
			</div>
		)
	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('shape.toolbar')}
			data-testid="shape-toolbar"
			data-shape-ui=""
			style={BAR}
		>
			{turfTypes.length > 0 && (
				<>
					<fieldset aria-label={t('turf.types')} style={GROUP}>
						{turfTypes.map((type) => (
							<IconButton
								key={type.key}
								label={t(type.nameKey as Key)}
								testId={`turf-kind-${type.key}`}
								pressed={type.key === session.kind}
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => onKind(type.key)}
							>
								<MiniBand def={type} />
							</IconButton>
						))}
					</fieldset>
					<span aria-hidden="true" style={DIVIDER} />
				</>
			)}
			<ColorPalette
				documentColors={documentColors}
				value={session.iconFill}
				label={t('shape.iconColor')}
				paletteLabel={t('shape.iconColors')}
				t={t}
				open={palette === 'icon'}
				onToggle={toggle('icon')}
				onClose={close}
				onChoose={(hex) => onIconFill(hex === WHITE ? undefined : hex)}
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
			<span aria-hidden="true" style={DIVIDER} />
			{lockButton}
		</div>
	)
}
