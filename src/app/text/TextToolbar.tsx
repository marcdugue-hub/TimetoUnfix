import type { Editor } from '@tiptap/core'
import {
	type CSSProperties,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useReducer,
	useRef,
	useState,
} from 'react'
import type { Block } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { ColorPalette } from '../ColorPalette'
import { FontPalette } from '../FontPalette'
import { clearOfZoomCluster } from '../zoom'
import { commonAlign, commonBlock } from './blocks'

/** The open text and where its shape is on the board, in screen pixels. */
export interface ToolbarSession {
	editor: Editor
	anchor: { x: number; y: number; w: number; h: number }
	/** The text is plain (the name of an avatar): only the two text sub-menus are shown. */
	plain: boolean
	/** The font key of the shape, or `undefined` for the system font. */
	font: string | undefined
	/** The text colour of the shape, or `undefined` for Automatic. */
	textColor: string | undefined
	/** The colour Automatic draws: the colour of the kind. */
	automaticColor: string
	/** The address a link gets from what the user typed, or nothing when its scheme is not accepted. */
	linkAddress(input: string): string | undefined
}

interface Props {
	session: ToolbarSession
	t: (key: Key) => string
	onFont: (font: string | undefined) => void
	onTextColor: (color: string | undefined) => void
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

const FIELD: CSSProperties = {
	flex: 1,
	minWidth: 0,
	height: 26,
	padding: '0 8px',
	border: '1px solid #b0b0b0',
	borderRadius: 4,
	font: '13px system-ui, sans-serif',
}

const BUTTON: CSSProperties = {
	minWidth: 28,
	height: 28,
	padding: '0 6px',
	border: '1px solid transparent',
	borderRadius: 4,
	background: 'transparent',
	cursor: 'pointer',
	font: '600 13px system-ui, sans-serif',
	color: '#1f1f1f',
}

const SEPARATOR: CSSProperties = { width: 1, height: 20, background: '#d0d0d0', margin: '0 4px' }

function Lines({ align }: { align: 'left' | 'center' | 'right' }) {
	const widths = [14, 9, 12]
	return (
		<svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true" focusable="false">
			{widths.map((w, i) => {
				const x = align === 'left' ? 1 : align === 'right' ? 15 - w : (16 - w) / 2
				return <rect key={w} x={x} y={2 + i * 4} width={w} height="2" fill="currentColor" />
			})}
		</svg>
	)
}

/**
 * The formatting toolbar of an open text (rich-post-it, design D6): above the shape, or below it
 * when there is no room, in screen pixels so that its size does not follow the zoom, and kept
 * inside the board. A press on a button keeps the focus and the selection in the text. It
 * decides no rule of the format: every button is a command of the editor.
 */
export function TextToolbar({ session, t, onFont, onTextColor }: Props) {
	const { editor, anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const [, refresh] = useReducer((n: number) => n + 1, 0)
	// The address being typed in the link field, or `null` when the field is closed.
	const [field, setField] = useState<string | null>(null)
	const [refused, setRefused] = useState(false)
	// One open sub-menu at a time: opening one closes the other without an undo step (D2).
	const [palette, setPalette] = useState<OpenPalette>(null)
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () =>
		setPalette((was) => (was === which ? null : which))

	const closeField = () => {
		setField(null)
		setRefused(false)
		// The selection of the text is the editor's own: giving it the focus back shows it again.
		editor.view.focus()
	}

	const confirmLink = () => {
		const typed = (field ?? '').trim()
		if (typed === '') {
			editor.chain().unsetLink().run()
			closeField()
			return
		}
		const href = session.linkAddress(typed)
		if (!href) {
			setRefused(true)
			return
		}
		editor.chain().setLink({ href }).run()
		closeField()
	}

	// The state of the buttons follows the editor: the caret, the selection and the stored marks.
	useEffect(() => {
		editor.on('transaction', refresh)
		return () => {
			editor.off('transaction', refresh)
		}
	}, [editor])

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

	const block: Block | null = commonBlock(editor.state)
	const align = commonAlign(editor.state)
	const selected = !editor.state.selection.empty

	// The palette took the focus when it opened, and its entries are gone once a choice is made: the
	// editor takes it back, so that the caret, the selection and the next keys are still the text's.
	const chooseFont = (font: string | undefined) => {
		onFont(font)
		editor.view.focus()
	}
	const chooseTextColor = (color: string | undefined) => {
		onTextColor(color)
		editor.view.focus()
	}

	const keepSelection = (e: { preventDefault(): void }) => e.preventDefault()
	const item = (
		name: string,
		label: Key,
		content: ReactNode,
		run: () => void,
		pressed: boolean,
		disabled = false,
	) => (
		<button
			key={name}
			type="button"
			data-testid={`toolbar-${name}`}
			title={t(label)}
			aria-label={t(label)}
			aria-pressed={pressed}
			disabled={disabled}
			onMouseDown={keepSelection}
			onClick={run}
			style={{
				...BUTTON,
				background: pressed ? '#dbe8fb' : 'transparent',
				borderColor: pressed ? '#2f80ed' : 'transparent',
				opacity: disabled ? 0.4 : 1,
			}}
		>
			{content}
		</button>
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
			<div style={ROW}>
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
				<ColorPalette
					value={session.textColor}
					defaultColor={session.automaticColor}
					testId="text-color"
					label={t('text.textColor')}
					paletteLabel={t('text.textColors')}
					t={t}
					open={palette === 'text'}
					onToggle={toggle('text')}
					onClose={close}
					onChoose={chooseTextColor}
					automatic={{
						label: t('color.automatic'),
						current: session.textColor === undefined,
						color: session.automaticColor,
						onChoose: () => chooseTextColor(undefined),
					}}
				/>
				{!session.plain && <span style={SEPARATOR} />}
				{!session.plain && (
					<>
						{item(
							'bold',
							'text.bold',
							<b>B</b>,
							() => editor.chain().toggleBold().run(),
							editor.isActive('bold'),
						)}
						{item(
							'italic',
							'text.italic',
							<i>I</i>,
							() => editor.chain().toggleItalic().run(),
							editor.isActive('italic'),
						)}
						{item(
							'underline',
							'text.underline',
							<u>U</u>,
							() => editor.chain().toggleUnderline().run(),
							editor.isActive('underline'),
						)}
						<span style={SEPARATOR} />
						{item('h1', 'text.h1', 'H1', () => editor.commands.setBlock('h1'), block === 'h1')}
						{item('h2', 'text.h2', 'H2', () => editor.commands.setBlock('h2'), block === 'h2')}
						{item('h3', 'text.h3', 'H3', () => editor.commands.setBlock('h3'), block === 'h3')}
						{item(
							'bullet',
							'text.bullet',
							'•',
							() => editor.commands.setBlock('bullet'),
							block === 'bullet',
						)}
						<span style={SEPARATOR} />
						{item(
							'link',
							'text.link',
							'↗',
							() => {
								setRefused(false)
								setField(String(editor.getAttributes('link').href ?? ''))
							},
							editor.isActive('link'),
							!selected,
						)}
						<span style={SEPARATOR} />
						{item(
							'left',
							'text.alignLeft',
							<Lines align="left" />,
							() => editor.chain().setTextAlign('left').run(),
							align === 'left',
						)}
						{item(
							'center',
							'text.alignCenter',
							<Lines align="center" />,
							() => editor.chain().setTextAlign('center').run(),
							align === 'center',
						)}
						{item(
							'right',
							'text.alignRight',
							<Lines align="right" />,
							() => editor.chain().setTextAlign('right').run(),
							align === 'right',
						)}
					</>
				)}
			</div>
			{!session.plain && field !== null && (
				<div style={ROW}>
					<input
						data-testid="toolbar-link-input"
						data-text-field=""
						aria-label={t('text.linkAddress')}
						aria-invalid={refused}
						placeholder="https://"
						value={field}
						ref={(input) => input?.focus()}
						onChange={(e) => {
							setField(e.target.value)
							setRefused(false)
						}}
						onKeyDown={(e) => {
							// Enter applies the address and Escape closes the field: neither reaches the text.
							if (e.key === 'Enter') {
								e.preventDefault()
								e.stopPropagation()
								confirmLink()
							} else if (e.key === 'Escape') {
								e.preventDefault()
								e.stopPropagation()
								closeField()
							}
						}}
						style={{ ...FIELD, borderColor: refused ? '#c0392b' : '#b0b0b0' }}
					/>
				</div>
			)}
		</div>
	)
}
