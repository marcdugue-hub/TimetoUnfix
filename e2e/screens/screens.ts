/**
 * The screens that `npm run screenshots` captures (change `provider-assets-and-screenshots`,
 * design D5, decision 0141): data only, read by `scripts/screenshots.ts` and captured by
 * `online.screen.ts`, so that the list cannot differ from what is captured.
 */
export interface Screen {
	/** The name of the picture and of the capture test (`<name> [default]`). */
	name: string
	/** An online screen is also captured with the example theme of `deploy/theme/`. */
	online: boolean
	/** What the picture shows. */
	title: string
}

export const SCREENS: readonly Screen[] = []
