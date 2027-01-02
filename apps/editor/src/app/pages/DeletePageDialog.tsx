import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Key } from '../../i18n'

interface Props {
	t: (key: Key) => string
	/** The name of the page to delete, or `null` while the dialog is closed. */
	name: string | null
	onConfirm: () => void
	/** The dialog closed (Delete, Cancel or Escape). */
	onClose: () => void
}

/**
 * The confirmation of the deletion of a page that holds a shape (change `pages-ui`, spec `pages`,
 * "Deleting a page from the list", design D2, D5): a native `<dialog>` opened with `showModal()`,
 * like the Help dialog, so the board is silent while it is open and no dialog of the browser is
 * ever shown. The focus starts on Cancel, the safe answer.
 */
export function DeletePageDialog({ t, name, onConfirm, onClose }: Props) {
	const dialog = useRef<HTMLDialogElement>(null)
	const cancel = useRef<HTMLButtonElement>(null)

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (name !== null && !element.open) {
			element.showModal()
			cancel.current?.focus()
		} else if (name === null && element.open) {
			element.close()
		}
	}, [name])

	// The state is cleared from the element's own event, so that Escape, Cancel and Delete agree.
	useEffect(() => {
		const element = dialog.current
		if (!element) return
		element.addEventListener('close', onClose)
		return () => element.removeEventListener('close', onClose)
	}, [onClose])

	return (
		<dialog
			ref={dialog}
			className="delete-page-dialog"
			data-testid="delete-page-dialog"
			aria-label={t('pages.deleteTitle')}
			// Escape closes the dialog only: the page list under it stays open.
			onKeyDown={(e) => e.stopPropagation()}
		>
			<h2 className="delete-page-title">{t('pages.deleteTitle')}</h2>
			<p className="delete-page-text">{t('pages.deleteText').replace('{name}', name ?? '')}</p>
			<div className="delete-page-buttons">
				<button
					ref={cancel}
					type="button"
					data-testid="delete-page-cancel"
					onClick={() => dialog.current?.close()}
				>
					{t('pages.deleteCancel')}
				</button>
				<button
					type="button"
					data-testid="delete-page-confirm"
					className="delete-page-confirm"
					onClick={() => {
						onConfirm()
						dialog.current?.close()
					}}
				>
					{t('pages.deleteConfirm')}
				</button>
			</div>
		</dialog>
	)
}
