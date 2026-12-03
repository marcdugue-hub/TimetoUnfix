/** The first delay before joining a board again, in milliseconds (change `online-client`, D3). */
const FIRST_DELAY = 500
/** The longest delay between two attempts, in milliseconds. */
const LONGEST_DELAY = 10_000

/**
 * The delay before attempt `attempt` (0 first) to join a board again: half a second, doubling at
 * each failed attempt, up to ten seconds. No jitter (design D3).
 */
export function retryDelay(attempt: number): number {
	return Math.min(FIRST_DELAY * 2 ** attempt, LONGEST_DELAY)
}
