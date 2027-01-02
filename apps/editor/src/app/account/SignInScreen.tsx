import type { Key } from '../../i18n'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'
import { PrivacyLink } from './PrivacyLink'
import { ProviderMark } from './ProviderMark'

/** The names of the providers, never translated (spec `i18n`). */
const PROVIDER_NAMES: Record<string, string> = { google: 'Google', microsoft: 'Microsoft' }

/**
 * The sign-in screen of an online board, also the refusal screen with its message (change `owner-auth`, design D8): in place of the board
 * when the server asks for an owner's sign-in, one link per provider of the server, each to the
 * start address `startOf` gives, and no other way in. No network call of its own.
 */
export function SignInScreen({
	t,
	providers,
	startOf,
	message,
	logo,
}: {
	t: (key: Key) => string
	providers: readonly string[]
	startOf: (provider: string) => string
	/** Why the last sign-in did not open the board: the refusal screen, or a failure. */
	message?: Key
	/** The logo of the server's theme (change `server-theme`, design D8), shown above the title. */
	logo?: Promise<Logo | null>
}) {
	return (
		<main className="account-screen" data-testid="sign-in-screen">
			<div className="account-screen-card">
				<ServerLogo logo={logo} />
				<h1>{t('auth.signInTitle')}</h1>
				{message && (
					<p role="alert" className="account-screen-message">
						{t(message)}
					</p>
				)}
				<div className="account-screen-providers">
					{providers
						.filter((p) => p in PROVIDER_NAMES)
						.map((provider) => (
							<a
								key={provider}
								className={`account-screen-provider sign-in-provider sign-in-provider-${provider}`}
								href={startOf(provider)}
							>
								<ProviderMark provider={provider} />
								{t('auth.signInWith').replace('{provider}', PROVIDER_NAMES[provider] ?? provider)}
							</a>
						))}
				</div>
				<PrivacyLink t={t} />
			</div>
		</main>
	)
}
