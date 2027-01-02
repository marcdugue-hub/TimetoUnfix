import type { Editor } from '@tiptap/core'
import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { VerticalAlign } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from '../ColorPalette'
import { FontPalette } from '../FontPalette'
import { clearOfZoomCluster } from '../zoom'
import { FormattingRow } from './FormattingRow'
import type { ShownTextSize, TextSizeGesture } from './size'
import { TextSizeControl } from './TextSizeControl'

/** The open text and where its shape is on the board, in screen pixels. */
export interface ToolbarSession {
	editor: Editor
	anchor: { x: number; y: number; w: number; h: number }
	/** The text is plain (the name of an avatar): only the two text sub-menus are shown. */
	plain: boolean
	/**
	 * The short toolbar of the label of a connector (spec `rich-text`, connector-label design D9):
	 * the text colour, the marks and the alignments, no font, no block and no link.
	 */
	short: boolean
	/** What the text size control shows for the open text (change `text-size`). */
	textSize: ShownTextSize
	/** The font key of the shape, or `undefined` for the system font. */
	font: string | undefined
	/** The text colour of the shape, or `undefined` for Automatic. */
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	/** The colour Automatic draws: the colour of the kind. */
	automaticColor: string
	/** The effective vertical alignment of the label, or `undefined` for a text that offers none. */
	verticalAlign: VerticalAlign | undefined
	/** The address a link gets from what the user typed, or nothing when its scheme is not accepted. */
	linkAddress(input: string): string | undefined
}

interface Props {
	session: ToolbarSession
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	onFont: (font: string | undefined) => void
	onTextColor: (color: string | undefined, slot?: number) => void
	onVerticalAlign: (value: VerticalAlign) => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
}

const MARGIN = 8
/** Screen pixels between the bar and the box it faces (spec `rotation`: at least 12). */
const GAP = 12

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'font' | 'text' | null

const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
	flexDirection: 'column',
	gap: 4,
	padding: 4,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
	boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
	zIndex: 10,
	userSelect: 'none',
}

const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 2 }

/**
 * The formatting toolbar of an open text (rich-post-it, design D6): above the shape, or below it
 * when there is no room, in screen pixels so that its size does not follow the zoom, and kept
 * inside the board. The buttons are the formatting row of `FormattingRow`, shared with the
 * description of the document (spec `document-properties`): the font and the text colour of the
 * shape come before them. It decides no rule of the format: every button is a command of the
 * editor.
 */
export function TextToolbar({
	session,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onFont,
	onTextColor,
	onTextSize,
	onVerticalAlign,
}: Props) {
	const { editor, anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	// One open sub-menu at a time: opening one closes the other without an undo step (D2).
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	// Placed after each render, from its measured size: above the shape, below when there is no
	// room, and inside the board. It is placed again when its own size changes (the fonts load).
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		if (!bar || !board) return
		const { width, height } = bar.getBoundingClientRect()
		const room = board.getBoundingClientRect()
		// The parent is the area of the board, which stops where the palette column starts.
		const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
		const row = bar.querySelector('button')
		const rowHeight = (row?.getBoundingClientRect().height ?? height) + 2 * 4 + 2
		const left = clamp(anchor.x + anchor.w / 2 - width / 2, MARGIN, room.width - width - MARGIN)
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		// The side is decided from one row of buttons: a palette is out of the flow and never
		// changes the size of the bar (`sub-palettes`, design D6).
		const goAbove = roomAbove >= rowHeight || (roomBelow < rowHeight && roomAbove >= roomBelow)
		const top = goAbove ? anchor.y - GAP - height : anchor.y + anchor.h + GAP
		const placed = clearOfZoomCluster(
			{
				x: left,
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

	// The palette took the focus when it opened, and its entries are gone once a choice is made: the
	// editor takes it back, so that the caret, the selection and the next keys are still the text's.
	const chooseFont = (font: string | undefined) => {
		onFont(font)
		editor.view.focus()
	}
	const chooseTextColor = (color: string | undefined, slot?: number) => {
		onTextColor(color, slot)
		editor.view.focus()
	}

	// The text keeps its caret: a press on a button never takes the focus, and a size typed in
	// the field gives it back to the text once applied (spec `rich-text`).
	const chooseTextSize = (gesture: TextSizeGesture) => {
		onTextSize(gesture)
		editor.view.focus()
	}
	const size = <TextSizeControl shown={session.textSize} t={t} onChange={chooseTextSize} />

	const font = (
		<FontPalette
			value={session.font}
			label={t('text.font')}
			paletteLabel={t('text.fonts')}
			t={t}
			open={palette === 'font'}
			onToggle={toggle('font')}
			onClose={close}
			onChoose={chooseFont}
		/>
	)
	const color = (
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
			onChoose={(hex) => chooseTextColor(hex)}
			markedSlot={session.textColorSlot}
			onChooseSlot={(slot, hex) => chooseTextColor(hex, slot)}
			automatic={{
				label: t('color.automatic'),
				current: session.textColor === undefined,
				color: session.automaticColor,
				onChoose: () => chooseTextColor(undefined),
			}}
		/>
	)

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('text.toolbar')}
			data-testid="text-toolbar"
			data-text-ui=""
			style={BAR}
		>
			{session.plain ? (
				<div style={ROW}>
					{font}
					{color}
					{size}
				</div>
			) : (
				<FormattingRow
					editor={editor}
					t={t}
					idPrefix="toolbar"
					linkAddress={session.linkAddress}
					verticalAlign={
						session.verticalAlign === undefined
							? undefined
							: { value: session.verticalAlign, onChange: onVerticalAlign }
					}
					short={session.short}
					leading={
						session.short ? (
							<>
								{color}
								{size}
							</>
						) : (
							<>
								{font}
								{color}
								{size}
							</>
						)
					}
				/>
			)}
		</div>
	)
}
