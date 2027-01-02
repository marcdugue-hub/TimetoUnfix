import { useEffect, useLayoutEffect, useRef } from 'react'
import type { PageInfo, ToolColumn, ToolFamily } from '../../core-pkg/board'
import type { Key } from '../../i18n'

/** The four families, in the order of the rows (change `page-tool-sets`, design D1). */
const FAMILIES: readonly ToolFamily[] = ['unfix', 'common', 'diagram', 'presentation']
/** The two columns, in the order of the table. */
const COLUMNS: readonly ToolColumn[] = ['owner', 'participants']

interface Props {
	t: (key: Key) => string
	/** The page whose tool set the dialog sets, or `null` while the dialog is closed. */
	page: PageInfo | null
	/** A switch was pressed: show or hide `family` in `column` of the page (one undo step). */
	onSet: (column: ToolColumn, family: ToolFamily, shown: boolean) => void
	/** The dialog closed (Close or Escape). */
	onClose: () => void
}

/**
 * The Tools dialog of a page (change `page-tool-sets`, spec `pages`, "Setting the tool set of a page
 * from its menu", design D5): a native `<dialog>` opened with `showModal()`, like the background
 * dialog, so the board is silent while it is open. A table of four families by two columns, one
 * switch per cell, and a Close button. A press sends one input and leaves the dialog open: its
 * state is read from the page as the next delta lists it, so that an undo and a remote change show
 * in it.
 */
export function ToolsDialog({ t, page, onSet, onClose }: Props) {
	const dialog = useRef<HTMLDialogElement>(null)

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (page !== null && !element.open) {
			element.showModal()
			element.querySelector<HTMLElement>('[data-testid="page-tools-unfix-owner"]')?.focus()
		} else if (page === null && element.open) {
			element.close()
		}
	}, [page])

	// The state is cleared from the element's own event, so that Close and Escape agree.
	useEffect(() => {
		const element = dialog.current
		if (!element) return
		element.addEventListener('close', onClose)
		return () => element.removeEventListener('close', onClose)
	}, [onClose])

	const hidden = (column: ToolColumn, family: ToolFamily) =>
		(page?.hiddenTools?.[column] ?? []).includes(family)
	const familyName = (family: ToolFamily) => t(`pages.toolsFamily.${family}` as Key)
	const columnName = (column: ToolColumn) => t(`pages.toolsColumn.${column}` as Key)
	const title = t('pages.toolsDialog').replace('{name}', page?.name ?? '')

	return (
		<dialog
			ref={dialog}
			className="page-tools-dialog"
			data-testid="page-tools-dialog"
			aria-label={title}
			onKeyDown={(e) => {
				// Escape closes the dialog only: the page list under it stays open.
				e.stopPropagation()
				// Tab and Shift+Tab stay inside the dialog.
				if (e.key !== 'Tab') return
				const focusable = [...(dialog.current?.querySelectorAll<HTMLElement>('button') ?? [])]
				const first = focusable[0]
				const last = focusable[focusable.length - 1]
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault()
					last?.focus()
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault()
					first?.focus()
				}
			}}
		>
			{page !== null && (
				<>
					<h2 className="page-tools-title">{title}</h2>
					<table className="page-tools-table">
						<thead>
							<tr>
								<td />
								{COLUMNS.map((column) => (
									<th key={column} scope="col">
										{columnName(column)}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{FAMILIES.map((family) => (
								<tr key={family}>
									<th scope="row">{familyName(family)}</th>
									{COLUMNS.map((column) => {
										const shown = !hidden(column, family)
										return (
											<td key={column}>
												<button
													type="button"
													role="switch"
													aria-checked={shown}
													aria-label={t('pages.toolsSwitch')
														.replace('{family}', familyName(family))
														.replace('{column}', columnName(column))}
													className="page-tools-switch"
													data-testid={`page-tools-${family}-${column}`}
													onClick={() => onSet(column, family, !shown)}
												/>
											</td>
										)
									})}
								</tr>
							))}
						</tbody>
					</table>
					<div className="page-tools-buttons">
						<button type="button" onClick={() => dialog.current?.close()}>
							{t('pages.toolsClose')}
						</button>
					</div>
				</>
			)}
		</dialog>
	)
}
