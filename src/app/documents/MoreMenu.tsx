import { Fragment } from 'react'
import type { Key } from '../../i18n'
import { rowMenuGroups } from './rowMenu'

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
}

/**
 * The More button of a board row of the documents page and its menu (change
 * `documents-row-more-menu`, design D1): a disclosure button and a `role="menu"` popup of
 * `menuitem` buttons, a separator between two groups of `rowMenuGroups()`.
 */
export function MoreMenu({ t, title, open, onOpenChange, onChoose, buttonRef }: Props) {
	const name = t('documents.moreFor').replace('{title}', title)
	return (
		<div className="documents-menu">
			<button
				ref={buttonRef}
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
					{rowMenuGroups().map((group, at) => (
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
