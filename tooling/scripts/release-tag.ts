// Checks that a release tag (`v<version>`) and the version of package.json agree, and says whether
// the tag is a pre-release. Run by Node's type stripping in the release workflow:
//   node tooling/scripts/release-tag.ts v0.1.0
// Pure logic first (`checkReleaseTag`, tested by Vitest), a small CLI entry below.
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export type TagCheck = { ok: true; prerelease: boolean } | { ok: false; message: string }

/** `tag` is the git ref name of the release (`v0.1.0`), `version` the one in package.json. */
export function checkReleaseTag(tag: string, version: string): TagCheck {
	if (!tag.startsWith('v')) {
		return {
			ok: false,
			message: `The release tag "${tag}" must be "v<version>" (package.json says ${version}).`,
		}
	}
	const tagged = tag.slice(1)
	if (tagged !== version) {
		return {
			ok: false,
			message: `The tag ${tag} says version ${tagged}, but package.json says ${version}. Bump the version in a pull request, or tag v${version}.`,
		}
	}
	return { ok: true, prerelease: version.includes('-') }
}

function main(): number {
	const tag = process.argv[2]
	if (!tag) {
		console.error('Usage: node tooling/scripts/release-tag.ts <tag>')
		return 2
	}
	const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
	const result = checkReleaseTag(tag, pkg.version)
	if (!result.ok) {
		console.error(result.message)
		return 1
	}
	console.log(`Tag ${tag} matches package.json ${pkg.version} (pre-release: ${result.prerelease})`)
	const output = process.env.GITHUB_OUTPUT
	if (output) appendFileSync(output, `prerelease=${result.prerelease}\n`)
	return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exitCode = main()
}
