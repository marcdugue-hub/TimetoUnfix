import { type KeyboardEvent as ReactKeyboardEvent, useId, useLayoutEffect, useRef } from 'react'
import type { SlideInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { SlideRow } from './SlideRow'

export interface PresentationPanelProps {
	/** The id the Presentation button names in `aria-controls`. */
	id: string
	/** The panel is shown while the page says so (design D9). */
	open: boolean
	t: (key: Key) => string
	/** The slides of the presentation, in order (design D6). */
	slides: readonly SlideInfo[]
	/** Goes to a slide: its page and its frame in the view (design D7). */
	onGo: (slide: SlideInfo) => void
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
export function PresentationPanel({ id, open, t, slides, onGo, onClose }: PresentationPanelProps) {
	const headingId = useId()
	const closeButton = useRef<HTMLButtonElement>(null)
	const list = useRef<HTMLOListElement>(null)

	// Opening puts the focus on the first slide, or on the close button when there is none (D8).
	useLayoutEffect(() => {
		if (!open) return
		const first = list.current?.querySelector<HTMLElement>('[data-testid="slide-row"]')
		;(first ?? closeButton.current)?.focus()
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
			{slides.length === 0 ? (
				<p className="presentation-empty" data-testid="presentation-empty">
					{t('presentation.empty')}
				</p>
			) : (
				<ol
					ref={list}
					className="slide-list"
					data-testid="slide-list"
					aria-label={t('presentation.slides')}
				>
					{slides.map((slide, i) => (
						<SlideRow key={slide.id} slide={slide} number={i + 1} onGo={onGo} />
					))}
				</ol>
			)}
		</section>
	)
}
