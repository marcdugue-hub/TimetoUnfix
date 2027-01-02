import { useRef } from 'react'
import type { Key } from '../../i18n'
import { APPLICATION_CREDIT, CREATOR_NAME, UNFIX_CREDIT } from '../help/credits'

export function DocumentsAbout({ t }: { t: (key: Key) => string }) {
	const dialog = useRef<HTMLDialogElement>(null)
	return (
		<>
			<button
				type="button"
				className="documents-button documents-about-button"
				aria-haspopup="dialog"
				onClick={() => dialog.current?.showModal()}
			>
				{t('about.title')}
			</button>
			<dialog
				ref={dialog}
				className="help-dialog documents-about-dialog"
				aria-labelledby="about-title"
			>
				<header className="help-header">
					<h2 className="help-title" id="about-title">
						{t('about.title')}
					</h2>
					<button
						type="button"
						className="help-close"
						aria-label={t('help.close')}
						onClick={() => dialog.current?.close()}
					>
						×
					</button>
				</header>
				<div className="documents-about-body">
					<p>{t('about.createdBy').replace('{creator}', CREATOR_NAME)}</p>
					<a href="https://lesensdelia.fr/" target="_blank" rel="noopener noreferrer">
						Le Sens de l’IA
					</a>
					<dl>
						<dt>
							<a href={APPLICATION_CREDIT.url} target="_blank" rel="noopener noreferrer">
								{APPLICATION_CREDIT.name}
							</a>
						</dt>
						<dd>{APPLICATION_CREDIT.license}</dd>
						<dt>
							<a href={UNFIX_CREDIT.url} target="_blank" rel="noopener noreferrer">
								{UNFIX_CREDIT.source}
							</a>
						</dt>
						<dd>{UNFIX_CREDIT.license}</dd>
					</dl>
				</div>
			</dialog>
		</>
	)
}
