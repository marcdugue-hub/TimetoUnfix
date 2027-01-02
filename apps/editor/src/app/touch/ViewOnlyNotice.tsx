import type { Key } from '../../i18n/en'

/** The notice of a phone, which is view only (spec `touch-input`, design D7). */
export function ViewOnlyNotice({ t }: { t: (key: Key) => string }) {
	return (
		<p className="view-only-notice" role="status">
			{t('touch.viewOnly')}
		</p>
	)
}
