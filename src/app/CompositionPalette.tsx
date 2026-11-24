import { type CSSProperties, useEffect, useLayoutEffect, useRef } from 'react'
import type { ComposeCommand } from '../core-pkg/board'
import type { Key } from '../i18n'
import type { CompositionSession } from './board/gateway'
import { groupButton } from './composition'
import { IconButton, UiIcon } from './IconButton'
import type { TextSizeGesture } from './text/size'
import { TextSizeControl } from './text/TextSizeControl'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: CompositionSession
	t: (key: Key) => string
	onCommand: (command: ComposeCommand) => void
	onGroup: () => void
	onUngroup: () => void
	/** A gesture of the text size control (change `text-size`). */
	onTextSize: (gesture: TextSizeGesture) => void
}

const MARGIN = 8
/**
 * Gap between the palette and the bounding box of the selection. With two or more shapes there are
 * no resize handles to keep clear, unlike the Base toolbar (selection-composition, design D8).
 */
const GAP = 8

/** The eight commands, in the order of the palette. Each button is a pictogram and a name. */
const COMMANDS: { command: ComposeCommand; icon: string; label: Key }[] = [
	{ command: 'sameWidth', icon: 'ui-compose-same-width', label: 'compose.sameWidth' },
	{ command: 'sameHeight', icon: 'ui-compose-same-height', label: 'compose.sameHeight' },
	{ command: 'alignLeft', icon: 'ui-compose-align-left', label: 'compose.alignLeft' },
	{ command: 'alignCenter', icon: 'ui-compose-align-center', label: 'compose.alignCenter' },
	{ command: 'alignRight', icon: 'ui-compose-align-right', label: 'compose.alignRight' },
	{ command: 'alignTop', icon: 'ui-compose-align-top', label: 'compose.alignTop' },
	{ command: 'alignMiddle', icon: 'ui-compose-align-middle', label: 'compose.alignMiddle' },
	{ command: 'alignBottom', icon: 'ui-compose-align-bottom', label: 'compose.alignBottom' },
]

const BAR: CSSProperties = {
	position: 'absolute',
	display: 'flex',
	alignItems: 'center',
	gap: 2,
	padding: 4,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
	boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
	zIndex: 10,
	userSelect: 'none',
}

/** The thin line between the composition commands and the text size control. */
const DIVIDER: CSSProperties = {
	width: 1,
	alignSelf: 'stretch',
	margin: '2px 4px',
	background: '#d0d0d0',
}

/**
 * The composition palette (selection-composition, design D8; `groups`, design D6): eight icon
 * buttons above the bounding box of the selection, or below it when there is no room, in screen
 * pixels so that its size does not follow the zoom, and kept inside the board. With two or more
 * units it adds the one Group/Ungroup button, after the eight commands; with exactly one selected
 * group it shows that button alone. The button shows Ungroup for one selected group and Group
 * otherwise (`composition.ts`, design D4). It decides no other rule: every button sends one command
 * to the gateway and the core makes the one history entry. A press on a button keeps the focus on
 * the board, so that the keys of the board still work.
 */
export function CompositionPalette({
	session,
	t,
	onCommand,
	onGroup,
	onUngroup,
	onTextSize,
}: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
	const state = groupButton(session.units, session.groups)

	// Placed after each render from its measured size: above the selection, below when there is no
	// room, and inside the board.
	const place = useRef(() => {})
	place.current = () => {
		const bar = ref.current
		const board = bar?.parentElement
		if (!bar || !board) return
		const room = board.getBoundingClientRect()
		const { width, height } = bar.getBoundingClientRect()
		const roomAbove = anchor.y - GAP - MARGIN
		const roomBelow = room.height - (anchor.y + anchor.h + GAP) - MARGIN
		const above = roomAbove >= height || (roomBelow < height && roomAbove >= roomBelow)
		const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
		const top = above ? anchor.y - GAP - height : anchor.y + anchor.h + GAP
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
			aria-label={t('compose.toolbar')}
			data-testid="composition-palette"
			data-compose-ui=""
			style={BAR}
		>
			{session.units >= 2 &&
				COMMANDS.map(({ command, icon, label }) => (
					<IconButton
						key={command}
						label={t(label)}
						testId={`compose-${command}`}
						onMouseDown={keepFocus}
						onClick={() => onCommand(command)}
					>
						<UiIcon name={icon} />
					</IconButton>
				))}
			<IconButton
				label={t(state === 'ungroup' ? 'compose.ungroup' : 'compose.group')}
				testId={`compose-${state}`}
				onMouseDown={keepFocus}
				onClick={state === 'ungroup' ? onUngroup : onGroup}
				data-state={state}
			>
				<UiIcon name={`ui-compose-${state}`} />
			</IconButton>
			{session.textSize !== null && (
				<>
					<span aria-hidden="true" style={DIVIDER} />
					<TextSizeControl shown={session.textSize} t={t} onChange={onTextSize} />
				</>
			)}
		</div>
	)
}
