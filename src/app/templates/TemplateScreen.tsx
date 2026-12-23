import type { Key } from '../../i18n'
import type { ServerLogo as Logo } from '../collab/theme'
import { ServerLogo } from '../theme/ServerLogo'

/**
 * The screen of a template that cannot be opened (change `personal-page-templates`, design D10):
 * shown in place of the template editor when the id is not a template of the signed-in owner, with
 * the way back to the documents page.
 */
export function TemplateScreen({
	t,
	documentsAddress,
	logo,
}: {
	t: (key: Key) => string
	/** The address of the documents page. */
	documentsAddress: string
	/** The logo of the server's theme, above the title. */
	logo?: Promise<Logo | null>
}) {
	return (
		<main className="account-screen" data-testid="template-screen">
			<div className="account-screen-card">
				<ServerLogo logo={logo} />
				<h1>{t('templates.cannotOpen')}</h1>
				<a href={documentsAddress}>{t('account.myBoards')}</a>
			</div>
		</main>
	)
}
