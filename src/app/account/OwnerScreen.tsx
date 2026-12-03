import type { ReactNode } from 'react'
import type { Key } from '../../i18n'

/**
 * The screen of a board whose owner list does not hold the signed-in owner (change `owner-auth`,
 * design D8): in place of the board, with the account menu to sign out. No network call.
 */
export function OwnerScreen({ t, children }: { t: (key: Key) => string; children?: ReactNode }) {
	return (
		<main className="account-screen" data-testid="owner-screen">
			<div className="account-screen-card">
				<h1>{t('auth.notOwner')}</h1>
				{children}
			</div>
		</main>
	)
}
