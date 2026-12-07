import { useState } from 'react'
import type { Key } from '../../i18n'
import { PrivacyLink } from '../account/PrivacyLink'

/**
 * The name screen of a guest link (change `guest-links`, design D7): in place of the board, a
 * field prefilled with the name this browser gave last, and Join, which stays disabled while the
 * name is blank. The page joins only once Join is pressed. No network call.
 */
export function NameScreen({
	t,
	initial,
	onJoin,
}: {
	t: (key: Key) => string
	initial: string
	onJoin: (name: string) => void
}) {
	const [name, setName] = useState(initial)
	const blank = name.trim() === ''
	return (
		<main className="account-screen" data-testid="name-screen">
			<form
				className="account-screen-card"
				onSubmit={(e) => {
					e.preventDefault()
					if (!blank) onJoin(name.trim())
				}}
			>
				<h1>{t('share.joinTitle')}</h1>
				<label className="account-screen-field">
					{t('share.yourName')}
					<input
						type="text"
						value={name}
						maxLength={80}
						autoComplete="nickname"
						onChange={(e) => setName(e.target.value)}
					/>
				</label>
				<button type="submit" className="account-screen-provider" disabled={blank}>
					{t('share.join')}
				</button>
				<PrivacyLink t={t} />
			</form>
		</main>
	)
}
