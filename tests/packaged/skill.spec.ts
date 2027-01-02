import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { editorReady, launchPackaged } from './helpers/app'

/** The folder of the skill in the repository (change `agent-skill`, design D5). */
const SKILL = fileURLToPath(new URL('../../assets/agent/skill/timetounfix/', import.meta.url))

/** Every file of a folder, at any depth, as paths relative to it, sorted. */
function filesOf(folder: string, root: string = folder): string[] {
	return readdirSync(folder)
		.flatMap((name) => {
			const path = join(folder, name)
			return statSync(path).isDirectory() ? filesOf(path, root) : [relative(root, path)]
		})
		.sort()
}

test.describe('The package carries the agent skill', () => {
	test('The package holds the agent skill', async () => {
		const packaged = await launchPackaged()
		try {
			await editorReady(packaged.page)
			// Read while the app runs: an AppImage shows its files only then.
			const resources = await packaged.app.evaluate(() => process.resourcesPath)
			const shipped = join(resources, 'skill', 'timetounfix')
			expect(existsSync(join(shipped, 'SKILL.md')), `${shipped}/SKILL.md exists`).toBe(true)
			const expected = filesOf(SKILL)
			expect(filesOf(shipped)).toEqual(expected)
			for (const file of expected) {
				expect(
					readFileSync(join(shipped, file)).equals(readFileSync(join(SKILL, file))),
					file,
				).toBe(true)
			}
		} finally {
			await packaged.app.close()
		}
	})
})
