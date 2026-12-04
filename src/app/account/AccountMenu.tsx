import { useEffect, useId, useRef, useState } from 'react'
import type { Key } from '../../i18n'

interface Props {
	t: (key: Key) => string
	/** The display name of the signed-in owner (content, never translated). */
	name: string
	/** Stores a new name: the name the server kept, or `null` when it refused it. */
	onRename: (name: string) => Promise<string | null>
	onSignOut: () => void
	/** The address of the documents page (change `documents-page`, design D8), given by the
	 * wiring: this module never names it. */
	documentsAddress?: string
}

/**
 * The account menu of a signed-in owner of an online board (change `owner-auth`, design D8): a
 * button named after the display name, and a menu with the name field (Enter stores it and folds
 * the menu, an empty name keeps the previous one) and Sign out. Account actions, never document changes: no patch,
 * no history entry. Its actions are callbacks; it makes no network call.
 */
export function AccountMenu({ t, name, onRename, onSignOut, documentsAddress }: Props) {
	const menuId = useId()
	const [open, setOpen] = useState(false)
	const [draft, setDraft] = useState(name)
	const root = useRef<HTMLDivElement>(null)
	const field = useRef<HTMLInputElement>(null)

	useEffect(() => setDraft(name), [name])
	useEffect(() => {
		if (open) field.current?.focus()
	}, [open])
	useEffect(() => {
		if (!open) return
		const away = (event: PointerEvent) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', away)
		return () => document.removeEventListener('pointerdown', away)
	}, [open])

	const store = async () => {
		const wanted = draft.trim()
		if (wanted === '') {
			setDraft(name)
			return
		}
		const kept = await onRename(wanted)
		setDraft(kept ?? name)
	}

	return (
		<div ref={root} className="account-menu" data-testid="account-menu">
			<button
				type="button"
				className="account-menu-button"
				aria-label={t('account.button').replace('{name}', name)}
				aria-expanded={open}
				aria-controls={menuId}
				onClick={() => setOpen((o) => !o)}
			>
				{name}
			</button>
			<div id={menuId} className="account-menu-panel" hidden={!open}>
				<label className="account-menu-field">
					{t('account.name')}
					<input
						ref={field}
						type="text"
						value={draft}
						maxLength={80}
						onChange={(event) => setDraft(event.target.value)}
						onKeyDown={(event) => {
							// The field's keys stay in the field: no shortcut of the board.
							event.stopPropagation()
							if (event.key === 'Enter') {
								void store()
								setOpen(false)
							}
							if (event.key === 'Escape') {
								setDraft(name)
								setOpen(false)
							}
						}}
					/>
				</label>
				{documentsAddress !== undefined && (
					<a className="account-menu-documents" href={documentsAddress}>
						{t('account.myBoards')}
					</a>
				)}
				<button type="button" className="account-menu-sign-out" onClick={onSignOut}>
					{t('account.signOut')}
				</button>
			</div>
		</div>
	)
}
