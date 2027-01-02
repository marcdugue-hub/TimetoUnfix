import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key, Language } from '../i18n'
import { faceName } from '../i18n/faces'
import type { AvatarSession } from './board/gateway'
import { ColorPalette, type DocumentSwatch, NO_DOCUMENT_COLORS } from './ColorPalette'
import { FontPalette } from './FontPalette'
import { IconButton, UiIcon } from './IconButton'
import { AI_FACES, faceGroup, faceNode, PEOPLE_FACES } from './icons/faces'
import { LockButton } from './LockButton'
import { SubPalette } from './SubPalette'
import type { TextSizeGesture } from './text/size'
import { TextSizeControl } from './text/TextSizeControl'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: AvatarSession
	language: Language
	/** The filled slots of the document colours, for the row of every colour picker. */
	documentColors?: readonly DocumentSwatch[]
	t: (key: Key) => string
	onFace: (face: string) => void
	onRole: (lead: boolean) => void
	onName: () => void
	onDelete: () => void
	onFont: (font: string | undefined) => void
	/** The text colour, with the slot of the document colours it was chosen from. */
	onTextColor: (color: string | undefined, slot?: number) => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
	onResetTextBox: () => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/** The sub-menus of the bar: at most one of them is open (`sub-palettes`, design D2). */
type OpenPalette = 'face' | 'font' | 'text' | null

const MARGIN = 8
const GAP = 8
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

const FACES: CSSProperties = {
	display: 'grid',
	gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
	gap: 2,
}

/** The two tabs of the face grid, side by side above it (robot-avatars, design D5). */
const TABS: CSSProperties = { display: 'flex', gap: 2, marginBottom: 6 }

const TAB: CSSProperties = {
	flex: 1,
	padding: '4px 8px',
	font: 'inherit',
	fontSize: 13,
	color: '#333',
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 4,
	cursor: 'pointer',
}

const TAB_SELECTED: CSSProperties = { ...TAB, background: '#e8f0fe', borderColor: '#4a7bd0' }

/** The tabs of the face grid: People (the smileys) and AI (the robots). */
type FaceTab = 'people' | 'ai'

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
 * every face in the secondary palette), Role, Name and Delete, then the font and the text colour
 * sub-menus. It decides no rule: every button sends one command to the gateway and the core makes
 * the one history entry. A press on a button keeps the focus on the board, so that the keys of the
 * board still work.
 */
export function AvatarToolbar({
	session,
	language,
	t,
	documentColors = NO_DOCUMENT_COLORS,
	onFace,
	onRole,
	onName,
	onDelete,
	onFont,
	onTextColor,
	onTextSize,
	onResetTextBox,
	onLock,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const faceTrigger = useRef<HTMLButtonElement>(null)
	const [palette, setPalette] = useState<OpenPalette>(null)
	// The tab that shows: the one that holds the face of the avatar each time the grid opens.
	const [tab, setTab] = useState<FaceTab>('people')
	const close = useCallback(() => setPalette(null), [])
	const toggle = (which: Exclude<OpenPalette, null>) => () => {
		if (which === 'face' && palette !== 'face') setTab(faceGroup(session.face))
		setPalette((was) => (was === which ? null : which))
	}

	// Placed after each render from its measured size: above the avatar, below when there is no
	// room, and inside the board. A palette is out of the flow and is placed by itself.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		// One button, not the whole row: the palette must not change the side.
		const row = bar?.querySelector('button')
		if (!bar || !board || !row) return
		const room = board.getBoundingClientRect()
		const rowHeight = row.getBoundingClientRect().height + 2 * 4 + 2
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

	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('avatar.toolbar')}
			data-testid="avatar-toolbar"
			data-avatar-ui=""
			style={BAR}
		>
			<div style={ROW}>
				<IconButton
					ref={faceTrigger}
					label={t('avatar.face')}
					testId="avatar-face"
					aria-haspopup="true"
					aria-expanded={palette === 'face'}
					onMouseDown={keepFocus}
					onClick={toggle('face')}
				>
					<FaceIcon face={session.face} />
				</IconButton>
				<SubPalette
					open={palette === 'face'}
					label={t('avatar.faces')}
					testId="avatar-face-palette"
					trigger={faceTrigger}
					onClose={close}
				>
					<div role="tablist" aria-label={t('avatar.faces')} style={TABS}>
						{(['people', 'ai'] as const).map((which) => (
							<button
								key={which}
								type="button"
								role="tab"
								aria-selected={tab === which}
								data-testid={`avatar-tab-${which}`}
								style={tab === which ? TAB_SELECTED : TAB}
								onMouseDown={keepFocus}
								onClick={() => setTab(which)}
							>
								{t(which === 'people' ? 'avatar.tabPeople' : 'avatar.tabAi')}
							</button>
						))}
					</div>
					<div role="tabpanel" style={FACES}>
						{(tab === 'people' ? PEOPLE_FACES : AI_FACES).map((face) => (
							<IconButton
								key={face}
								label={faceName(language, face)}
								testId={`avatar-face-${face}`}
								pressed={face === session.face}
								onMouseDown={keepFocus}
								onClick={() => {
									close()
									onFace(face)
								}}
							>
								<FaceIcon face={face} />
							</IconButton>
						))}
					</div>
				</SubPalette>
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
				<LockButton locked={false} onLock={onLock} t={t} />
			</div>
		</div>
	)
}
