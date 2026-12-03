import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../i18n'
import type { TextSession } from './board/gateway'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { FontPalette } from './FontPalette'
import { LockButton } from './LockButton'
import { PostItColorPalette } from './PostItColorPalette'
import type { TextSizeGesture } from './text/size'
import { TextSizeControl } from './text/TextSizeControl'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: TextSession
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	onFill: (fill: string | undefined) => void
	onFont: (font: string | undefined) => void
	/** The text colour, with the slot of the document colours it was chosen from. */
	onTextColor: (color: string | undefined, slot?: number) => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'color' | 'font' | 'text' | null

const MARGIN = 8
/**
 * Gap between the toolbar and the shape. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (spec `post-it`).
 */
const GAP = 12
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

/**
 * The text toolbar of a selected Post-it or free text (spec `post-it` and `free-text`, design D8):
 * above the shape, or below it when there is no room, 12 screen pixels away from its edge, in
 * screen pixels so that its size does not follow the zoom, and kept inside the board. It holds, for
 * a Post-it, the Color sub-menu of its six colours, then the Font and the Text color sub-menus, and
 * nothing else; a free text keeps the two sub-menus of its text, because only a Post-it takes a
 * fill from its shape (postit-colors, design D6). Each sub-menu opens in the secondary palette of
 * `sub-palettes`. It decides no rule: a choice sends one command to the gateway and the core makes
 * the one history entry.
 */
export function PostItToolbar({
	session,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onFill,
	onFont,
	onTextColor,
	onTextSize,
	onLock,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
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
		const goAbove = roomAbove >= rowHeight || (roomBelow < rowHeight && roomAbove >= roomBelow)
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

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('text.options')}
			data-testid="post-it-toolbar"
			data-text-toolbar=""
			style={BAR}
		>
			{session.fillable && (
				<PostItColorPalette
					value={session.fill}
					defaultFill={session.defaultFill}
					label={t('postIt.color')}
					paletteLabel={t('postIt.colors')}
					t={t}
					open={palette === 'color'}
					onToggle={toggle('color')}
					onClose={close}
					onChoose={onFill}
				/>
			)}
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
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
