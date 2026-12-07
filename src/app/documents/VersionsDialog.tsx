import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import type { Refused } from '../collab/documents'
import type { VersionEntry } from '../collab/versions'

/** The calls of the Versions dialog of one board, bound to the session and the board. */
export interface VersionsCalls {
	read: () => Promise<{ versions: VersionEntry[] } | Refused>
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
export function VersionsDialog({ title, t, read, onClose }: Props) {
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

	useEffect(() => {
		let alive = true
		void read().then((answer) => {
			if (!alive) return
			if ('refused' in answer) {
				setMessage(
					answer.refused === 'rate-limited' ? 'versions.rateLimited' : 'versions.readFailed',
				)
			} else {
				setVersions(answer.versions)
			}
		})
		return () => {
			alive = false
		}
	}, [read])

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
				{versions?.length === 0 && <p>{t('versions.empty')}</p>}
				{versions && versions.length > 0 && (
					<ul className="versions-list">
						{versions.map((version) => (
							<li key={version.id} className="versions-row">
								<span className="versions-date">{when.format(new Date(version.time))}</span>
								<button type="button">{t('versions.restore')}</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</dialog>
	)
}
