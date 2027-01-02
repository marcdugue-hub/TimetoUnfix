import { join, posix, win32 } from 'node:path'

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
	/** The root of the checkout (three levels above `apps/desktop/dist`). */
	checkout: string
	platform: NodeJS.Platform
	arch: string
	exists: (path: string) => boolean
}

/** The name of a system in the folders of `npm run build:cli` (`temp/target/cli/<os>-<arch>`). */
function cliOs(platform: NodeJS.Platform): string {
	if (platform === 'darwin') return 'mac'
	if (platform === 'win32') return 'win'
	return 'linux'
}

/**
 * The folder of the skill, the `ttufx` and the app of this app (design D6): the resources of a
 * package, or the files of the checkout, where the `ttufx` is the first that exists of the output
 * of `npm run build:cli` and `temp/target/release/ttufx`, else the output of `npm run build:cli`.
 */
export function skillPaths(place: SkillPlace): SkillPaths {
	const path = place.platform === 'win32' ? win32 : posix
	const binary = place.platform === 'win32' ? 'ttufx.exe' : 'ttufx'
	if (place.packaged) {
		return {
			source: path.join(place.resourcesPath, 'skill', 'timetounfix'),
			ttufx: path.join(place.resourcesPath, 'bin', binary),
			app: place.execPath,
		}
	}
	const built = path.join(
		place.checkout,
		'temp',
		'target',
		'cli',
		`${cliOs(place.platform)}-${place.arch}`,
		binary,
	)
	const release = path.join(place.checkout, 'temp', 'target', 'release', binary)
	const ttufx = [built, release].find((candidate) => place.exists(candidate)) ?? built
	return {
		source: path.join(place.checkout, 'assets', 'agent', 'skill', 'timetounfix'),
		ttufx,
		app: place.checkout,
	}
}

/**
 * `text` with `{{TTUFX}}` and `{{APP}}` replaced by the two paths, written literally (no pattern
 * replacement, so that `$&` and backslashes stay as they are).
 */
export function fillSkill(text: string, paths: { ttufx: string; app: string }): string {
	return text.split('{{TTUFX}}').join(paths.ttufx).split('{{APP}}').join(paths.app)
}

/** The skills folder of Claude Code in the home folder `home`. */
export function claudeSkillsFolder(home: string): string {
	return join(home, '.claude', 'skills')
}
