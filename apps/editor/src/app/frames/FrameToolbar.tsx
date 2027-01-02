import { useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'
import { IconButton, UiIcon } from '../IconButton'
import { LockButton } from '../LockButton'
import { BAR } from '../ShapeStyleToolbar'
import { placeStyleBar } from '../styleBarPlacement'

/** The selection bar of a frame (spec `frames`, design D13): where it is anchored, on the screen. */
export interface FrameSession {
	id: string
	anchor: { x: number; y: number; w: number; h: number }
}

interface Props {
	session: FrameSession
	t: (key: Key) => string
	onExport: (id: string) => void
	/** The lock button that ends the bar (change `lock-button-placement`). */
	onLock: () => void
}

/**
 * The selection bar of a frame (spec `frames`, "The selection bar of a frame offers its export"):
 * one icon button, Export frame, with the pictogram of the Export button of the top bar, which
 * opens the Export dialog on the Frame scope and that frame.
 */
export function FrameToolbar({ session, t, onExport, onLock }: Props) {
	const ref = useRef<HTMLDivElement>(null)
	useLayoutEffect(() => {
		const bar = ref.current
		const board = bar?.parentElement
		if (!bar || !board) return
		const room = board.getBoundingClientRect()
		const { width, height } = bar.getBoundingClientRect()
		const at = placeStyleBar(session.anchor, { w: width, h: height }, room)
		bar.style.left = `${at.x}px`
		bar.style.top = `${at.y}px`
	})
	return (
		<div
			ref={ref}
			role="toolbar"
			aria-label={t('frame.bar')}
			data-testid="frame-toolbar"
			style={BAR}
		>
			<IconButton
				label={t('frame.export')}
				testId="frame-export"
				onClick={() => onExport(session.id)}
			>
				<UiIcon name="ui-export" />
			</IconButton>
			<LockButton locked={false} onLock={onLock} t={t} />
		</div>
	)
}
