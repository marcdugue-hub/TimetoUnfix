import type { Key } from '../../i18n/en'
import { IconButton, UiIcon } from '../IconButton'

interface Props {
	t: (key: Key) => string
}

/**
 * The touch toolbar of a tablet (spec `touch-input`, "A tablet has a minimal touch toolbar",
 * design D8): Post-it, Edit text, Undo and Redo, with visible labels, at the bottom centre.
 */
export function TouchToolbar({ t }: Props) {
	const button = (
		key: Key,
		icon: string,
		testId: string,
		extra: { disabled?: boolean; pressed?: boolean },
	) => (
		<IconButton
			label={t(key)}
			testId={testId}
			className="touch-button"
			placement="below"
			pressed={extra.pressed}
			disabled={extra.disabled}
			// The press never takes the focus from an open text (design D8).
			onPointerDown={(e) => e.preventDefault()}
		>
			<UiIcon name={icon} />
			<span className="touch-label">{t(key)}</span>
		</IconButton>
	)
	return (
		<div className="touch-toolbar" role="toolbar" aria-label={t('touch.toolbar')}>
			{button('touch.postIt', 'note', 'touch-post-it', { pressed: false })}
			{button('touch.editText', 'ui-pencil', 'touch-edit-text', { disabled: true })}
			{button('touch.undo', 'ui-undo', 'touch-undo', { disabled: true })}
			{button('touch.redo', 'ui-redo', 'touch-redo', { disabled: true })}
		</div>
	)
}
