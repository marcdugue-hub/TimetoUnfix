import {
	type ButtonHTMLAttributes,
	type CSSProperties,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { DocumentColor, PageInfo, ToolColumn, ToolFamily } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { UiIcon } from '../IconButton'
import { useTooltip } from '../Tooltip'
import { ActionsMenu } from './ActionsMenu'
import { type BackgroundChoice, BackgroundDialog } from './BackgroundDialog'
import { PAGE_COLORS } from './colors'
import { DeletePageDialog } from './DeletePageDialog'
import {
	canDelete,
	canMoveDown,
	canMoveUp,
	dropIndex,
	dropSlot,
	type ListFocus,
	listKey,
	openFocus,
	type PageAction,
} from './navigation'
import { RenameField } from './RenameField'
import { ToolsDialog } from './ToolsDialog'
import { controlMaxWidth, listMaxWidth } from './width'

interface Props {
	t: (key: Key) => string
	pages: readonly PageInfo[]
	currentPage: string
	/** Switches to a page (not an undo step); the list stays open. */
	onSwitch: (id: string) => void
	/** Creates a page with its default name; it becomes the current page. */
	onCreate: () => void
	/** Renames a page; the core cleans the name (an empty name gives the default one). */
	onRename: (id: string, name: string) => void
	/** Duplicates a page under the name given; the copy becomes the current page. */
	onDuplicate: (id: string, name: string) => void
	/** Deletes a page (one undo step); the core chooses the page that becomes current. */
	onDelete: (id: string) => void
	/** Does a page hold any shape? A page that does asks for a confirmation before it is deleted. */
	holdsShapes: (id: string) => boolean
	/** Moves a page to an index of the list (one undo step). */
	onReorder: (id: string, index: number) => void
	/** The filled slots of the document colors, which the background dialog offers. */
	documentColors: readonly DocumentColor[]
	/** Sets the background of a page (one undo step, none when it already has it). */
	onBackground: (id: string, choice: BackgroundChoice) => void
	/**
	 * Shows or hides a family in a column of the tool set of a page (change `page-tool-sets`): one
	 * undo step, none when it changes nothing.
	 */
	onPageTools: (id: string, column: ToolColumn, family: ToolFamily, shown: boolean) => void
	/**
	 * The page operations are offered (create, rename, duplicate, background, delete, reorder):
	 * false for a guest or a reader of an online board (change `guest-links`, design D7).
	 */
	pageOps?: boolean
	/**
	 * Makes a personal template of a page (change `personal-page-templates`, design D13): given only
	 * on a page joined to an online board by a signed-in owner; its menu then offers Export as
	 * template.
	 */
	onExportTemplate?: (id: string) => void
}

/** The distance a pressed row must move vertically before it is dragged, in pixels. */
const DRAG_THRESHOLD = 4

/** A press on a page row that may become a drag (design D5). */
interface Drag {
	id: string
	from: number
	startY: number
	pointerId: number
	phase: 'pressed' | 'dragging' | 'cancelled'
	slot: number
}

/** The token of `focusAfter` that names the row of the current page, whichever it is then. */
const CURRENT_ROW = '\u0000current'

/** Where the list is drawn, in window coordinates: under the control and inside the window. */
interface Place {
	left: number
	top: number
	maxHeight: number
	maxWidth: number
}

/** The colors of `colors.ts` (checked against WCAG AA), as the CSS variables of `ui.css`. */
const COLOR_VARIABLES = {
	'--page-text': PAGE_COLORS.text,
	'--page-background': PAGE_COLORS.background,
	'--page-hover': PAGE_COLORS.hover,
	'--page-current': PAGE_COLORS.current,
	'--page-focus': PAGE_COLORS.focus,
	'--page-icon': PAGE_COLORS.icon,
	'--page-disabled': PAGE_COLORS.disabled,
} as CSSProperties

/** The margin the list keeps from the edges of the window. */
const MARGIN = 12

/**
 * The page control at the top left of the board (change `pages-ui`, spec `pages`, design D1, D2,
 * D4): a compact button that shows the name of the current page and a chevron, with the full name
 * in its tooltip, and the list of the pages it opens. It takes types only from the core package;
 * `BoardPage` gives it the pages that the gateway publishes and the callbacks that reach the
 * gateway.
 */
export function PageControl({
	t,
	pages,
	currentPage,
	onSwitch,
	onCreate,
	onRename,
	onDuplicate,
	onDelete,
	holdsShapes,
	onReorder,
	documentColors,
	onBackground,
	onPageTools,
	pageOps = true,
	onExportTemplate,
}: Props) {
	const name = pages.find((p) => p.id === currentPage)?.name ?? ''
	const { handlers, tooltip } = useTooltip(name)
	const listId = useId()
	const [open, setOpen] = useState(false)
	const [place, setPlace] = useState<Place | null>(null)
	const root = useRef<HTMLDivElement>(null)
	const control = useRef<HTMLButtonElement>(null)
	const popover = useRef<HTMLDivElement>(null)
	// The page whose menu of actions is open, and the "..." buttons by page id, its anchors.
	const [actionsFor, setActionsFor] = useState<string | null>(null)
	const actionButtons = useRef(new Map<string, HTMLButtonElement>())
	const actionsMenu = useRef<HTMLDivElement>(null)
	// The rows by page id, so that the focus can be put back on a row after a command.
	const rows = useRef(new Map<string, HTMLButtonElement>())
	const focusAfter = useRef<string | null>(null)
	// The page being renamed, and its field: a press outside validates it before the list closes.
	const [renaming, setRenaming] = useState<string | null>(null)
	const renameField = useRef<HTMLInputElement>(null)

	// The drag of a row: the press in a ref, what the list shows (the dragged row, the drop slot) in
	// state. A drag that started swallows the click that follows, so that it never switches page.
	const drag = useRef<Drag | null>(null)
	const [dragShown, setDragShown] = useState<{ id: string; slot: number } | null>(null)
	const swallowClick = useRef(false)
	const list = useRef<HTMLDivElement>(null)

	/** Ends a drag: the row goes back to its place, and the click that follows does nothing. */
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
			rows.current.get(current.id)?.releasePointerCapture?.(current.pointerId)
		} else drag.current = null
		setDragShown(null)
	}

	/** The slot between the rows that a pointer at `y` designates (client coordinates). */
	const slotAt = (y: number) => {
		const lines = list.current?.querySelectorAll('[data-testid="page-line"]') ?? []
		return dropSlot(
			y,
			[...lines].map((line) => line.getBoundingClientRect()),
		)
	}

	// The page whose deletion waits for a confirmation.
	const [confirming, setConfirming] = useState<string | null>(null)
	// The page whose background dialog is open (change `page-background`).
	const [background, setBackground] = useState<string | null>(null)
	// The page whose Tools dialog is open (change `page-tool-sets`).
	const [tools, setTools] = useState<string | null>(null)

	// The focus the list takes once it is rendered: the row of the current page, or the create row.
	const openingFocus = useRef<ListFocus | null>(null)

	/** The element of the list at a focus position, or `null`. */
	const elementAt = (focus: ListFocus): HTMLElement | null => {
		const selector =
			focus.part === 'actions'
				? `[data-row="${focus.row}"][data-part="actions"]`
				: `[data-row="${focus.row}"]:not([data-part])`
		return list.current?.querySelector<HTMLElement>(selector) ?? null
	}

	/** Where the focus is in the list, read from the focused element, or `null` outside it. */
	const focusNow = (): ListFocus | null => {
		const active = document.activeElement
		if (!(active instanceof HTMLElement) || !list.current?.contains(active)) return null
		const row = Number(active.dataset.row)
		if (!Number.isInteger(row)) return null
		return { row, part: active.dataset.part === 'actions' ? 'actions' : 'row' }
	}

	/** Without the page operations, a focus on the create row goes to the last page. */
	const rowsOnly = (focus: ListFocus | null): ListFocus | null =>
		!pageOps && focus && focus.row >= pages.length
			? { row: Math.max(0, pages.length - 1), part: 'row' }
			: focus

	/** Opens the list with the focus on a row (design D4). */
	const openWith = (focus: ListFocus | null) => {
		openingFocus.current = focus
		setOpen(true)
	}

	useEffect(() => {
		const focus = openingFocus.current
		if (!open || focus === null) return
		const element = elementAt(focus)
		if (!element) return
		// The list is hidden until it is placed: the focus is taken once it can be.
		element.focus()
		if (document.activeElement === element) openingFocus.current = null
	})

	// After a command the focus goes to the row it names, once the rows are rendered again.
	useEffect(() => {
		const id = focusAfter.current === CURRENT_ROW ? currentPage : focusAfter.current
		if (id === null) return
		const row = rows.current.get(id)
		if (!row) return
		focusAfter.current = null
		row.focus()
	})

	/** Ends a rename: Enter and a press outside validate (`value`), Escape cancels (`null`). */
	const endRename = useCallback(
		(value: string | null, refocus: boolean) => {
			const id = renaming
			if (id === null) return
			setRenaming(null)
			const page = pages.find((p) => p.id === id)
			if (value !== null && page && value !== page.name) onRename(id, value)
			if (refocus) focusAfter.current = id
		},
		[renaming, pages, onRename],
	)

	/** Closes the list; with `refocus`, the focus goes back to the control. */
	const close = useCallback((refocus: boolean) => {
		setOpen(false)
		setActionsFor(null)
		if (refocus) control.current?.focus()
	}, [])

	/** Closes the menu of actions; with `refocus`, the focus goes back to its "..." button. */
	const closeActions = useCallback(
		(refocus: boolean) => {
			if (refocus && actionsFor) actionButtons.current.get(actionsFor)?.focus()
			setActionsFor(null)
		},
		[actionsFor],
	)

	// A press outside the control and the list closes the list, and then acts as it would with the
	// list closed (the event is not stopped), like the settings panel of the Display group. A press
	// outside the menu of actions closes it; a press on its own "..." button is left to that button.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			const target = e.target instanceof Node ? e.target : null
			if (renaming && renameField.current && !renameField.current.contains(target))
				endRename(renameField.current.value, false)
			if (actionsFor) {
				const owner = actionButtons.current.get(actionsFor)
				if (!actionsMenu.current?.contains(target) && !owner?.contains(target)) setActionsFor(null)
			}
			if (target && root.current?.contains(target)) return
			close(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open, close, actionsFor, renaming, endRename])

	// The control is at most 200 px wide and 12 px inside each side of the board area (width.ts).
	const [controlMax, setControlMax] = useState(200)
	useLayoutEffect(() => {
		const area = root.current?.parentElement
		if (!area) return
		const measure = () => setControlMax(controlMaxWidth(area.getBoundingClientRect().width))
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(area)
		return () => observer.disconnect()
	}, [])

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

	const actionsPage = actionsFor ? (pages.find((p) => p.id === actionsFor) ?? null) : null

	/** An action of the menu of actions, for its page; the menu closes, the list stays open. */
	const act = (action: PageAction, id: string) => {
		setActionsFor(null)
		const page = pages.find((p) => p.id === id)
		if (!page) return
		if (action === 'rename') setRenaming(id)
		else if (action === 'background') setBackground(id)
		else if (action === 'tools') setTools(id)
		else if (action === 'exportTemplate') onExportTemplate?.(id)
		else if (action === 'duplicate')
			onDuplicate(id, t('pages.copyName').replace('{name}', page.name))
		else if (action === 'moveUp' && canMoveUp(pages, id)) {
			onReorder(id, pages.indexOf(page) - 1)
			focusAfter.current = id
		} else if (action === 'moveDown' && canMoveDown(pages, id)) {
			onReorder(id, pages.indexOf(page) + 1)
			focusAfter.current = id
		} else if (action === 'delete' && canDelete(pages)) {
			if (holdsShapes(id)) setConfirming(id)
			else {
				onDelete(id)
				focusAfter.current = CURRENT_ROW
			}
		}
	}

	const backgroundPage = background ? (pages.find((p) => p.id === background) ?? null) : null
	const endBackground = useCallback(() => {
		// After the dialog the focus is on the row of its page, the list still open.
		focusAfter.current = background
		setBackground(null)
	}, [background])

	const toolsPage = tools ? (pages.find((p) => p.id === tools) ?? null) : null
	const endTools = useCallback(() => {
		// After the dialog the focus is on the row of its page, the list still open.
		focusAfter.current = tools
		setTools(null)
	}, [tools])

	const confirmingName = confirming ? (pages.find((p) => p.id === confirming)?.name ?? null) : null
	const endConfirm = useCallback(() => {
		setConfirming(null)
		focusAfter.current = CURRENT_ROW
	}, [])

	return (
		// The wrapper only listens: Escape closes the list wherever the focus is in it or on the control.
		// biome-ignore lint/a11y/noStaticElementInteractions: the controls inside are the interactive elements
		<div
			ref={root}
			className="page-control-root"
			style={COLOR_VARIABLES}
			onKeyDown={(e) => {
				// Tab closes the list, after the focus has moved on.
				if (e.key === 'Tab' && open) {
					window.setTimeout(() => close(false), 0)
					return
				}
				if (e.key !== 'Escape' || !open) return
				e.preventDefault()
				e.stopPropagation()
				// Escape cancels a drag first, then closes the menu of actions, then the list.
				if (drag.current?.phase === 'dragging') {
					endDrag(true)
					return
				}
				if (actionsFor) closeActions(true)
				else close(true)
			}}
		>
			<button
				ref={control}
				type="button"
				className="page-control"
				data-testid="page-control"
				data-page-control=""
				style={{ maxWidth: controlMax }}
				aria-label={t('pages.control').replace('{name}', name)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				// A press, Enter or Space opens the list on the current page, and closes it when open.
				onClick={() =>
					open ? close(false) : openWith(rowsOnly(openFocus('Enter', pages, currentPage)))
				}
				// The arrows open it too: down on the current page, up on the create row.
				onKeyDown={(e) => {
					if (open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
					e.preventDefault()
					e.stopPropagation()
					openWith(rowsOnly(openFocus(e.key, pages, currentPage)))
				}}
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
						ref={list}
						// The arrows, Home and End move the focus among the rows (`navigation.ts`).
						onKeyDown={(e) => {
							const from = focusNow()
							if (!from) return
							// Without the page operations the rows are the pages alone: no create row, no
							// "..." button.
							const to = pageOps
								? listKey(from, e.key, pages.length)
								: listKey(from, e.key, pages.length - 1)
							if (!to || (!pageOps && to.part === 'actions')) return
							e.preventDefault()
							e.stopPropagation()
							elementAt(to)?.focus()
						}}
						data-testid="page-list"
						className="page-list"
						style={place ? { maxHeight: place.maxHeight } : undefined}
					>
						{pages.map((p, index) => (
							<div
								key={p.id}
								role="none"
								data-testid="page-line"
								className="page-line"
								data-current={p.id === currentPage ? '' : undefined}
								data-dragging={dragShown?.id === p.id ? '' : undefined}
								data-drop={
									dragShown?.slot === index
										? 'before'
										: dragShown?.slot === pages.length && index === pages.length - 1
											? 'after'
											: undefined
								}
							>
								{renaming === p.id ? (
									<RenameField
										ref={renameField}
										label={t('pages.nameField')}
										initial={p.name}
										onDone={(value) => endRename(value, true)}
									/>
								) : (
									<PageRow
										name={p.name}
										buttonRef={(el) => {
											if (el) rows.current.set(p.id, el)
											else rows.current.delete(p.id)
										}}
										data-row={index}
										checked={p.id === currentPage}
										onClick={() => {
											if (swallowClick.current) return
											if (p.id !== currentPage) onSwitch(p.id)
										}}
										onDoubleClick={() => {
											if (pageOps) setRenaming(p.id)
										}}
										onPointerDown={(e) => {
											if (e.button !== 0 || !pageOps) return
											drag.current = {
												id: p.id,
												from: index,
												startY: e.clientY,
												pointerId: e.pointerId,
												phase: 'pressed',
												slot: index,
											}
										}}
										onPointerMove={(e) => {
											const current = drag.current
											if (!current || current.id !== p.id || current.phase === 'cancelled') return
											if (current.phase === 'pressed') {
												if (Math.abs(e.clientY - current.startY) <= DRAG_THRESHOLD) return
												current.phase = 'dragging'
												e.currentTarget.setPointerCapture(e.pointerId)
											}
											current.slot = slotAt(e.clientY)
											setDragShown({ id: current.id, slot: current.slot })
										}}
										onPointerUp={() => {
											const current = drag.current
											if (current?.phase === 'dragging') {
												const target = dropIndex(current.from, current.slot)
												if (target !== null) {
													onReorder(current.id, target)
													focusAfter.current = current.id
												}
											}
											endDrag(false)
										}}
										onPointerCancel={() => endDrag(false)}
									/>
								)}
								{pageOps && (
									<button
										type="button"
										role="menuitem"
										ref={(el) => {
											if (el) actionButtons.current.set(p.id, el)
											else actionButtons.current.delete(p.id)
										}}
										data-testid="page-actions"
										data-row={index}
										data-part="actions"
										className="page-actions"
										aria-label={t('pages.actions').replace('{name}', p.name)}
										aria-haspopup="menu"
										aria-expanded={actionsFor === p.id}
										tabIndex={-1}
										onClick={() => setActionsFor((id) => (id === p.id ? null : p.id))}
										// The down arrow opens the menu of actions too, as Enter and Space do.
										onKeyDown={(e) => {
											if (e.key !== 'ArrowDown' || actionsFor === p.id) return
											e.preventDefault()
											e.stopPropagation()
											setActionsFor(p.id)
										}}
									>
										<UiIcon name="ui-ellipsis" size={16} />
									</button>
								)}
							</div>
						))}
						{pageOps && (
							<button
								type="button"
								role="menuitem"
								data-testid="page-create"
								data-row={pages.length}
								className="page-create"
								tabIndex={-1}
								onClick={onCreate}
							>
								<UiIcon name="ui-badge-plus" size={16} />
								<span>{t('pages.create')}</span>
							</button>
						)}
					</div>
					{actionsPage && (
						<div ref={actionsMenu} role="none">
							<ActionsMenu
								key={actionsPage.id}
								t={t}
								pages={pages}
								page={actionsPage}
								anchor={actionButtons.current.get(actionsPage.id) ?? null}
								onAction={(action) => act(action, actionsPage.id)}
								exportTemplate={onExportTemplate !== undefined}
							/>
						</div>
					)}
				</div>
			)}
			<BackgroundDialog
				t={t}
				page={backgroundPage}
				documentColors={documentColors}
				onChoose={(choice) => {
					if (background) onBackground(background, choice)
				}}
				onClose={endBackground}
			/>
			<ToolsDialog
				t={t}
				page={toolsPage}
				onSet={(column, family, shown) => {
					if (tools) onPageTools(tools, column, family, shown)
				}}
				onClose={endTools}
			/>
			<DeletePageDialog
				t={t}
				name={confirmingName}
				onConfirm={() => {
					if (confirming) onDelete(confirming)
				}}
				onClose={endConfirm}
			/>
		</div>
	)
}

interface PageRowProps
	extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className' | 'type'> {
	name: string
	checked: boolean
	buttonRef: (el: HTMLButtonElement | null) => void
}

/**
 * The row of a page in the list: a menu item radio named by the page, its name cut with an
 * ellipsis when it does not fit, and the full name in its tooltip (spec `pages`, "The page control
 * fits a narrow window").
 */
function PageRow({ name, checked, buttonRef, onPointerDown, ...rest }: PageRowProps) {
	const { handlers, tooltip } = useTooltip(name)
	return (
		<>
			<button
				ref={buttonRef}
				type="button"
				role="menuitemradio"
				aria-checked={checked}
				className="page-row"
				tabIndex={-1}
				{...rest}
				{...handlers}
				onPointerDown={(e) => {
					handlers.onPointerDown()
					onPointerDown?.(e)
				}}
			>
				<span className="page-row-name">{name}</span>
			</button>
			{tooltip}
		</>
	)
}
