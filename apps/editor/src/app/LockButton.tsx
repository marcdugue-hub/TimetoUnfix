import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { DIVIDER } from './ShapeStyleToolbar'

interface Props {
	/** True when the selection the bar serves is locked: the button reads Unlock. */
	locked: boolean
	/** Runs the lock command on the whole selection of the bar (change `lock-button-placement`). */
	onLock: () => void
	t: (key: Key) => string
	/** False in the lock bar, where the button is alone (design D2). */
	divider?: boolean
}

/**
 * The lock button that ends every formatting bar (change `lock-button-placement`, design D1): a
 * divider, then one icon button with one test id for every bar. It decides no rule: the press sends
 * the lock command to the gateway and the core makes the one history entry.
 */
export function LockButton({ locked, onLock, t, divider = true }: Props) {
	return (
		<>
			{divider && <span aria-hidden="true" style={DIVIDER} />}
			<IconButton
				label={t(locked ? 'lock.unlock' : 'lock.lock')}
				testId="lock-button"
				onMouseDown={(e) => e.preventDefault()}
				onClick={onLock}
			>
				<UiIcon name={locked ? 'ui-unlock' : 'ui-lock'} />
			</IconButton>
		</>
	)
}
