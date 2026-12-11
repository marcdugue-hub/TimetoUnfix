import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import type { Refused } from '../collab/documents'
import type { VersionEntry } from '../collab/versions'

/** The calls of the Versions dialog of one board, bound to the session and the board. */
export interface VersionsCalls {
	read: () => Promise<{ versions: VersionEntry[] } | Refused>
	/** Restores version `id`: `null` once done, or the code of the refusal. */
	restore: (id: number) => Promise<string | null>
	/** Creates a version of the board's current state: `null` once done, or the refusal code. */
	create: () => Promise<string | null>
}

interface Props extends VersionsCalls {
	/** The title shown for the board. */
	title: string
	t: (key: Key) => string
	onClose: () => void
}

/**
 * The Versions dialog of a board of the documents page (change `document-versions`, design D9):
 * the versions of the board, newest first. A native `<dialog>` opened with `showModal()`; its
 * calls are props, so that it makes no network call.
 */
export function VersionsDialog({ title, t, read, restore, create, onClose }: Props) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [versions, setVersions] = useState<VersionEntry[] | null>(null)
	const [message, setMessage] = useState<Key | null>(null)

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

	/** Reads the versions again; `alive` tells whether the dialog still wants the answer. */
	const load = useCallback(
		async (alive: () => boolean = () => true) => {
			const answer = await read()
			if (!alive()) return
			if ('refused' in answer) {
				setMessage(
					answer.refused === 'rate-limited' ? 'versions.rateLimited' : 'versions.readFailed',
				)
			} else {
				setVersions(answer.versions)
			}
		},
		[read],
	)

	useEffect(() => {
		let alive = true
		void load(() => alive)
		return () => {
			alive = false
		}
	}, [load])

	/** Restore, confirmed: the version becomes the board's document for everyone (design D9). */
	const restoreVersion = async (id: number) => {
		if (!window.confirm(t('versions.confirm'))) return
		const refused = await restore(id)
		if (refused !== null) {
			setMessage(refused === 'rate-limited' ? 'versions.rateLimited' : 'versions.restoreFailed')
			return
		}
		setMessage('versions.restored')
		await load()
	}

	/** Create a version, without confirmation: nothing is lost (change `manual-version`, D6). */
	const createVersion = async () => {
		const refused = await create()
		if (refused !== null) {
			setMessage(refused === 'rate-limited' ? 'versions.rateLimited' : 'versions.createFailed')
			return
		}
		setMessage('versions.created')
		await load()
	}

	// The date and time of each version, in the browser's language (design D9).
	const when = new Intl.DateTimeFormat(navigator.language, {
		dateStyle: 'medium',
		timeStyle: 'short',
	})
	return (
		<dialog
			ref={dialog}
			className="help-dialog versions-dialog"
			data-testid="versions-dialog"
			aria-label={t('versions.title').replace('{title}', title)}
		>
			<header className="help-header">
				<h2 className="help-title">{t('versions.title').replace('{title}', title)}</h2>
				<button
					type="button"
					className="help-close"
					aria-label={t('versions.close')}
					onClick={() => dialog.current?.close()}
				>
					×
				</button>
			</header>
			<div className="versions-body">
				{message && <p role="status">{t(message)}</p>}
				{versions && (
					<button
						type="button"
						className="documents-button-primary"
						onClick={() => void createVersion()}
					>
						{t('versions.create')}
					</button>
				)}
				{versions?.length === 0 && <p>{t('versions.empty')}</p>}
				{versions && versions.length > 0 && (
					<ul className="versions-list">
						{versions.map((version) => (
							<li key={version.id} className="versions-row">
								<span className="versions-date">{when.format(new Date(version.time))}</span>
								{version.kind === 'before-restore' && (
									<span className="versions-kind">{t('versions.beforeRestore')}</span>
								)}
								{version.kind === 'manual' && (
									<span className="versions-kind">{t('versions.manual')}</span>
								)}
								<button
									type="button"
									className="documents-button"
									onClick={() => void restoreVersion(version.id)}
								>
									{t('versions.restore')}
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</dialog>
	)
}
