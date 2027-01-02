import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

/**
 * The confirmation of the deletion of a folder (change `board-folders`, design D6): the folder is
 * deleted and its boards go to the default folder, Cancel focused first. A native `<dialog>` opened
 * with `showModal()`, in the tokens of the dialog of Delete my account.
 */
export function DeleteFolderDialog({
	t,
	name,
	defaultName,
	onConfirm,
	onClose,
}: {
	t: (key: Key) => string
	/** The name of the folder. */
	name: string
	/** The name shown for the default folder its boards go to. */
	defaultName: string
	/** Deletes the folder. */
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
			aria-label={t('folders.deleteTitle')}
		>
			<div className="account-delete-body">
				<h2>{t('folders.deleteTitle')}</h2>
				<p>{t('folders.deleteText').replace('{name}', name).replace('{default}', defaultName)}</p>
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						// biome-ignore lint/a11y/noAutofocus: Cancel is focused first
						autoFocus
						onClick={() => dialog.current?.close()}
					>
						{t('folders.cancel')}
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
						{t('documents.delete')}
					</button>
				</div>
			</div>
		</dialog>
	)
}
