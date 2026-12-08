// Stub (change `cross-browser-smoke`): the cross-browser smoke launcher, written after its test.
export interface SmokeRun {
	command: string
	args: string[]
	env: Record<string, string | undefined>
	shell: boolean
}

export function smokeRun(
	_extra: string[],
	_env: Record<string, string | undefined>,
	_platform: string,
): SmokeRun {
	throw new Error('not implemented')
}
