import type { Key } from '../../i18n'

/** The names of the providers, never translated (spec `i18n`). */
const PROVIDER_NAMES: Record<string, string> = { google: 'Google', microsoft: 'Microsoft' }

/**
 * The sign-in screen of an online board (change `owner-auth`, design D8): in place of the board
 * when the server asks for an owner's sign-in, one link per provider of the server, each to the
 * start address `startOf` gives, and no other way in. No network call of its own.
 */
export function SignInScreen({
	t,
	providers,
	startOf,
}: {
	t: (key: Key) => string
	providers: readonly string[]
	startOf: (provider: string) => string
}) {
	return (
		<main className="account-screen" data-testid="sign-in-screen">
			<div className="account-screen-card">
				<h1>{t('auth.signInTitle')}</h1>
				<div className="account-screen-providers">
					{providers
						.filter((p) => p in PROVIDER_NAMES)
						.map((provider) => (
							<a key={provider} className="account-screen-provider" href={startOf(provider)}>
								{t('auth.signInWith').replace('{provider}', PROVIDER_NAMES[provider] ?? provider)}
							</a>
						))}
				</div>
			</div>
		</main>
	)
}
