/**
 * The paths of the agent skill and how its placeholders are filled (spec `agent-skill`, "The
 * installed skill names the tools of this app", change `agent-skill`, design D6). Pure functions,
 * tested without Electron.
 */

/** What the install copies and the two paths it writes into the installed `SKILL.md`. */
export interface SkillPaths {
	/** The folder of the skill to copy. */
	source: string
	/** The absolute path of the `ttufx` of this app. */
	ttufx: string
	/** The absolute path of the app that `ttufx render --app` takes. */
	app: string
}

/** Where the app runs from, as `skillPaths` reads it. */
export interface SkillPlace {
	packaged: boolean
	resourcesPath: string
	execPath: string
	/** The root of the checkout (two levels above `electron/dist`). */
	checkout: string
	platform: NodeJS.Platform
	arch: string
	exists: (path: string) => boolean
}

export function skillPaths(_place: SkillPlace): SkillPaths {
	throw new Error('not implemented')
}

export function fillSkill(_text: string, _paths: { ttufx: string; app: string }): string {
	throw new Error('not implemented')
}

export function claudeSkillsFolder(_home: string): string {
	throw new Error('not implemented')
}
