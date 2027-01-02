import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PageInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { useTooltip } from '../Tooltip'
import {
	actionKey,
	actionsOf,
	canDelete,
	canMoveDown,
	canMoveUp,
	type PageAction,
} from './navigation'

/** The word of each action, in the brief's order. */
const LABELS: Record<PageAction, Key> = {
	rename: 'pages.rename',
	duplicate: 'pages.duplicate',
	background: 'pages.background',
	tools: 'pages.tools',
	exportTemplate: 'pages.exportTemplate',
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
	/** The menu offers Export as template (change `personal-page-templates`, design D13). */
	exportTemplate?: boolean
}

/**
 * The menu of the actions of one page (change `pages-ui`, spec `pages`, "Each page row has a menu
 * of seven actions", design D4): Rename, Duplicate, Background color…, Tools… (change
 * `page-tool-sets`), Delete, Move up and Move down, next to the "..." button of the row. An action that cannot apply is disabled (`aria-disabled`), does nothing, and
 * says why in its tooltip.
 */
export function ActionsMenu({ t, pages, page, anchor, onAction, exportTemplate = false }: Props) {
	const actions = actionsOf(exportTemplate)
	const menu = useRef<HTMLDivElement>(null)
	const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
	const items = useRef<(HTMLButtonElement | null)[]>([])

	// The menu opens with the focus on its first action, once it is placed and visible.
	useEffect(() => {
		if (place) items.current[0]?.focus()
	}, [place])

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
			// The arrows, Home and End move among the actions, wrapping (`navigation.ts`).
			onKeyDown={(e) => {
				const from = items.current.indexOf(document.activeElement as HTMLButtonElement)
				if (from < 0) return
				const to = actionKey(from, e.key, actions.length)
				if (to === null) return
				e.preventDefault()
				e.stopPropagation()
				items.current[to]?.focus()
			}}
		>
			{actions.map((action, index) => (
				<ActionItem
					key={action}
					buttonRef={(el) => {
						items.current[index] = el
					}}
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
	buttonRef,
}: {
	buttonRef: (el: HTMLButtonElement | null) => void
	action: PageAction
	label: string
	reason: string | null
	onPress: () => void
}) {
	const { handlers, tooltip } = useTooltip(reason ?? '')
	return (
		<>
			<button
				ref={buttonRef}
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
