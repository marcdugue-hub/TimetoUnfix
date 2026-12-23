import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

/**
 * The confirmation of the deletion of a personal template (change `personal-page-templates`,
 * design D12): the template is deleted for good, Cancel focused first. A native `<dialog>` opened
 * with `showModal()`, in the tokens of the dialog of Delete my account.
 */
export function DeleteTemplateDialog({
	t,
	title,
	onConfirm,
	onClose,
}: {
	t: (key: Key) => string
	/** The title shown for the template. */
	title: string
	/** Deletes the template. */
	onConfirm: () => void
	/** The dialog closed without a deletion (Cancel or Escape). */
	onClose: () => void
}) {
	const dialog = useRef<HTMLDialogElement>(null)
	const confirmed = useRef(false)

	useLayoutEffect(() => {
		const element = dialog.current
		if (element && !element.open) element.showModal()
	}, [])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => {
			if (!confirmed.current) onClose()
		}
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	return (
		<dialog
			ref={dialog}
			className="help-dialog account-delete-dialog"
			aria-label={t('templates.deleteTitle')}
		>
			<div className="account-delete-body">
				<h2>{t('templates.deleteTitle')}</h2>
				<p>{t('templates.deleteText').replace('{title}', title)}</p>
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						// biome-ignore lint/a11y/noAutofocus: Cancel is focused first
						autoFocus
						onClick={() => dialog.current?.close()}
					>
						{t('templates.deleteCancel')}
					</button>
					<button
						type="button"
						className="account-delete-confirm"
						onClick={() => {
							confirmed.current = true
							dialog.current?.close()
							onConfirm()
						}}
					>
						{t('templates.deleteConfirm')}
					</button>
				</div>
			</div>
		</dialog>
	)
}
