/**
 * The credits of the Licenses and credits tab (change `help-dialog`, design D5). The names, the
 * authors or sources, the license identifiers and the addresses are proper nouns: they are written
 * the same way in both languages and stay out of the dictionaries. `credits.test.ts` reads
 * `package.json`, `assets/README.md` and `assets/pictos/README.md`, so the list cannot invent a
 * license the repository does not hold. A later part of the application adds one entry.
 */

export interface Credit {
	id: string
	/** The name of the part of the application. */
	name: string
	/** Its author or the source it comes from. */
	source: string
	/** The license identifier, as its holders write it. */
	license: string
	/** The address that opens the source outside the application. */
	url: string
}

export const CREATOR_NAME = 'Marc Dugué'

export const APPLICATION_CREDIT: Credit = {
	id: 'application',
	name: 'TimeToUnfix',
	source: `${CREATOR_NAME}, Le sens de l'IA`,
	license: 'MIT OR Apache-2.0',
	url: 'https://github.com/marcdugue-hub/TimetoUnfix',
}

export const UNFIX_CREDIT: Credit = {
	id: 'unfix',
	name: 'unFIX content and diagram conventions',
	source: 'unFIX / M3K',
	license: 'CC BY-NC-SA',
	url: 'https://unfix.com/',
}

export const CREDITS: readonly Credit[] = [
	APPLICATION_CREDIT,
	UNFIX_CREDIT,
	{
		id: 'cards',
		name: 'Official unFIX cards',
		source: 'unFIX / M3K (© M3K)',
		license: 'CC BY-NC-SA',
		url: 'https://unfix.com/',
	},
	{
		id: 'fonts',
		name: 'Inter, Lora, Caveat, JetBrains Mono',
		source: '@fontsource',
		license: 'SIL OFL 1.1',
		url: 'https://fontsource.org/',
	},
	{
		id: 'roboto',
		name: 'Roboto',
		source: '@fontsource',
		license: 'SIL OFL 1.1',
		url: 'https://fontsource.org/fonts/roboto',
	},
	{
		id: 'selawik',
		name: 'Selawik',
		source: 'Microsoft',
		license: 'SIL OFL 1.1',
		url: 'https://github.com/microsoft/Selawik',
	},
	{
		id: 'avatars',
		name: 'Fluent Emoji',
		source: 'Microsoft',
		license: 'MIT',
		url: 'https://github.com/microsoft/fluentui-emoji',
	},
	{
		id: 'lucide',
		name: 'Lucide',
		source: 'lucide.dev',
		license: 'ISC',
		url: 'https://lucide.dev/',
	},
	{
		id: 'tabler',
		name: 'Tabler Icons',
		source: 'tabler.io',
		license: 'MIT',
		url: 'https://tabler.io/icons',
	},
	{
		id: 'drawings',
		name: 'Drawings of TimeToUnfix',
		source: 'TimeToUnfix',
		license: 'MIT',
		url: 'https://github.com/marcdugue-hub/TimetoUnfix',
	},
]
