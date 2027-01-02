import type { Key } from '../../i18n'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'

/**
 * The screen of a link that does not work (change `guest-links`, design D7): in place of the board
 * when the server answers `link-invalid`, `link-revoked` or `no-shared-page`. No network call.
 */
export function LinkScreen({
	t,
	logo,
}: {
	t: (key: Key) => string
	/** The logo of the server's theme (change `themed-sign-in-screens`), above the title. */
	logo?: Promise<Logo | null>
}) {
	return (
		<main className="account-screen" data-testid="link-screen">
			<div className="account-screen-card">
				<ServerLogo logo={logo} />
				<h1>{t('share.linkGone')}</h1>
			</div>
		</main>
	)
}
