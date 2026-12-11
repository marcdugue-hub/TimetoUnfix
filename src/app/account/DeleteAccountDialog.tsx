import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

/**
 * The confirmation of Delete my account (change `account-deletion-privacy`, design D8): what is
 * deleted and what stays, Cancel focused first, and the button that confirms. A native `<dialog>`
 * opened with `showModal()`; its call is a prop, so that it makes no network call.
 */
export function DeleteAccountDialog({
	t,
	failed,
	reauthFailed,
	onConfirm,
	onClose,
}: {
	t: (key: Key) => string
	/** Whether the last deletion was refused. */
	failed: boolean
	/** Whether the re-authentication before the deletion was refused or failed (change
	 * `privacy-reauth-retention`, design D6). */
	reauthFailed: boolean
	/** Deletes the account. */
	onConfirm: () => void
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
		const closed = () => onClose()
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	return (
		<dialog
			ref={dialog}
			className="help-dialog account-delete-dialog"
			aria-label={t('account.deleteTitle')}
		>
			<div className="account-delete-body">
				<h2>{t('account.deleteTitle')}</h2>
				<p>{t('account.deleteText')}</p>
				<p>{t('account.deleteNote')}</p>
				{reauthFailed && (
					<p role="alert" className="account-screen-message">
						{t('account.reauthFailed')}
					</p>
				)}
				{failed && (
					<p role="alert" className="account-screen-message">
						{t('account.deleteFailed')}
					</p>
				)}
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						// biome-ignore lint/a11y/noAutofocus: Cancel is focused first (design D8)
						autoFocus
						onClick={() => dialog.current?.close()}
					>
						{t('account.deleteCancel')}
					</button>
					<button type="button" className="account-delete-confirm" onClick={onConfirm}>
						{t('account.deleteConfirm')}
					</button>
				</div>
			</div>
		</dialog>
	)
}
