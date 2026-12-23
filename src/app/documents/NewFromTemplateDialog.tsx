import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

/**
 * The dialog New board from template of the documents page (change `insert-page-template`, design
 * D7): a native `<dialog>` opened with `showModal()`, in the tokens of the other dialogs of the
 * page; Escape and Close close it and change nothing, and the focus returns to its button.
 */
export function NewFromTemplateDialog({
	t,
	onClose,
}: {
	t: (key: Key) => string
	/** The dialog closed (Close or Escape). */
	onClose: () => void
}) {
	const dialog = useRef<HTMLDialogElement>(null)

	useLayoutEffect(() => {
		const element = dialog.current
		if (element && !element.open) element.showModal()
	}, [])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		element.addEventListener('close', onClose)
		return () => element.removeEventListener('close', onClose)
	}, [onClose])

	return (
		<dialog
			ref={dialog}
			className="help-dialog account-delete-dialog from-template-dialog"
			aria-label={t('documents.fromTemplate')}
		>
			<div className="account-delete-body">
				<h2>{t('documents.fromTemplate')}</h2>
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						onClick={() => dialog.current?.close()}
					>
						{t('documents.close')}
					</button>
				</div>
			</div>
		</dialog>
	)
}
