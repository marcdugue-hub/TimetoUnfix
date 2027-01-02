/**
 * The state of the one Group/Ungroup button of the composition palette (`selection-composition`,
 * design D4): `ungroup` when the selection is exactly one selected group — one unit and one group —
 * and `group` otherwise, which is what the palette is shown for with two units or more. The page
 * reads the pair the core publishes and picks a label, a pictogram and a command; it decides no
 * rule of its own.
 */
export type GroupButtonState = 'group' | 'ungroup'

export function groupButton(units: number, groups: number): GroupButtonState {
	return units === 1 && groups === 1 ? 'ungroup' : 'group'
}
