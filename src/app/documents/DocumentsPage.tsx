import { useEffect, useState } from 'react'
import { type Key, translate } from '../../i18n'
import { screenLanguage } from '../account/language'
import { SignInScreen } from '../account/SignInScreen'
import type { SessionInfo } from '../collab/auth'

interface Props {
	/** The session of the browser on the server. */
	readSession: () => Promise<SessionInfo>
	/** The address that starts a sign-in with `provider` and comes back to this page. */
	startOf: (provider: string) => string
}

/**
 * The documents page of a signed-in owner (change `documents-page`, design D8): the sign-in
 * screen without a session. In the browser's language (design D10). Its calls are props: it makes
 * no network call.
 */
export function DocumentsPage({ readSession, startOf }: Props) {
	const t = (key: Key) => translate(screenLanguage(navigator.language), key)
	const [session, setSession] = useState<SessionInfo | null>(null)

	useEffect(() => {
		let cancelled = false
		void readSession().then((info) => {
			if (!cancelled) setSession(info)
		})
		return () => {
			cancelled = true
		}
	}, [readSession])

	if (session === null) return null
	if (!session.signedIn) {
		return <SignInScreen t={t} providers={session.providers} startOf={startOf} />
	}
	return <main className="documents-page" data-testid="documents-page" />
}
