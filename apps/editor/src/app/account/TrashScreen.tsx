import type { Key } from '../../i18n'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'

/**
 * The screen of a board in the trash (change `documents-page`, design D6): in place of the board,
 * in the browser's language. No network call.
 */
export function TrashScreen({
	t,
	logo,
}: {
	t: (key: Key) => string
	/** The logo of the server's theme (change `themed-sign-in-screens`), above the title. */
	logo?: Promise<Logo | null>
}) {
	return (
		<main className="account-screen" data-testid="trash-screen">
			<div className="account-screen-card">
				<ServerLogo logo={logo} />
				<h1>{t('documents.inTrash')}</h1>
			</div>
		</main>
	)
}
