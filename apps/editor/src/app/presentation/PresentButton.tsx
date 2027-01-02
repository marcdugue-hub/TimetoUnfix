import { UiIcon } from '../IconButton'
import { useTooltip } from '../Tooltip'

interface Props {
	/** The word of the button. */
	label: string
	/** Why it does nothing, when the document holds no frame; `null` when it is enabled. */
	disabledReason: string | null
	onPresent: () => void
}

/**
 * The Present button of the panel (change `presentation-sequence`, design D12): a play pictogram
 * and its word. Without a frame it stays in the keyboard path (`aria-disabled`), does nothing and
 * its tooltip says why.
 */
export function PresentButton({ label, disabledReason, onPresent }: Props) {
	const { handlers, tooltip } = useTooltip(disabledReason ?? label)
	const disabled = disabledReason !== null
	return (
		<>
			<button
				type="button"
				className="present-button"
				data-testid="presentation-present"
				aria-disabled={disabled ? true : undefined}
				{...handlers}
				onClick={disabled ? undefined : onPresent}
			>
				<UiIcon name="ui-play" size={16} />
				{label}
			</button>
			{tooltip}
		</>
	)
}
