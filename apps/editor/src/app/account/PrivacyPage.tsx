import { type ReactNode, useEffect, useState } from 'react'
import { type Key, type Language, translate } from '../../i18n'
import type { PrivacyFacts } from '../collab/privacy'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'

/** `n` days in `language`: "1 day", "30 days". */
function days(t: (key: Key) => string, n: number): string {
	return n === 1 ? t('privacy.day') : t('privacy.days').replace('{n}', String(n))
}

/** The country `code` (ISO 3166-1 alpha-2) named in `language`, or the code itself. */
function countryName(language: Language, code: string): string {
	try {
		return new Intl.DisplayNames(language, { type: 'region' }).of(code) ?? code
	} catch {
		return code
	}
}

/**
 * The privacy page of the online server (change `account-deletion-privacy`, design D9): what the
 * server keeps, what it is used for, where, how long each kind of data is kept (change
 * `privacy-reauth-retention`, design D7), and how to delete it, in the browser's language, the facts of
 * the server's configuration given as a promise. No network call of its own.
 */
export function PrivacyPage({
	language,
	facts,
	logo,
}: {
	language: Language
	facts: Promise<PrivacyFacts | null>
	/** The logo of the server's theme (change `server-theme`, design D8), shown above the title. */
	logo?: Promise<Logo | null>
}) {
	const t = (key: Key) => translate(language, key)
	/** The facts once read: `undefined` while they are read, `null` when the server gave none. */
	const [read, setRead] = useState<PrivacyFacts | null | undefined>(undefined)

	useEffect(() => {
		let cancelled = false
		void facts.then((answer) => {
			if (!cancelled) setRead(answer)
		})
		return () => {
			cancelled = true
		}
	}, [facts])

	useEffect(() => {
		document.title = t('privacy.title')
	})

	if (read === undefined) return null
	const section = (name: Key, children: ReactNode) => (
		<section className="privacy-section" aria-label={t(name)}>
			<h2>{t(name)}</h2>
			{children}
		</section>
	)
	return (
		<main className="privacy-page" data-testid="privacy-page">
			<div className="privacy-content">
				<ServerLogo logo={logo} />
				<h1>{t('privacy.title')}</h1>
				{section(
					'privacy.stored',
					<>
						<p>{t('privacy.storedOwner')}</p>
						<p>{t('privacy.storedBoards')}</p>
						<p>{t('privacy.storedTemplates')}</p>
						<p>{t('privacy.storedFolders')}</p>
						<p>{t('privacy.storedGuest')}</p>
						<p>{t('privacy.storedSession')}</p>
						<p>{t('privacy.storedLogs')}</p>
					</>,
				)}
				{section(
					'privacy.used',
					<>
						<p>{t('privacy.usedOnly')}</p>
						<p>{t('privacy.usedNot')}</p>
					</>,
				)}
				{section(
					'privacy.where',
					<p>
						{read?.country
							? t('privacy.whereText').replace('{country}', countryName(language, read.country))
							: t('privacy.whereUnknown')}
					</p>,
				)}
				{section(
					'privacy.howLong',
					read && (
						<ul>
							<li>{t('privacy.keepAccount')}</li>
							<li>{t('privacy.keepSession').replace('{days}', days(t, read.sessionDays))}</li>
							<li>{t('privacy.keepBoard').replace('{days}', days(t, read.trashDays))}</li>
							<li>{t('privacy.keepVersion').replace('{days}', days(t, read.versionDays))}</li>
							<li>{t('privacy.keepImage').replace('{days}', days(t, read.imageDays))}</li>
							<li>{t('privacy.keepLink')}</li>
							<li>{t('privacy.keepTemplate')}</li>
							<li>{t('privacy.keepFolder')}</li>
							<li>
								{read.logDays === null
									? t('privacy.keepLogsHost')
									: t('privacy.keepLogs').replace('{days}', days(t, read.logDays))}
							</li>
						</ul>
					),
				)}
				{section('privacy.backups', <p>{t('privacy.backupsText')}</p>)}
				{section('privacy.cookies', <p>{t('privacy.cookiesText')}</p>)}
				{section(
					'privacy.deleting',
					<>
						<p>{t('privacy.deletingTemplate')}</p>
						<p>{t('privacy.deletingFolder')}</p>
						<p>{t('privacy.deletingOwner')}</p>
						<p>{t('privacy.deletingGuest')}</p>
					</>,
				)}
				{section('privacy.contact', <p>{read?.contact ?? t('privacy.noContact')}</p>)}
			</div>
		</main>
	)
}
