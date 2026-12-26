import type { Key } from '../../i18n/en'
import { IconButton, UiIcon } from '../IconButton'

interface Props {
	t: (key: Key) => string
	/** There is a gesture to take back, or to replay (the history of the page). */
	canUndo: boolean
	canRedo: boolean
	onUndo: () => void
	onRedo: () => void
	/** The Post-it creation tool is armed; the button arms or disarms it. */
	postIt: boolean
	/**
	 * The current page offers the Common family (change `page-tool-sets`, design D4): the Post-it
	 * button is shown only then.
	 */
	postItShown: boolean
	onPostIt: () => void
	/** One shape with a text is selected; the button opens its text. */
	canEditText: boolean
	onEditText: () => void
}

/**
 * The touch toolbar of a tablet (spec `touch-input`, "A tablet has a minimal touch toolbar",
 * design D8): Post-it, Edit text, Undo and Redo, with visible labels, at the bottom centre.
 */
export function TouchToolbar({
	t,
	canUndo,
	canRedo,
	onUndo,
	onRedo,
	postIt,
	postItShown,
	onPostIt,
	canEditText,
	onEditText,
}: Props) {
	const button = (
		key: Key,
		icon: string,
		testId: string,
		extra: { disabled?: boolean; pressed?: boolean; onClick?: () => void },
	) => (
		<IconButton
			label={t(key)}
			testId={testId}
			className="touch-button"
			placement="below"
			pressed={extra.pressed}
			disabled={extra.disabled}
			onClick={extra.onClick}
			// The press never takes the focus from an open text (design D8). On the mouse event, not
			// the pointer event: WebKit drops the click of a tap whose `pointerdown` was canceled
			// (change `cross-browser-smoke`).
			onMouseDown={(e) => e.preventDefault()}
		>
			<UiIcon name={icon} />
			<span className="touch-label">{t(key)}</span>
		</IconButton>
	)
	return (
		<div className="touch-toolbar" role="toolbar" aria-label={t('touch.toolbar')}>
			{postItShown &&
				button('touch.postIt', 'note', 'touch-post-it', { pressed: postIt, onClick: onPostIt })}
			{button('touch.editText', 'ui-pencil', 'touch-edit-text', {
				disabled: !canEditText,
				onClick: onEditText,
			})}
			{button('touch.undo', 'ui-undo', 'touch-undo', { disabled: !canUndo, onClick: onUndo })}
			{button('touch.redo', 'ui-redo', 'touch-redo', { disabled: !canRedo, onClick: onRedo })}
		</div>
	)
}
