import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { PageInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { UiIcon } from '../IconButton'
import { useTooltip } from '../Tooltip'
import { listMaxWidth } from './width'

interface Props {
	t: (key: Key) => string
	pages: readonly PageInfo[]
	currentPage: string
	/** Switches to a page (not an undo step); the list stays open. */
	onSwitch: (id: string) => void
	/** Creates a page with its default name; it becomes the current page. */
	onCreate: () => void
}

/** Where the list is drawn, in window coordinates: under the control and inside the window. */
interface Place {
	left: number
	top: number
	maxHeight: number
	maxWidth: number
}

/** The margin the list keeps from the edges of the window. */
const MARGIN = 12

/**
 * The page control at the top left of the board (change `pages-ui`, spec `pages`, design D1, D2,
 * D4): a compact button that shows the name of the current page and a chevron, with the full name
 * in its tooltip, and the list of the pages it opens. It takes types only from the core package;
 * `BoardPage` gives it the pages that the gateway publishes and the callbacks that reach the
 * gateway.
 */
export function PageControl({ t, pages, currentPage, onSwitch, onCreate }: Props) {
	const name = pages.find((p) => p.id === currentPage)?.name ?? ''
	const { handlers, tooltip } = useTooltip(name)
	const listId = useId()
	const [open, setOpen] = useState(false)
	const [place, setPlace] = useState<Place | null>(null)
	const root = useRef<HTMLDivElement>(null)
	const control = useRef<HTMLButtonElement>(null)
	const popover = useRef<HTMLDivElement>(null)

	/** Closes the list; with `refocus`, the focus goes back to the control. */
	const close = useCallback((refocus: boolean) => {
		setOpen(false)
		if (refocus) control.current?.focus()
	}, [])

	// A press outside the control and the list closes the list, and then acts as it would with the
	// list closed (the event is not stopped), like the settings panel of the Display group.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (e.target instanceof Node && root.current?.contains(e.target)) return
			close(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open, close])

	// The list opens under the control and stays inside the window: as wide as it needs up to
	// 320 px, shifted left when the window is narrow, and scrolled when the window is short.
	useLayoutEffect(() => {
		if (!open) return
		const measure = () => {
			const box = control.current?.getBoundingClientRect()
			if (!box) return
			const width = window.innerWidth
			const maxWidth = listMaxWidth(width)
			const own = Math.min(popover.current?.getBoundingClientRect().width ?? 0, maxWidth)
			const left = Math.max(MARGIN, Math.min(box.left, width - MARGIN - own))
			const top = box.bottom + 4
			setPlace({ left, top, maxWidth, maxHeight: Math.max(0, window.innerHeight - top - MARGIN) })
		}
		measure()
		window.addEventListener('resize', measure)
		return () => window.removeEventListener('resize', measure)
	}, [open])

	return (
		// The wrapper only listens: Escape closes the list wherever the focus is in it or on the control.
		// biome-ignore lint/a11y/noStaticElementInteractions: the controls inside are the interactive elements
		<div
			ref={root}
			className="page-control-root"
			onKeyDown={(e) => {
				if (e.key !== 'Escape' || !open) return
				e.preventDefault()
				e.stopPropagation()
				close(true)
			}}
		>
			<button
				ref={control}
				type="button"
				className="page-control"
				data-testid="page-control"
				data-page-control=""
				aria-label={t('pages.control').replace('{name}', name)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				onClick={() => setOpen((o) => !o)}
				{...handlers}
			>
				<span className="page-control-name">{name}</span>
				<UiIcon name="ui-chevron-down" size={16} />
			</button>
			{tooltip}
			{open && (
				<div
					ref={popover}
					className="page-popover"
					data-page-list=""
					style={
						place
							? { left: place.left, top: place.top, maxWidth: place.maxWidth }
							: { visibility: 'hidden' }
					}
				>
					<div
						id={listId}
						role="menu"
						aria-label={t('pages.list')}
						data-testid="page-list"
						className="page-list"
						style={place ? { maxHeight: place.maxHeight } : undefined}
					>
						{pages.map((p) => (
							<div
								key={p.id}
								role="none"
								data-testid="page-line"
								className="page-line"
								data-current={p.id === currentPage ? '' : undefined}
							>
								<button
									type="button"
									role="menuitemradio"
									aria-checked={p.id === currentPage}
									className="page-row"
									tabIndex={-1}
									onClick={() => {
										if (p.id !== currentPage) onSwitch(p.id)
									}}
								>
									<span className="page-row-name">{p.name}</span>
								</button>
								<button
									type="button"
									role="menuitem"
									data-testid="page-actions"
									className="page-actions"
									aria-label={t('pages.actions').replace('{name}', p.name)}
									aria-haspopup="menu"
									aria-expanded={false}
									tabIndex={-1}
								>
									<UiIcon name="ui-ellipsis" size={16} />
								</button>
							</div>
						))}
						<button
							type="button"
							role="menuitem"
							data-testid="page-create"
							className="page-create"
							tabIndex={-1}
							onClick={onCreate}
						>
							<UiIcon name="ui-badge-plus" size={16} />
							<span>{t('pages.create')}</span>
						</button>
					</div>
				</div>
			)}
		</div>
	)
}
