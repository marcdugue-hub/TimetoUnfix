/**
 * The eight colours of the participants of an online board (change `presence`, design D3): the
 * server gives an index, the page draws its colour. Each is dark enough for a white label.
 */
export const PRESENCE_COLORS = [
	'#d93f3f',
	'#2f7de1',
	'#1e9e5a',
	'#c2410c',
	'#8e4ec6',
	'#0e8a9a',
	'#b8860b',
	'#d6409f',
] as const

/** The colour of index `index`, wrapped into the eight. */
export function presenceColor(index: number): string {
	const i = ((Math.trunc(index) % 8) + 8) % 8
	return PRESENCE_COLORS[i] ?? PRESENCE_COLORS[0]
}
