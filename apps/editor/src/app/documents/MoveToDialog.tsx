import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'

/**
 * The dialog Move to of a board of "My boards" (change `board-folders`, design D6): the folders of
 * its creator as one native radio group in a form, the board's folder checked and focused, and the
 * buttons Cancel and Move. The browser gives the arrows (with wrap) and Enter submits; Cancel or
 * Escape closes it without a change. A native `<dialog>` opened with `showModal()`, in the tokens
 * of the page's dialogs.
 */
export function MoveToDialog({
	t,
	title,
	folders,
	current,
	onMove,
	onClose,
}: {
	t: (key: Key) => string
	/** The title shown for the board. */
	title: string
	/** The folders of the creator in the order of "My boards", with the names shown. */
	folders: { id: string; label: string }[]
	/** The id of the board's folder. */
	current: string
	/** Moves the board into the folder `id`; the board's own folder is a close without a change. */
	onMove: (id: string) => void
	/** The dialog closed without a move (Cancel or Escape). */
	onClose: () => void
}) {
	const dialog = useRef<HTMLDialogElement>(null)
	const group = useId()
	const [checked, setChecked] = useState(current)
	const moved = useRef(false)

	useLayoutEffect(() => {
		const element = dialog.current
		if (element && !element.open) element.showModal()
		element?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus()
	}, [])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => {
			if (!moved.current) onClose()
		}
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	const heading = t('folders.moveTitle').replace('{title}', title)
	return (
		<dialog ref={dialog} className="help-dialog account-delete-dialog" aria-label={heading}>
			<form
				className="account-delete-body"
				onSubmit={(event) => {
					event.preventDefault()
					// Closed first, so that the page outside the dialog takes the focus again.
					moved.current = true
					dialog.current?.close()
					onMove(checked)
				}}
			>
				<h2>{heading}</h2>
				<div className="move-to-folders">
					{folders.map((folder) => (
						<label key={folder.id} className="move-to-folder">
							<input
								type="radio"
								name={group}
								value={folder.id}
								checked={checked === folder.id}
								onChange={() => setChecked(folder.id)}
							/>
							{folder.label}
						</label>
					))}
				</div>
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						onClick={() => dialog.current?.close()}
					>
						{t('folders.cancel')}
					</button>
					<button type="submit" className="documents-button">
						{t('folders.move')}
					</button>
				</div>
			</form>
		</dialog>
	)
}
