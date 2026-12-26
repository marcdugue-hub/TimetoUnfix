import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'

/**
 * The dialog of New folder and of Rename folder (change `board-folders`, design D6): one field
 * "Folder name", focused, and the buttons Cancel and Create (or Rename), disabled while the field is
 * blank. Enter submits; Cancel or Escape closes it without a change. A refusal of the server is
 * shown in the dialog. A native `<dialog>` opened with `showModal()`, in the tokens of the page's
 * dialogs.
 */
export function FolderNameDialog({
	t,
	title,
	submit,
	initial = '',
	refusal,
	onSubmit,
	onClose,
}: {
	t: (key: Key) => string
	/** The title of the dialog: New folder or Rename folder. */
	title: string
	/** The text of the button that submits: Create or Rename. */
	submit: string
	/** The name the field holds when the dialog opens. */
	initial?: string
	/** The text of the last refusal, if any. */
	refusal: string | null
	/** Submits the name typed, trimmed. */
	onSubmit: (name: string) => void
	/** The dialog closed without a change (Cancel or Escape). */
	onClose: () => void
}) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [name, setName] = useState(initial)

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

	const blank = name.trim() === ''
	return (
		<dialog ref={dialog} className="help-dialog account-delete-dialog" aria-label={title}>
			<form
				className="account-delete-body"
				onSubmit={(event) => {
					event.preventDefault()
					if (!blank) onSubmit(name.trim())
				}}
			>
				<h2>{title}</h2>
				<label className="folder-name-field">
					{t('folders.nameField')}
					<input
						value={name}
						autoFocus
						onFocus={(event) => event.target.select()}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				{refusal && (
					<p role="alert" className="account-screen-message">
						{refusal}
					</p>
				)}
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						onClick={() => dialog.current?.close()}
					>
						{t('folders.cancel')}
					</button>
					<button type="submit" className="documents-button" disabled={blank}>
						{submit}
					</button>
				</div>
			</form>
		</dialog>
	)
}
