import type { Key } from '../../i18n'

/**
 * The link "Privacy" of the online screens (change `account-deletion-privacy`, design D9): the
 * privacy page in a new tab, so that the screen stays where it was.
 */
export function PrivacyLink({ t }: { t: (key: Key) => string }) {
	return (
		<a className="privacy-link" href="/privacy" target="_blank" rel="noopener">
			{t('privacy.link')}
		</a>
	)
}
