import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key, Language } from '../i18n'
import { faceName } from '../i18n/faces'
import type { AvatarSession } from './board/gateway'
import { ColorMenu } from './ColorMenu'
import { FontMenu } from './FontMenu'
import { IconButton, UiIcon } from './IconButton'
import { FACE_KEYS, faceNode } from './icons/faces'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: AvatarSession
	language: Language
	t: (key: Key) => string
	onFace: (face: string) => void
	onRole: (lead: boolean) => void
	onName: () => void
	onDelete: () => void
	onFont: (font: string | undefined) => void
	onTextColor: (color: string | undefined) => void
	onResetTextBox: () => void
}

const MARGIN = 8
const GAP = 8
/** The room the grid of faces needs on the side of the avatar where the toolbar opens. */
const MIN_GRID_ROOM = 160
// 160 keeps the font list (about 140 pixels high) inside the side it opens on.
const COLUMNS = 10

const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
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

/** A face of the set drawn in a button, 24 pixels wide. */
function FaceIcon({ face }: { face: string }) {
	const ref = useRef<HTMLSpanElement>(null)
	useLayoutEffect(() => {
		const node = faceNode(face)
		if (!node || !ref.current) return
		node.setAttribute('width', '24')
		node.setAttribute('height', '24')
		node.setAttribute('data-glyph', face)
		ref.current.replaceChildren(node)
	}, [face])
	return <span ref={ref} aria-hidden="true" style={{ display: 'inline-flex' }} />
}

/**
 * The toolbar of the only selected avatar (avatar-smileys, design D5): above the avatar, or below
 * it when there is no room, in screen pixels so that its size does not follow the zoom, and kept
 * inside the board. Four icon buttons: Face (it shows the current smiley and opens the grid of
 * every face), Role, Name and Delete. It decides no rule: every button sends one command to the
 * gateway and the core makes the one history entry. A press on a button keeps the focus on the
 * board, so that the keys of the board still work.
 */
export function AvatarToolbar({
	session,
	language,
	t,
	onFace,
	onRole,
	onName,
	onDelete,
	onFont,
	onTextColor,
	onResetTextBox,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const [open, setOpen] = useState(false)
	// Which side of the avatar the bar is on. It is decided from the room each side has, and the
	// grid, when it is open, needs more room than the row of buttons.
	const [above, setAbove] = useState(true)
	const [gridMax, setGridMax] = useState(0)
	const [fontOpen, setFontOpen] = useState(false)
	const [colorOpen, setColorOpen] = useState(false)
	// Any open menu (the grid of faces or a text sub-menu) reserves the room it needs.
	const anyOpen = open || fontOpen || colorOpen

	// A press outside the bar closes the grid and acts as it would have with no grid. Escape closes
	// the grid and nothing else: it is taken before it reaches the board.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (!(e.target instanceof Element) || ref.current?.contains(e.target)) return
			// The commands of the toolbar of the page (the language among them) leave the grid open:
			// the names in it change with the language, and the grid stays.
			if (e.target.closest('[data-text-ui]')) return
			setOpen(false)
		}
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return
			e.preventDefault()
			e.stopPropagation()
			setOpen(false)
		}
		document.addEventListener('pointerdown', outside, true)
		window.addEventListener('keydown', onKey, true)
		return () => {
			document.removeEventListener('pointerdown', outside, true)
			window.removeEventListener('keydown', onKey, true)
		}
	}, [open])

	// Placed after each render from its measured size: above the avatar, below when there is no
	// room, and inside the board. The row of buttons stays next to the avatar when the grid opens.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		// One button, not the whole row: an open menu inside the row must not change the side.
		const row = bar?.querySelector('button')
		if (!bar || !board || !row) return
		const room = board.getBoundingClientRect()
		const rowHeight = row.getBoundingClientRect().height + 2 * 4 + 2
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		const need = rowHeight + (anyOpen ? MIN_GRID_ROOM : 0)
		const goAbove = roomAbove >= need || (roomBelow < need && roomAbove >= roomBelow)
		const side = goAbove ? roomAbove : roomBelow
		setAbove(goAbove)
		setGridMax(Math.max(0, side - rowHeight))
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

	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('avatar.toolbar')}
			data-testid="avatar-toolbar"
			data-avatar-ui=""
			style={{ ...BAR, flexDirection: above ? 'column-reverse' : 'column' }}
		>
			<div style={ROW}>
				<IconButton
					label={t('avatar.face')}
					testId="avatar-face"
					aria-haspopup="true"
					aria-expanded={open}
					onMouseDown={keepFocus}
					onClick={() => setOpen(!open)}
				>
					<FaceIcon face={session.face} />
				</IconButton>
				<IconButton
					label={t('avatar.role')}
					testId="avatar-role"
					pressed={session.lead}
					onMouseDown={keepFocus}
					onClick={() => onRole(!session.lead)}
				>
					<UiIcon name={session.lead ? 'ui-role-lead' : 'ui-role-member'} />
				</IconButton>
				<IconButton
					label={t('avatar.name')}
					testId="avatar-name"
					onMouseDown={keepFocus}
					onClick={onName}
				>
					<UiIcon name="ui-avatar-name" />
				</IconButton>
				<IconButton
					label={t('avatar.delete')}
					testId="avatar-delete"
					onMouseDown={keepFocus}
					onClick={onDelete}
				>
					<UiIcon name="ui-avatar-delete" />
				</IconButton>
				<span
					aria-hidden="true"
					style={{ width: 1, alignSelf: 'stretch', background: '#e0e0e0', margin: '0 4px' }}
				/>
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
						<span
							aria-hidden="true"
							style={{ width: 1, alignSelf: 'stretch', background: '#e0e0e0', margin: '0 4px' }}
						/>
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
			{open && (
				<fieldset
					aria-label={t('avatar.faces')}
					style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}
				>
					<div
						data-testid="avatar-grid"
						style={{
							display: 'grid',
							gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
							gap: 2,
							maxHeight: gridMax,
							overflowY: 'auto',
						}}
					>
						{FACE_KEYS.map((face) => (
							<IconButton
								key={face}
								label={faceName(language, face)}
								testId={`avatar-face-${face}`}
								pressed={face === session.face}
								onMouseDown={keepFocus}
								onClick={() => {
									setOpen(false)
									onFace(face)
								}}
							>
								<FaceIcon face={face} />
							</IconButton>
						))}
					</div>
				</fieldset>
			)}
		</div>
	)
}
