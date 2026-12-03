import type { Key } from '../../i18n'

/**
 * The banner of an online page whose connection is lost (change `online-client`, design D6): shown
 * while the client reconnects, centred under the top bar.
 */
export function ReconnectBanner({ t }: { t: (key: Key) => string }) {
	return (
		<div
			className="reconnect-banner"
			role="status"
			aria-live="polite"
			data-testid="reconnect-banner"
		>
			{t('online.reconnecting')}
		</div>
	)
}
