import { Fragment, type KeyboardEvent, useEffect, useRef } from 'react'
import type { Key } from '../../i18n'
import { type RowMenuGroup, rowMenuGroups } from './rowMenu'

interface Props {
	t: (key: Key) => string
	/** The title shown for the board (the name of its menu and of its More button, design D2). */
	title: string
	/** Whether the menu is open: the page holds one value for all the rows (design D3). */
	open: boolean
	onOpenChange: (open: boolean) => void
	/** Runs the action `id` of the chosen item, after the menu closed. */
	onChoose: (id: string) => void
	/** Gives the More button to the page, which focuses it (design D5). */
	buttonRef: (element: HTMLButtonElement | null) => void
	/** The items of the menu: those of a board row unless given (a template row's, change
	 * `personal-page-templates`). */
	groups?: RowMenuGroup[]
	/** The accessible name of the button and its menu, "More actions for <title>" unless given (a
	 * folder's, change `board-folders`). */
	name?: string
}

/**
 * The More button of a board row of the documents page and its menu (change
 * `documents-row-more-menu`, design D1): a disclosure button and a `role="menu"` popup of
 * `menuitem` buttons, a separator between two groups of `rowMenuGroups()`.
 */
export function MoreMenu({
	t,
	title,
	open,
	onOpenChange,
	onChoose,
	buttonRef,
	groups = rowMenuGroups(),
	name = t('documents.moreFor').replace('{title}', title),
}: Props) {
	const root = useRef<HTMLDivElement>(null)
	const button = useRef<HTMLButtonElement | null>(null)

	// The focus moves to the first item when the menu opens (design D4).
	useEffect(() => {
		if (open) root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
	}, [open])

	// A press outside closes the menu without an action; the press still acts where it landed. The
	// listener is attached only while the menu is open (design D3).
	useEffect(() => {
		if (!open) return
		const outside = (event: PointerEvent) => {
			if (event.target instanceof Node && !root.current?.contains(event.target)) onOpenChange(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open, onOpenChange])

	const onKeyDown = (event: KeyboardEvent) => {
		if (!open) {
			if (event.key === 'ArrowDown') {
				event.preventDefault()
				onOpenChange(true)
			}
			return
		}
		const all = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
		const at = all.indexOf(document.activeElement as HTMLElement)
		switch (event.key) {
			case 'Escape':
				event.preventDefault()
				event.stopPropagation()
				onOpenChange(false)
				button.current?.focus()
				return
			case 'Tab':
				// The browser moves on from the More button to the next control of the page.
				onOpenChange(false)
				button.current?.focus()
				return
			case 'ArrowDown':
				event.preventDefault()
				all[(at + 1) % all.length]?.focus()
				return
			case 'ArrowUp':
				event.preventDefault()
				all[(at - 1 + all.length) % all.length]?.focus()
				return
			case 'Home':
				event.preventDefault()
				all[0]?.focus()
				return
			case 'End':
				event.preventDefault()
				all[all.length - 1]?.focus()
				return
		}
	}

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: the keys of the menu are handled where they bubble up from its button and its items.
		<div ref={root} className="documents-menu" onKeyDown={onKeyDown}>
			<button
				ref={(element) => {
					button.current = element
					buttonRef(element)
				}}
				type="button"
				className="documents-button"
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label={name}
				onClick={() => onOpenChange(!open)}
			>
				{t('documents.more')}
			</button>
			{open && (
				<div role="menu" aria-label={name} className="documents-menu-list">
					{groups.map((group, at) => (
						<Fragment key={group.items[0]?.id}>
							{at > 0 && (
								// biome-ignore lint/a11y/useSemanticElements: an explicit role, as the items carry theirs, read alike by tests and assistive tools.
								<div role="separator" className="documents-menu-separator" />
							)}
							{group.items.map((item) => (
								<button
									key={item.id}
									type="button"
									role="menuitem"
									data-testid={`row-menu-${item.id}`}
									className={`documents-menu-item${item.danger ? ' documents-menu-item-danger' : ''}`}
									onClick={() => {
										onOpenChange(false)
										onChoose(item.id)
									}}
								>
									{t(item.label)}
								</button>
							))}
						</Fragment>
					))}
				</div>
			)}
		</div>
	)
}
