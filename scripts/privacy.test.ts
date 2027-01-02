import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'

test('Development privacy › Agents run without project telemetry hooks or launchers', () => {
	const retired = [
		'.opencode/plugins/telemetry-check.js',
		'ops/telemetry/launch.sh',
		'ops/telemetry/ensure.sh',
	]
	expect(retired.filter((path) => existsSync(path))).toEqual([])
})
