import { type KeyboardEvent as ReactKeyboardEvent, useId, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

export interface PresentationPanelProps {
	/** The id the Presentation button names in `aria-controls`. */
	id: string
	/** The panel is shown while the page says so (design D9). */
	open: boolean
	t: (key: Key) => string
	/** Closes the panel: by its close button or Escape inside it, which focus the Presentation button. */
	onClose: () => void
}

/**
 * The Presentation panel (spec `presentation`, change `presentation-sequence`, design D8): a
 * workspace region docked on the right of the board, under the top bar and above the zoom
 * controls. It is not a dialog: it makes nothing inert and traps no focus, so the board keeps its
 * pointer, its keys and its clipboard while it is open. A modal dialog of the page makes it inert
 * with the rest of the page and leaves it open.
 */
export function PresentationPanel({ id, open, t, onClose }: PresentationPanelProps) {
	const headingId = useId()
	const closeButton = useRef<HTMLButtonElement>(null)

	// Opening puts the focus in the panel (design D8).
	useLayoutEffect(() => {
		if (open) closeButton.current?.focus()
	}, [open])

	/** Escape with the focus inside the panel closes it and is not seen by the board (design D9). */
	const onKey = (event: ReactKeyboardEvent<HTMLElement>) => {
		if (event.key !== 'Escape') return
		event.preventDefault()
		event.stopPropagation()
		onClose()
	}

	return (
		<section
			id={id}
			className="presentation-panel"
			data-testid="presentation-panel"
			aria-labelledby={headingId}
			hidden={!open}
			onKeyDown={onKey}
		>
			<header className="presentation-header">
				<h2 id={headingId} className="presentation-title">
					{t('presentation.title')}
				</h2>
				<button
					ref={closeButton}
					type="button"
					className="help-close"
					data-testid="presentation-close"
					aria-label={t('presentation.close')}
					onClick={onClose}
				>
					×
				</button>
			</header>
		</section>
	)
}
