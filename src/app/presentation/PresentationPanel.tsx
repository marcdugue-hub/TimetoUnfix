import {
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { SlideInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import type { Transition } from '../board/gateway'
import { dropIndex } from './drag'
import { PresentButton } from './PresentButton'
import { type SlidePart, SlideRow } from './SlideRow'

/** The distance a pressed row must move vertically before it is dragged, in pixels (as pages). */
const DRAG_THRESHOLD = 4

/** A press on a row that may become a drag (design D8). */
interface Drag {
	id: string
	from: number
	startY: number
	pointerId: number
	phase: 'pressed' | 'dragging' | 'cancelled'
	index: number
}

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
	/** Moves the slide `id` to `index` of the sequence (design D3). */
	onReorder: (id: string, index: number) => void
	/** Renames the frame of the slide `id` (design D8). */
	onRenameSlide: (id: string, name: string) => void
	/** The transition of the document, and its choice (design D5). */
	transition: Transition
	onTransition: (transition: Transition) => void
	/** Starts the presentation (design D12): `presentation-mode` fills it. */
	onPresent: () => void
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
export function PresentationPanel({
	id,
	open,
	t,
	slides,
	onGo,
	onReorder,
	onRenameSlide,
	transition,
	onTransition,
	onPresent,
	onClose,
}: PresentationPanelProps) {
	const headingId = useId()
	const transitionId = useId()
	const closeButton = useRef<HTMLButtonElement>(null)
	const list = useRef<HTMLOListElement>(null)
	// After a reorder sent from the panel: the slide that moved and the control that keeps the
	// focus, and the text of the live region (design D8).
	const moved = useRef<{ id: string; part: SlidePart } | null>(null)
	const [announcement, setAnnouncement] = useState('')

	// The drag of a row: the press in a ref, the drop line in state. A drag swallows the click
	// that follows, so that it never goes to the slide.
	const drag = useRef<Drag | null>(null)
	const [dropLine, setDropLine] = useState<number | null>(null)
	const swallowClick = useRef(false)

	const go = useCallback(
		(slide: SlideInfo) => {
			if (!swallowClick.current) onGo(slide)
		},
		[onGo],
	)

	// The slide whose name is a rename field, and the row that takes the focus once it closes.
	const [renaming, setRenaming] = useState<string | null>(null)
	const focusRow = useRef<string | null>(null)

	const rename = useCallback(
		(slide: SlideInfo, goFirst: boolean) => {
			// The Rename button goes to the slide first, so that its frame is on the current page.
			if (goFirst) onGo(slide)
			setRenaming(slide.id)
		},
		[onGo],
	)

	const renamed = useCallback(
		(slide: SlideInfo, value: string | null) => {
			focusRow.current = slide.id
			setRenaming(null)
			if (value !== null) onRenameSlide(slide.id, value)
		},
		[onRenameSlide],
	)

	// Once the field closes, the row of the slide takes the focus.
	useLayoutEffect(() => {
		const id = focusRow.current
		if (renaming !== null || id === null) return
		focusRow.current = null
		list.current?.querySelector<HTMLElement>(`[data-slide="${CSS.escape(id)}"]`)?.focus()
	}, [renaming])

	const move = useCallback(
		(slide: SlideInfo, index: number, part: SlidePart) => {
			moved.current = { id: slide.id, part }
			onReorder(slide.id, index)
		},
		[onReorder],
	)

	// The next list after a reorder: the moved slide keeps the focus on the same control, and the
	// live region says where it went.
	useLayoutEffect(() => {
		const target = moved.current
		if (!target) return
		const position = slides.findIndex((s) => s.id === target.id)
		if (position < 0) return
		moved.current = null
		const row = list.current?.querySelector<HTMLElement>(`[data-slide="${CSS.escape(target.id)}"]`)
		const control =
			target.part === 'row'
				? row
				: row?.querySelector<HTMLElement>(`[data-testid="slide-${target.part}"]`)
		if (control && document.activeElement !== control) control.focus()
		setAnnouncement(
			t('presentation.moved')
				.replace('{name}', slides[position]?.name ?? '')
				.replace('{position}', String(position + 1))
				.replace('{count}', String(slides.length)),
		)
	}, [slides, t])

	// Opening puts the focus on the first slide, or on the close button when there is none (D8).
	useLayoutEffect(() => {
		if (!open) return
		const first = list.current?.querySelector<HTMLElement>('[data-testid="slide-row"]')
		;(first ?? closeButton.current)?.focus()
	}, [open])

	/** The rows of the list, in order. */
	const rows = () => [
		...(list.current?.querySelectorAll<HTMLElement>('[data-testid="slide-row"]') ?? []),
	]

	/** Ends a drag; a drag that started swallows the click that follows. */
	const endDrag = (cancelled: boolean) => {
		const current = drag.current
		if (!current) return
		if (current.phase !== 'pressed') {
			swallowClick.current = true
			window.setTimeout(() => {
				swallowClick.current = false
			}, 0)
		}
		if (cancelled && current.phase === 'dragging') {
			drag.current = { ...current, phase: 'cancelled' }
			list.current?.releasePointerCapture?.(current.pointerId)
		} else drag.current = null
		setDropLine(null)
	}

	/** Where the drop line is drawn for the index `index`, in pixels from the top of the list. */
	const lineAt = (from: number, index: number): number => {
		const element = list.current
		if (!element) return 0
		const others = rows().filter((_, i) => i !== from)
		const top = element.getBoundingClientRect().top - element.scrollTop
		const before = others[index]
		const box =
			before?.getBoundingClientRect() ?? others[others.length - 1]?.getBoundingClientRect()
		if (!box) return 0
		return (before ? box.top : box.bottom) - top
	}

	const onPointerDown = (event: ReactPointerEvent<HTMLOListElement>) => {
		if (event.button !== 0) return
		const target = event.target as Element
		if (target.closest('button, input')) return
		const row = target.closest<HTMLElement>('[data-testid="slide-row"]')
		const from = row ? rows().indexOf(row) : -1
		const slide = slides[from]
		if (!slide) return
		drag.current = {
			id: slide.id,
			from,
			startY: event.clientY,
			pointerId: event.pointerId,
			phase: 'pressed',
			index: from,
		}
	}

	const onPointerMove = (event: ReactPointerEvent<HTMLOListElement>) => {
		const current = drag.current
		if (!current || current.phase === 'cancelled') return
		if (current.phase === 'pressed') {
			if (Math.abs(event.clientY - current.startY) <= DRAG_THRESHOLD) return
			current.phase = 'dragging'
			event.currentTarget.setPointerCapture(event.pointerId)
		}
		const middles = rows().map((row) => {
			const box = row.getBoundingClientRect()
			return box.top + box.height / 2
		})
		current.index = dropIndex(middles, event.clientY, current.from)
		setDropLine(lineAt(current.from, current.index))
	}

	const onPointerUp = () => {
		const current = drag.current
		if (current?.phase === 'dragging' && current.index !== current.from) {
			const slide = slides[current.from]
			if (slide) move(slide, current.index, 'row')
		}
		endDrag(false)
	}

	/**
	 * Escape cancels a running drag; otherwise, with the focus inside the panel, it closes the
	 * panel. Either way the board does not see it (design D9).
	 */
	const onKey = (event: ReactKeyboardEvent<HTMLElement>) => {
		if (event.key !== 'Escape') return
		event.preventDefault()
		event.stopPropagation()
		if (drag.current?.phase === 'dragging') {
			endDrag(true)
			return
		}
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
			<div className="presentation-controls">
				<PresentButton
					label={t('presentation.present')}
					disabledReason={slides.length === 0 ? t('presentation.presentEmpty') : null}
					onPresent={onPresent}
				/>
				{/* Two native radios: the arrows move between them and check, as a radio group does. */}
				<div
					role="radiogroup"
					aria-labelledby={transitionId}
					className="presentation-transition"
					data-testid="presentation-transition"
				>
					<span id={transitionId} className="presentation-label">
						{t('presentation.transition')}
					</span>
					{(['animated', 'cut'] as const).map((value) => (
						<label key={value} className="presentation-radio">
							<input
								type="radio"
								name={transitionId}
								value={value}
								data-testid={`transition-${value}`}
								checked={transition === value}
								onChange={() => onTransition(value)}
							/>
							{t(value === 'cut' ? 'presentation.cut' : 'presentation.animated')}
						</label>
					))}
				</div>
			</div>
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
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={onPointerUp}
					onPointerCancel={() => endDrag(false)}
				>
					{slides.map((slide, i) => (
						<SlideRow
							key={slide.id}
							slide={slide}
							number={i + 1}
							count={slides.length}
							t={t}
							onGo={go}
							onMove={move}
							renaming={renaming === slide.id}
							onRename={rename}
							onRenamed={renamed}
						/>
					))}
					{dropLine !== null && (
						<li
							aria-hidden="true"
							className="slide-drop-line"
							data-testid="slide-drop-line"
							style={{ top: dropLine - 1 }}
						/>
					)}
				</ol>
			)}
			<div className="visually-hidden" data-testid="presentation-live" aria-live="polite">
				{announcement}
			</div>
		</section>
	)
}
