import {
	type CSSProperties,
	type KeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../i18n'
import { parseBadgeNumber } from './board/badge'
import type { BadgeSession } from './board/gateway'
import { IconButton, UiIcon } from './IconButton'
import { LockButton } from './LockButton'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: BadgeSession
	t: (key: Key) => string
	/** Sends the number of the badge `id`: the core makes the one history entry. */
	onNumber: (id: string, number: number) => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

const MARGIN = 8
/**
 * Gap between the toolbar and the badge. A resize handle is hit within 6 screen pixels of its
 * center, so 12 keeps the top and bottom handles clear at every zoom (lifecycle-badges, design D5).
 */
const GAP = 12
/** The padding of the bar and its border, around the row of controls. */
const PADDING = 4
const BORDER = 1
/** The field takes at most this many figures (a limit of the field only, not of the model). */
const MAX_DIGITS = 4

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

const FIELD: CSSProperties = {
	width: 44,
	height: 28,
	boxSizing: 'border-box',
	textAlign: 'center',
	font: 'inherit',
	fontVariantNumeric: 'tabular-nums',
	border: '1px solid #c8c8c8',
	borderRadius: 4,
	background: '#fff',
	color: 'inherit',
	userSelect: 'text',
}

/**
 * The toolbar of the only selected lifecycle badge (spec `lifecycle-badges`, design D5): above the
 * badge, or below it when there is no room, 12 screen pixels away from its edge, in screen pixels
 * so that its size does not follow the zoom, and kept inside the board. A minus button, a field and
 * a plus button change the number in place. It decides no rule: a press sends one command to the
 * gateway and the core makes the one history entry. The field keeps a local draft while it has the
 * focus, commits it on Enter and on blur, and shows the number again for a value that is not valid.
 * The buttons keep the focus on the board, so that the keys of the board still work.
 */
export function BadgeToolbar({ session, t, onNumber, onLock }: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const input = useRef<HTMLInputElement>(null)
	// What the field holds while the user types, or null while it shows the number of the badge.
	const [draft, setDraft] = useState<string | null>(null)
	const draftRef = useRef<string | null>(null)
	const latest = useRef(session)
	latest.current = session
	const send = useRef(onNumber)
	send.current = onNumber

	const change = (next: string | null) => {
		draftRef.current = next
		setDraft(next)
	}

	// Commits the draft: a valid number that is not the current one is sent; anything else is
	// dropped and the field shows the number of the badge again.
	const commit = useRef(() => {})
	commit.current = () => {
		const text = draftRef.current
		if (text === null) return
		change(null)
		const number = parseBadgeNumber(text)
		const { id, number: current } = latest.current
		if (number !== null && number !== current) send.current(id, number)
	}

	// A new number from outside (undo, a button) drops what was typed.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the number is the trigger
	useEffect(() => {
		draftRef.current = null
		setDraft(null)
	}, [session.number, session.id])

	// A press outside the toolbar commits the draft first: the press then acts on the board, and
	// the toolbar may be gone before the field loses the focus (spec: "committed when the field
	// loses the focus").
	useEffect(() => {
		const outside = (e: PointerEvent) => {
			if (draftRef.current === null) return
			if (e.target instanceof Node && ref.current?.contains(e.target)) return
			commit.current()
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [])

	// Placed after each render from its measured size: above the badge, below when there is no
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

	const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		// The other keys of the field are the field's: the window handler of the board ignores them
		// (`data-badge-field`).
		if (e.key === 'Enter') {
			e.preventDefault()
			commit.current()
			// The focus goes back to the board, so that the undo shortcut that follows undoes the
			// commit and not the field.
			input.current?.blur()
		} else if (e.key === 'Escape') {
			e.preventDefault()
			change(null)
			input.current?.blur()
		}
	}

	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('badge.toolbar')}
			data-testid="badge-toolbar"
			data-badge-ui=""
			style={BAR}
		>
			<fieldset aria-label={t('badge.toolbar')} style={GROUP}>
				<IconButton
					label={t('badge.previous')}
					testId="badge-number-minus"
					disabled={session.number <= 1}
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => onNumber(session.id, session.number - 1)}
				>
					<UiIcon name="ui-badge-minus" size={20} />
				</IconButton>
				<input
					ref={input}
					type="text"
					inputMode="numeric"
					autoComplete="off"
					spellCheck={false}
					aria-label={t('badge.number')}
					data-testid="badge-number-input"
					data-badge-field=""
					style={FIELD}
					value={draft ?? String(session.number)}
					onFocus={(e) => e.currentTarget.select()}
					onChange={(e) => change(e.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS))}
					onKeyDown={onKeyDown}
					onBlur={() => commit.current()}
				/>
				<IconButton
					label={t('badge.next')}
					testId="badge-number-plus"
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => onNumber(session.id, session.number + 1)}
				>
					<UiIcon name="ui-badge-plus" size={20} />
				</IconButton>
			</fieldset>
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
