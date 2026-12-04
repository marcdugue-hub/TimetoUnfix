import type { Key } from '../../i18n'

/**
 * The screen of a board in the trash (change `documents-page`, design D6): in place of the board,
 * in the browser's language. No network call.
 */
export function TrashScreen({ t }: { t: (key: Key) => string }) {
	return (
		<main className="account-screen" data-testid="trash-screen">
			<div className="account-screen-card">
				<h1>{t('documents.inTrash')}</h1>
			</div>
		</main>
	)
}
