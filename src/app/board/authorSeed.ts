/**
 * The author seed of a local session (change `author-scoped-ids`, design D3): 4 random bytes
 * become 4 characters, the first a lowercase letter, the others lowercase letters or digits, the
 * rule of a seed in `board-core`. The page draws the bytes; the core draws nothing.
 */
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const ALPHANUMERIC = `${LETTERS}0123456789`

export function authorSeed(bytes: Uint8Array): string {
	let seed = LETTERS[(bytes[0] ?? 0) % LETTERS.length]
	for (let i = 1; i < 4; i += 1) {
		seed += ALPHANUMERIC[(bytes[i] ?? 0) % ALPHANUMERIC.length]
	}
	return seed
}
