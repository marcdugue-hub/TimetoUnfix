import { useCallback, useEffect, useState } from 'react'
import { type Key, translate } from '../../i18n'
import { screenLanguage } from '../account/language'
import { SignInScreen } from '../account/SignInScreen'
import type { SessionInfo } from '../collab/auth'
import type { BoardEntry, DocumentsList, Refused } from '../collab/documents'

/** The calls of the documents page, bound to the session's CSRF token by the wiring. */
export interface DocumentsCalls {
	read: () => Promise<DocumentsList | Refused>
	create: () => Promise<{ name: string } | Refused>
}

interface Props {
	/** The session of the browser on the server. */
	readSession: () => Promise<SessionInfo>
	/** The address that starts a sign-in with `provider` and comes back to this page. */
	startOf: (provider: string) => string
	/** The calls of the page with the CSRF token `csrf`. */
	calls: (csrf: string) => DocumentsCalls
	/** The address of the board `name`. */
	boardAddress: (name: string) => string
	/** Opens the address `address` in place of the page. */
	open: (address: string) => void
}

/**
 * The documents page of a signed-in owner (change `documents-page`, design D8): the backup
 * banner, always visible, and the sections My boards and Shared with me; the sign-in screen
 * without a session. In the browser's language (design D10). Its calls are props: it makes no
 * network call.
 */
export function DocumentsPage({ readSession, startOf, calls, boardAddress, open }: Props) {
	const t = (key: Key) => translate(screenLanguage(navigator.language), key)
	const [session, setSession] = useState<SessionInfo | null>(null)
	const [list, setList] = useState<DocumentsList | null>(null)

	useEffect(() => {
		let cancelled = false
		void readSession().then((info) => {
			if (!cancelled) setSession(info)
		})
		return () => {
			cancelled = true
		}
	}, [readSession])

	const csrf = session?.signedIn ? (session.csrf ?? '') : null
	const reload = useCallback(async () => {
		if (csrf === null) return
		const answer = await calls(csrf).read()
		if (!('refused' in answer)) setList(answer)
	}, [csrf, calls])

	useEffect(() => {
		void reload()
	}, [reload])

	const create = async () => {
		if (csrf === null) return
		const answer = await calls(csrf).create()
		if (!('refused' in answer)) open(boardAddress(answer.name))
	}

	if (session === null) return null
	if (!session.signedIn) {
		return <SignInScreen t={t} providers={session.providers} startOf={startOf} />
	}
	const date = new Intl.DateTimeFormat(navigator.language, { dateStyle: 'medium' })
	const boards = (name: Key, entries: BoardEntry[]) => (
		<section className="documents-section" aria-label={t(name)}>
			<h2>{t(name)}</h2>
			<ul>
				{entries.map((entry) => (
					<li key={entry.name} className="documents-row">
						<a data-testid="board-title" href={boardAddress(entry.name)}>
							{entry.title || t('documents.untitled')}
						</a>
						<span className="documents-date">{date.format(new Date(entry.updated))}</span>
					</li>
				))}
			</ul>
		</section>
	)
	return (
		<main className="documents-page" data-testid="documents-page">
			<p className="documents-banner" role="note">
				{t('documents.banner')}
			</p>
			<div className="documents-toolbar">
				<button type="button" onClick={() => void create()}>
					{t('documents.new')}
				</button>
			</div>
			{list && (
				<div className="documents-list" data-testid="documents-list">
					{boards('documents.mine', list.mine)}
					{boards('documents.shared', list.shared)}
				</div>
			)}
		</main>
	)
}
