/**
 * The author seed of a local session (change `author-scoped-ids`, design D3): 4 random bytes
 * become 4 characters, the first a lowercase letter, the others lowercase letters or digits, the
 * rule of a seed in `board-core`. The page draws the bytes; the core draws nothing.
 */
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const ALPHANUMERIC = `${LETTERS}0123456789`

export function authorSeed(bytes: Uint8Array): string {
	let seed = LETTERS.charAt((bytes[0] ?? 0) % LETTERS.length)
	for (let i = 1; i < 4; i += 1) {
		seed += ALPHANUMERIC.charAt((bytes[i] ?? 0) % ALPHANUMERIC.length)
	}
	return seed
}

/**
 * The seed a page gives the core when it starts a session (design D3, D4): a drawn one, except
 * under the test hook (`?e2e=1`), where only `authorSeed=<seed>` gives that seed and
 * `authorSeed=auto` the draw; with neither, no seed, and ids keep the plain form.
 */
export function sessionSeed(search: string, draw: () => Uint8Array): string | null {
	const params = new URLSearchParams(search)
	if (!params.has('e2e')) return authorSeed(draw())
	const asked = params.get('authorSeed')
	if (asked === null) return null
	return asked === 'auto' ? authorSeed(draw()) : asked
}
