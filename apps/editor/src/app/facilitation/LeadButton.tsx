import { IconButton, UiIcon } from '../IconButton'
import { LEAD_BUTTON } from '../topBar'

interface Props {
	/** The name of the button ("Lead the workshop"). */
	label: string
	/** True while this owner leads. */
	pressed: boolean
	onToggle: (on: boolean) => void
}

/**
 * The toggle of an owner of an online board that makes it the facilitator (change
 * `facilitation`, design D6): an icon button of the Display group (change `online-top-bar`,
 * design D2), its state told by `aria-pressed`. Data and a callback only: it makes no network call.
 */
export function LeadButton({ label, pressed, onToggle }: Props) {
	return (
		<IconButton
			label={label}
			testId={LEAD_BUTTON.id}
			pressed={pressed}
			onClick={() => onToggle(!pressed)}
			// The phone bar lets the pointer through outside its controls; the button takes it.
			style={{ pointerEvents: 'auto' }}
		>
			<UiIcon name={LEAD_BUTTON.icon} />
		</IconButton>
	)
}
