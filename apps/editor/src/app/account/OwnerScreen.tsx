import type { ReactNode } from 'react'
import type { Key } from '../../i18n'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'

/**
 * The screen of a board whose owner list does not hold the signed-in owner (change `owner-auth`,
 * design D8): in place of the board, with the account menu to sign out. No network call.
 */
export function OwnerScreen({
	t,
	children,
	logo,
}: {
	t: (key: Key) => string
	children?: ReactNode
	/** The logo of the server's theme (change `themed-sign-in-screens`), above the title. */
	logo?: Promise<Logo | null>
}) {
	return (
		<main className="account-screen" data-testid="owner-screen">
			<div className="account-screen-card">
				<ServerLogo logo={logo} />
				<h1>{t('auth.notOwner')}</h1>
				{children}
			</div>
		</main>
	)
}
