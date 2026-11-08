import { useLayoutEffect, useRef, useState } from 'react'
import type { PageInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { useTooltip } from '../Tooltip'
import { ACTIONS, canDelete, canMoveDown, canMoveUp, type PageAction } from './navigation'

/** The word of each action, in the brief's order. */
const LABELS: Record<PageAction, Key> = {
	rename: 'pages.rename',
	duplicate: 'pages.duplicate',
	delete: 'pages.delete',
	moveUp: 'pages.moveUp',
	moveDown: 'pages.moveDown',
}

/** Why an action cannot apply to a page of the document, or `null` when it can. */
function reasonOf(action: PageAction, pages: readonly PageInfo[], id: string): Key | null {
	if (action === 'delete' && !canDelete(pages)) return 'pages.keepOne'
	if (action === 'moveUp' && !canMoveUp(pages, id)) return 'pages.alreadyFirst'
	if (action === 'moveDown' && !canMoveDown(pages, id)) return 'pages.alreadyLast'
	return null
}

interface Props {
	t: (key: Key) => string
	pages: readonly PageInfo[]
	page: PageInfo
	/** The "..." button that opened the menu: the menu is drawn next to it. */
	anchor: HTMLElement | null
	/** An enabled action was pressed; the owner applies it and closes the menu. */
	onAction: (action: PageAction) => void
}

/**
 * The menu of the actions of one page (change `pages-ui`, spec `pages`, "Each page row has a menu
 * of its actions", design D4): Rename, Duplicate, Delete, Move up and Move down, next to the "..."
 * button of the row. An action that cannot apply is disabled (`aria-disabled`), does nothing, and
 * says why in its tooltip.
 */
export function ActionsMenu({ t, pages, page, anchor, onAction }: Props) {
	const menu = useRef<HTMLDivElement>(null)
	const [place, setPlace] = useState<{ left: number; top: number } | null>(null)

	// Next to the "..." button, at the height of its row, and inside the window: to the right of the
	// button, or to its left when the window is too narrow.
	useLayoutEffect(() => {
		const box = anchor?.getBoundingClientRect()
		const own = menu.current?.getBoundingClientRect()
		if (!box || !own) return
		const margin = 12
		const right = box.right + 4
		const left =
			right + own.width <= window.innerWidth - margin
				? right
				: Math.max(margin, box.left - own.width - 4)
		const top = Math.max(margin, Math.min(box.top - 4, window.innerHeight - margin - own.height))
		setPlace({ left, top })
	}, [anchor])

	return (
		<div
			ref={menu}
			role="menu"
			aria-label={t('pages.actions').replace('{name}', page.name)}
			data-testid="page-actions-menu"
			className="page-actions-menu"
			style={place ? { left: place.left, top: place.top } : { visibility: 'hidden' }}
		>
			{ACTIONS.map((action) => (
				<ActionItem
					key={action}
					action={action}
					label={t(LABELS[action])}
					reason={(() => {
						const key = reasonOf(action, pages, page.id)
						return key ? t(key) : null
					})()}
					onPress={() => onAction(action)}
				/>
			))}
		</div>
	)
}

function ActionItem({
	action,
	label,
	reason,
	onPress,
}: {
	action: PageAction
	label: string
	reason: string | null
	onPress: () => void
}) {
	const { handlers, tooltip } = useTooltip(reason ?? '')
	return (
		<>
			<button
				type="button"
				role="menuitem"
				data-testid={`page-action-${action}`}
				className="page-action"
				aria-disabled={reason ? true : undefined}
				tabIndex={-1}
				onClick={() => {
					if (!reason) onPress()
				}}
				{...(reason ? handlers : {})}
			>
				{label}
			</button>
			{reason && tooltip}
		</>
	)
}
