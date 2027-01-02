import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../i18n'
import type { LockBarSession } from './board/gateway'
import { LockButton } from './LockButton'
import { BAR } from './ShapeStyleToolbar'
import { placeStyleBar } from './styleBarPlacement'
import { clearOfZoomCluster } from './zoom'

interface Props {
	session: LockBarSession
	t: (key: Key) => string
	/** The lock button: locks the selection, or unlocks it when it is locked. */
	onLock: () => void
}

/**
 * The lock bar (change `lock-button-placement`, design D2 and D3): a floating bar holding the lock
 * button alone, shown for a locked selection in place of its formatting bars. It is placed like the
 * shape style bar, clear of the composition palette shown for the same selection.
 */
export function LockBar({ session, t, onLock }: Props) {
	const { anchor } = session
	const ref = useRef<HTMLDivElement>(null)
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
	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('lock.toolbar')}
			data-testid="lock-toolbar"
			style={BAR}
		>
			<LockButton locked={session.locked} onLock={onLock} t={t} divider={false} />
		</div>
	)
}
