import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'

/** The kind of a link: a guest edits, a reader only views (change `guest-links`). */
export type ShareKind = 'guest' | 'reader'

/** A link as the server keeps it: its token and the ids of the pages it shares. */
export interface SharedLink {
	token: string
	pages: string[]
}

/** The two links of a board, `null` for one not made yet. */
export interface SharedLinks {
	guest: SharedLink | null
	reader: SharedLink | null
}

/** An owner of the board as the server lists it (change `co-owners`, design D3). */
export interface ShareOwner {
	id: number
	/** `null` for an owner that never signed in. */
	name: string | null
	creator: boolean
	you: boolean
}

/** The owner list after a call, or the code of the server's refusal. */
export type OwnersResult = { owners: ShareOwner[] } | { refused: string }

export interface ShareDialogProps {
	open: boolean
	t: (key: Key) => string
	/** The pages of the document, in order: one checkbox each, named by the page. */
	pages: readonly { id: string; name: string }[]
	/** The page the owner is on: the page a new link shares. */
	currentPage: string
	/** Reads the links of the board (`null` when the server refused). */
	read: () => Promise<SharedLinks | null>
	/** Sets the pages of the link `kind`, made when needed: the link, or `null`. */
	set: (kind: ShareKind, pages: string[]) => Promise<SharedLink | null>
	/** Draws a new token for the link `kind`: the link, or `null`. */
	regenerate: (kind: ShareKind) => Promise<SharedLink | null>
	/** Puts `text` on the clipboard: true when it did. */
	copy: (text: string) => Promise<boolean>
	/** The address a link of kind `kind` and token `token` opens. */
	address: (kind: ShareKind, token: string) => string
	/** Reads the owners of the board (change `co-owners`, design D5). */
	readOwners: () => Promise<OwnersResult>
	/** Adds the owner of the address `email`. */
	addOwner: (email: string) => Promise<OwnersResult>
	/** Removes the owner `id`. */
	removeOwner: (id: number) => Promise<OwnersResult>
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
}

const KINDS: readonly { kind: ShareKind; label: Key }[] = [
	{ kind: 'guest', label: 'share.guest' },
	{ kind: 'reader', label: 'share.reader' },
]

/**
 * The Share dialog of an online board (change `guest-links`, design D7): the choice of the link,
 * Guest or Reader, one checkbox per page, Copy link and New link. A native `<dialog>` opened with
 * `showModal()`. It never calls the network itself: the page gives it the functions that do, so
 * that the documents page (#249) mounts it as it is. Nothing here reaches the board, the document
 * or the history.
 */
