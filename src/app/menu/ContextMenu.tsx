import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** One entry of a context menu: data, so that a later change adds an entry with no new menu. */
export interface ContextMenuItem {
	/** The `data-testid` suffix of the entry, handed back by `onChoose`. */
	id: string
	label: string
	/** The keys of the command, written as the Help dialog writes them. */
	shortcut?: string
	/** The command would do nothing: the entry is shown disabled, stays focusable, does nothing. */
	disabled: boolean
}

/** A line between two sections of a menu: drawn, never focused, never chosen. */
export interface ContextMenuSeparator {
	separator: true
}

/** One entry of a menu: an item or a separator. */
export type ContextMenuEntry = ContextMenuItem | ContextMenuSeparator

const isSeparator = (entry: ContextMenuEntry): entry is ContextMenuSeparator => 'separator' in entry

interface Props {
	/** The items and the separators, in order (change `board-context-menu`, design D3). */
	entries: readonly ContextMenuEntry[]
	/** Where the top left corner goes, in client pixels, before it is moved inside the window. */
	at: { x: number; y: number }
	/** An enabled entry was chosen; the owner runs it and closes the menu. */
	onChoose: (id: string) => void
	/** Escape or a press outside the menu: the owner closes it, nothing else is done. */
	onClose: () => void
}

/**
 * A context menu of the page (change `stacking-order`, design D8), drawn by the page and not by the
 * shell. It opens with the focus on its first entry; Up and Down move it, wrapping, Home and End
 * go to the ends, Enter and Space choose, Escape closes. A press outside closes it and goes no
 * further: it is caught on the document before the board sees it.
 */
export function ContextMenu({ entries, at, onChoose, onClose }: Props) {
	// The focus list holds the items only: the arrows skip the separators by construction.
	const items = entries.filter((entry): entry is ContextMenuItem => !isSeparator(entry))
	const menu = useRef<HTMLDivElement>(null)
	const buttons = useRef<(HTMLButtonElement | null)[]>([])
	const [place, setPlace] = useState<{ left: number; top: number } | null>(null)

	// At the point asked, moved as little as needed to lie entirely inside the window.
	useLayoutEffect(() => {
		const own = menu.current?.getBoundingClientRect()
		if (!own) return
		const left = Math.max(0, Math.min(at.x, window.innerWidth - own.width))
		const top = Math.max(0, Math.min(at.y, window.innerHeight - own.height))
		setPlace({ left, top })
	}, [at])

	useEffect(() => {
		if (place) buttons.current[0]?.focus()
	}, [place])

	// A press anywhere outside closes the menu and stops there; the context menu event of a right
	// press outside is swallowed too, so that it opens nothing else.
	useEffect(() => {
		const swallow = (e: Event) => {
			e.preventDefault()
			e.stopPropagation()
		}
		const outside = (e: PointerEvent) => {
			if (e.target instanceof Node && menu.current?.contains(e.target)) return
			swallow(e)
			if (e.button === 2)
				document.addEventListener('contextmenu', swallow, { capture: true, once: true })
			onClose()
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [onClose])

	const choose = (index: number) => {
		const item = items[index]
		if (item && !item.disabled) onChoose(item.id)
	}

	return (
		<div
			ref={menu}
			role="menu"
			data-testid="context-menu"
			className="context-menu"
			style={
				place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: 'hidden' }
			}
			onContextMenu={(e) => e.preventDefault()}
			onKeyDown={(e) => {
				// The keys of the menu stop at the menu: the board does not see them.
				e.stopPropagation()
				const from = buttons.current.indexOf(document.activeElement as HTMLButtonElement)
				const count = items.length
				let to: number | null = null
				if (e.key === 'ArrowDown') to = (from + 1) % count
				else if (e.key === 'ArrowUp') to = (from - 1 + count) % count
				else if (e.key === 'Home') to = 0
				else if (e.key === 'End') to = count - 1
				else if (e.key === 'Escape') {
					e.preventDefault()
					onClose()
					return
				} else if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					choose(from)
					return
				}
				if (to === null) return
				e.preventDefault()
				buttons.current[to]?.focus()
			}}
		>
			{entries.map((entry, position) => {
				if (isSeparator(entry)) {
					// A separator follows an item: its key is the id of that item.
					const before = entries[position - 1]
					const key = before && !isSeparator(before) ? before.id : 'start'
					return (
						// biome-ignore lint/a11y/useSemanticElements: an explicit role, as the items carry theirs, read alike by tests and assistive tools.
						<div
							key={`separator-after-${key}`}
							role="separator"
							className="context-menu-separator"
						/>
					)
				}
				const item = entry
				const index = items.indexOf(item)
				return (
					<button
						key={item.id}
						ref={(el) => {
							buttons.current[index] = el
						}}
						type="button"
						role="menuitem"
						data-testid={`context-menu-${item.id}`}
						className="context-menu-item"
						aria-disabled={item.disabled}
						tabIndex={-1}
						onClick={() => choose(index)}
					>
						<span data-part="label">{item.label}</span>
						{item.shortcut !== undefined && (
							<span data-part="shortcut" className="context-menu-shortcut">
								{item.shortcut}
							</span>
						)}
					</button>
				)
			})}
		</div>
	)
}
