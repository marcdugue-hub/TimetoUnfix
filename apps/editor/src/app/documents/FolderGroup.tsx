import { type ReactNode, useId } from 'react'

/**
 * A folder of the documents page (change `board-folders`, design D6): a group headed by the
 * folder's name (`h3`), under "Shared with me" followed by the creator's name in the muted colour,
 * then the actions of the folder if any, then its board rows or the text `empty`.
 */
export function FolderGroup({
	label,
	creator,
	actions,
	empty,
	children,
}: {
	/** The name shown for the folder. */
	label: string
	/** The display name of the folder's creator, under "Shared with me". */
	creator?: string
	/** The More menu of a custom folder of "My boards". */
	actions?: ReactNode
	/** The text of a folder without a board. */
	empty: string
	/** The rows of the boards of the folder. */
	children: ReactNode[]
}) {
	const heading = useId()
	return (
		// biome-ignore lint/a11y/useSemanticElements: a group of rows named by its heading; a fieldset is for form controls.
		<div role="group" aria-labelledby={heading} className="documents-folder">
			<div className="documents-folder-head">
				<h3 id={heading}>{label}</h3>
				{creator !== undefined && <span className="documents-folder-creator">{creator}</span>}
				{actions}
			</div>
			{children.length === 0 ? <p className="documents-empty">{empty}</p> : <ul>{children}</ul>}
		</div>
	)
}