export function ShareDialog({
	open,
	t,
	pages,
	currentPage,
	read,
	set,
	regenerate,
	copy,
	address,
	readOwners,
	addOwner,
	removeOwner,
	onClose,
}: ShareDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [kind, setKind] = useState<ShareKind>('guest')
	const [links, setLinks] = useState<SharedLinks | null>(null)
	// The pages ticked for a link not made yet: the current page when the dialog opens.
	const [draft, setDraft] = useState<string[]>([])
	// "Link copied" after a copy of the link of the kind shown.
	const [copied, setCopied] = useState(false)
	// New link asks first: the current link stops working.
	const [confirming, setConfirming] = useState(false)
	// The owners of the board (change `co-owners`, design D5) and the address being typed.
	const [owners, setOwners] = useState<ShareOwner[]>([])
	const [email, setEmail] = useState('')
	// "This address is not on the list of owners of this server." after a refused Add.
	const [outside, setOutside] = useState(false)
	// The owner whose Remove asks for confirmation.
	const [removing, setRemoving] = useState<number | null>(null)

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			setKind('guest')
			setLinks(null)
			setCopied(false)
			setConfirming(false)
			setOwners([])
			setEmail('')
			setOutside(false)
			setRemoving(null)
			setDraft(currentPage ? [currentPage] : [])
			element.showModal()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open, currentPage])

	useEffect(() => {
		if (!open) return
		let alive = true
		void read().then((answer) => {
			if (alive) setLinks(answer)
		})
		return () => {
			alive = false
		}
	}, [open, read])

	useEffect(() => {
		if (!open) return
		let alive = true
		void readOwners().then((answer) => {
			if (alive && 'owners' in answer) setOwners(answer.owners)
		})
		return () => {
			alive = false
		}
	}, [open, readOwners])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => onClose()
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	const link = links?.[kind] ?? null
	const ticked = link ? link.pages : draft
	const keep = (kindOf: ShareKind, made: SharedLink | null) => {
		if (made) setLinks((old) => ({ guest: null, reader: null, ...old, [kindOf]: made }))
		return made
	}

	/** Ticking a page sets the pages of an existing link at once; before, it changes the draft. */
	const toggle = (id: string) => {
		const next = ticked.includes(id)
			? ticked.filter((p) => p !== id)
			: pages.map((p) => p.id).filter((p) => p === id || ticked.includes(p))
		if (!link) {
			setDraft(next)
			return
		}
		// A link always shares a page: its last checkbox is disabled.
		if (next.length === 0) return
		// The checkbox follows at once; a refused change gives the link back as it was.
		const kindOf = kind
		const before = link
		keep(kindOf, { ...link, pages: next })
		void set(kindOf, next).then((made) => keep(kindOf, made ?? before))
	}

	/** New link, confirmed: a new token, its address on the clipboard. */
	const newLink = async () => {
		setConfirming(false)
		const kindOf = kind
		const made = keep(kindOf, await regenerate(kindOf))
		if (!made) return
		setCopied(await copy(address(kindOf, made.token)))
	}

	/** Copy link: the link made when it does not exist, its address on the clipboard. */
	const copyLink = async () => {
		const kindOf = kind
		const made = link ?? keep(kindOf, await set(kindOf, draft))
		if (!made) return
		setCopied(await copy(address(kindOf, made.token)))
	}

	/** Add: the address sent to the server; the new list shown and the field emptied. */
	const add = async () => {
		const answer = await addOwner(email.trim())
		// A refused address keeps the field, so that it can be corrected.
		setOutside('refused' in answer && answer.refused === 'not-whitelisted')
		if (!('owners' in answer)) return
		setOwners(answer.owners)
		setEmail('')
	}

	/** Remove, confirmed: the new list; removing oneself ends the board's connection (server). */
	const remove = async (id: number) => {
		setRemoving(null)
		const answer = await removeOwner(id)
		if ('owners' in answer) setOwners(answer.owners)
	}

	return (
		<dialog
			ref={dialog}
			className="help-dialog share-dialog"
			data-testid="share-dialog"
			aria-label={t('share.dialog')}
		>
			<header className="help-header">
				<h2 className="help-title">{t('share.dialog')}</h2>
				<button
					type="button"
					className="help-close"
					aria-label={t('share.close')}
					onClick={() => dialog.current?.close()}
				>
					×
				</button>
			</header>
			<div className="share-body">
				<fieldset className="share-group">
					<legend>{t('share.kind')}</legend>
					{KINDS.map((choice) => (
						<label key={choice.kind} className="share-choice">
							<input
								type="radio"
								name="share-kind"
								checked={kind === choice.kind}
								onChange={() => {
									setKind(choice.kind)
									setCopied(false)
									setConfirming(false)
								}}
							/>
							{t(choice.label)}
						</label>
					))}
				</fieldset>
				<fieldset className="share-group">
					<legend>{t('share.pages')}</legend>
					{pages.map((page) => (
						<label key={page.id} className="share-choice">
							<input
								type="checkbox"
								checked={ticked.includes(page.id)}
								disabled={link !== null && ticked.length === 1 && ticked.includes(page.id)}
								onChange={() => toggle(page.id)}
							/>
							{page.name}
						</label>
					))}
				</fieldset>
				<div className="share-actions">
					<button
						type="button"
						className="share-button"
						disabled={!link && draft.length === 0}
						onClick={() => void copyLink()}
					>
						{t('share.copy')}
					</button>
					<button
						type="button"
						className="share-button"
						disabled={!link}
						onClick={() => {
							setCopied(false)
							setConfirming(true)
						}}
					>
						{t('share.new')}
					</button>
					{copied && (
						<span role="status" className="share-status">
							{t('share.copied')}
						</span>
					)}
				</div>
				{confirming && (
					<div className="share-confirm">
						<p>{t('share.newConfirm')}</p>
						<div className="share-actions">
							<button type="button" className="share-button" onClick={() => void newLink()}>
								{t('share.confirm')}
							</button>
							<button type="button" className="share-button" onClick={() => setConfirming(false)}>
								{t('share.cancel')}
							</button>
						</div>
					</div>
				)}
				<fieldset className="share-group">
					<legend>{t('owners.title')}</legend>
					<ul className="share-owners">
						{owners.map((owner) => {
							const name = owner.name ?? t('owners.notSignedIn')
							return (
								<li key={owner.id} className="share-owner">
									<span data-testid="owner-name">
										{owner.you ? `${name} ${t('owners.you')}` : name}
									</span>
									<button
										type="button"
										className="share-button"
										aria-label={
											owner.name === null
												? t('owners.remove')
												: `${t('owners.remove')} ${owner.name}`
										}
										disabled={owners.length <= 1}
										onClick={() => setRemoving(owner.id)}
									>
										{t('owners.remove')}
									</button>
								</li>
							)
						})}
					</ul>
					{removing !== null && (
						<div className="share-confirm">
							<p>{t('owners.removeConfirm')}</p>
							<div className="share-actions">
								<button
									type="button"
									className="share-button"
									onClick={() => void remove(removing)}
								>
									{t('share.confirm')}
								</button>
								<button type="button" className="share-button" onClick={() => setRemoving(null)}>
									{t('share.cancel')}
								</button>
							</div>
						</div>
					)}
					<form
						className="share-actions"
						onSubmit={(event) => {
							event.preventDefault()
							if (email.trim() !== '') void add()
						}}
					>
						<input
							type="email"
							className="share-email"
							aria-label={t('owners.email')}
							placeholder={t('owners.email')}
							value={email}
							onChange={(event) => setEmail(event.target.value)}
						/>
						<button type="submit" className="share-button" disabled={email.trim() === ''}>
							{t('owners.add')}
						</button>
					</form>
					{outside && (
						<p role="status" className="share-status">
							{t('owners.notWhitelisted')}
						</p>
					)}
				</fieldset>
			</div>
		</dialog>
	)
}
