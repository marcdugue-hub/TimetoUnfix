import { join, posix, win32 } from 'node:path'
import { describe, expect, it } from 'vitest'
import { claudeSkillsFolder, fillSkill, type SkillPlace, skillPaths } from './skill'

/** A place of the app; `exists` answers true for the paths of `files` only. */
function place(overrides: Partial<SkillPlace>, files: string[] = []): SkillPlace {
	return {
		packaged: false,
		resourcesPath: '/Applications/TimeToUnfix.app/Contents/Resources',
		execPath: '/Applications/TimeToUnfix.app/Contents/MacOS/TimeToUnfix',
		checkout: '/work/TimetoUnfix',
		platform: 'darwin',
		arch: 'arm64',
		exists: (path) => files.includes(path),
		...overrides,
	}
}

describe('The installed skill names the tools of this app', () => {
	it('The paths of a package', () => {
		const mac = skillPaths(place({ packaged: true }))
		expect(mac).toEqual({
			source: '/Applications/TimeToUnfix.app/Contents/Resources/skill/timetounfix',
			ttufx: '/Applications/TimeToUnfix.app/Contents/Resources/bin/ttufx',
			app: '/Applications/TimeToUnfix.app/Contents/MacOS/TimeToUnfix',
		})
		const windows = skillPaths(
			place({
				packaged: true,
				platform: 'win32',
				arch: 'x64',
				resourcesPath: 'C:\\Program Files\\TimeToUnfix\\resources',
				execPath: 'C:\\Program Files\\TimeToUnfix\\TimeToUnfix.exe',
			}),
		)
		expect(windows).toEqual({
			source: 'C:\\Program Files\\TimeToUnfix\\resources\\skill\\timetounfix',
			ttufx: 'C:\\Program Files\\TimeToUnfix\\resources\\bin\\ttufx.exe',
			app: 'C:\\Program Files\\TimeToUnfix\\TimeToUnfix.exe',
		})
		const linux = skillPaths(
			place({
				packaged: true,
				platform: 'linux',
				arch: 'x64',
				resourcesPath: '/opt/TimeToUnfix/resources',
				execPath: '/opt/TimeToUnfix/TimeToUnfix',
			}),
		)
		expect(linux).toEqual({
			source: '/opt/TimeToUnfix/resources/skill/timetounfix',
			ttufx: '/opt/TimeToUnfix/resources/bin/ttufx',
			app: '/opt/TimeToUnfix/TimeToUnfix',
		})
	})

	it('The paths of a checkout', () => {
		const built = posix.join('/work/TimetoUnfix', 'temp', 'target', 'cli', 'mac-arm64', 'ttufx')
		const release = posix.join('/work/TimetoUnfix', 'temp', 'target', 'release', 'ttufx')
		const source = '/work/TimetoUnfix/assets/agent/skill/timetounfix'
		// A ttufx built by `npm run build:cli`, and also a release build: the first wins.
		expect(skillPaths(place({}, [built, release]))).toEqual({
			source,
			ttufx: built,
			app: '/work/TimetoUnfix',
		})
		// Only temp/target/release/ttufx.
		expect(skillPaths(place({}, [release])).ttufx).toBe(release)
		// None: the output of `npm run build:cli`, which the README says to build.
		expect(skillPaths(place({}, [])).ttufx).toBe(built)
		// The name of the system in the folder of build:cli, and the .exe on Windows.
		const linux = skillPaths(place({ platform: 'linux', arch: 'x64' }, []))
		expect(linux.ttufx).toBe('/work/TimetoUnfix/temp/target/cli/linux-x64/ttufx')
		const windows = skillPaths(
			place({ platform: 'win32', arch: 'x64', checkout: 'C:\\work\\TimetoUnfix' }, [
				win32.join('C:\\work\\TimetoUnfix', 'temp', 'target', 'release', 'ttufx.exe'),
			]),
		)
		expect(windows).toEqual({
			source: 'C:\\work\\TimetoUnfix\\assets\\agent\\skill\\timetounfix',
			ttufx: 'C:\\work\\TimetoUnfix\\temp\\target\\release\\ttufx.exe',
			app: 'C:\\work\\TimetoUnfix',
		})
		expect(
			skillPaths(place({ platform: 'win32', arch: 'x64', checkout: 'C:\\work\\TimetoUnfix' }, []))
				.ttufx,
		).toBe('C:\\work\\TimetoUnfix\\temp\\target\\cli\\win-x64\\ttufx.exe')
	})

	it('A path is written literally', () => {
		const ttufx = 'C:\\My Tools\\$&\\ttufx.exe'
		const app = "/Users/a b/$'/TimeToUnfix $1"
		const text = 'run "{{TTUFX}}" then --app "{{APP}}"; again {{TTUFX}} and {{APP}}.'
		expect(fillSkill(text, { ttufx, app })).toBe(
			`run "${ttufx}" then --app "${app}"; again ${ttufx} and ${app}.`,
		)
	})
})

describe('claudeSkillsFolder', () => {
	it('is the skills folder of Claude Code in the home folder', () => {
		expect(claudeSkillsFolder('/Users/ana')).toBe(join('/Users/ana', '.claude', 'skills'))
	})
})
