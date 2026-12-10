import { type CSSProperties, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
	/**
	 * The own avatar of the owner in the list of participants (change `online-top-bar`, design
	 * D4): the trigger is then that round avatar, and the panel opens under it, outside the bar.
	 * Without it the trigger is a pill showing the name (the screen of another owner's board).
	 */
	avatar?: { initials: string; color: string }
}

/** The margin the panel keeps from the edges of the window, in screen pixels. */
const EDGE = 8

/**
 * The account menu of a signed-in owner of an online board (change `owner-auth`, design D8): a
 * button named after the display name, and a menu with the name field (Enter stores it and folds
 * the menu, an empty name keeps the previous one) and Sign out. Account actions, never document changes: no patch,
 * no history entry. Its actions are callbacks; it makes no network call.
 */
export function AccountMenu({ t, name, onRename, onSignOut, documentsAddress, avatar }: Props) {
	const menuId = useId()
	const [open, setOpen] = useState(false)
	const [draft, setDraft] = useState(name)
	const [place, setPlace] = useState<CSSProperties | null>(null)
	const root = useRef<HTMLDivElement>(null)
	const panel = useRef<HTMLDivElement>(null)
	const trigger = useRef<HTMLButtonElement>(null)
	const field = useRef<HTMLInputElement>(null)

	useEffect(() => setDraft(name), [name])
	// The field takes the focus once the panel is shown: a floating panel once it is placed.
	const shown = open && (avatar === undefined || place !== null)
	useEffect(() => {
		if (shown) field.current?.focus()
	}, [shown])
	/** Folds the menu and gives the focus back to its trigger. */
	const fold = () => {
		setOpen(false)
		trigger.current?.focus()
	}
	useEffect(() => {
		if (!open) return
		const away = (event: PointerEvent) => {
			const target = event.target as Node
			if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false)
		}
		document.addEventListener('pointerdown', away)
		return () => document.removeEventListener('pointerdown', away)
	}, [open])
	// The panel of the avatar is placed under it, right-aligned with it and kept inside the
	// window; it closes when the window is resized rather than following the avatar.
	const floating = avatar !== undefined
	useLayoutEffect(() => {
		if (!floating || !open) {
			setPlace(null)
			return
		}
		const box = trigger.current?.getBoundingClientRect()
		const width = panel.current?.offsetWidth ?? 0
		if (!box) return
		const left = Math.max(EDGE, Math.min(box.right - width, window.innerWidth - width - EDGE))
		setPlace({ top: box.bottom + EDGE, left })
		const close = () => setOpen(false)
		window.addEventListener('resize', close)
		return () => window.removeEventListener('resize', close)
	}, [floating, open])

	const store = async () => {
		const wanted = draft.trim()
		if (wanted === '') {
			setDraft(name)
			return
		}
		const kept = await onRename(wanted)
		setDraft(kept ?? name)
	}

	const menu = (
		// biome-ignore lint/a11y/noStaticElementInteractions: it only listens for Escape, the controls inside are the interactive elements
		<div
			ref={panel}
			id={menuId}
			className={avatar ? 'account-menu-panel account-menu-panel-floating' : 'account-menu-panel'}
			hidden={!open}
			style={avatar ? (place ?? { visibility: 'hidden' }) : undefined}
			onKeyDown={(event) => {
				// Escape from any entry of the panel folds it, even from the portal at the end of
				// the page, where no key of the trigger is heard.
				if (event.key === 'Escape') {
					event.stopPropagation()
					fold()
				}
			}}
		>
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
							fold()
						}
						// The floating panel is not after its trigger in the page order: Shift+Tab
						// from its first field goes back to the avatar.
						if (event.key === 'Tab' && event.shiftKey && floating) {
							event.preventDefault()
							fold()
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
	)

	return (
		<div
			ref={root}
			className={avatar ? 'account-avatar' : 'account-menu'}
			data-testid="account-menu"
		>
			<button
				ref={trigger}
				type="button"
				className={avatar ? 'account-avatar-button' : 'account-menu-button'}
				aria-label={t('account.button').replace('{name}', name)}
				aria-expanded={open}
				aria-controls={menuId}
				aria-haspopup={avatar ? 'true' : undefined}
				style={avatar ? { background: avatar.color } : undefined}
				onClick={() => setOpen((o) => !o)}
				onKeyDown={(event) => {
					if (event.key === 'Escape' && open) {
						event.stopPropagation()
						fold()
					}
				}}
			>
				{avatar ? avatar.initials : name}
			</button>
			{avatar ? createPortal(menu, document.body) : menu}
		</div>
	)
}
