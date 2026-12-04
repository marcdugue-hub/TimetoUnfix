import type { Key } from '../../i18n'

/**
 * The screen of a link that does not work (change `guest-links`, design D7): in place of the board
 * when the server answers `link-invalid`, `link-revoked` or `no-shared-page`. No network call.
 */
export function LinkScreen({ t }: { t: (key: Key) => string }) {
	return (
		<main className="account-screen" data-testid="link-screen">
			<div className="account-screen-card">
				<h1>{t('share.linkGone')}</h1>
			</div>
		</main>
	)
}
