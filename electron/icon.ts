export function windowIcon(
	_platform: NodeJS.Platform,
	_packaged: boolean,
	_resourcesPath: string,
	_appDir: string,
): string | undefined {
	throw new Error('not implemented')
}

export function dockIconPath(
	_platform: NodeJS.Platform,
	_packaged: boolean,
	_appDir: string,
): string | undefined {
	throw new Error('not implemented')
}

export function applyDockIcon(
	_dock: { setIcon(path: string): void } | undefined,
	_platform: NodeJS.Platform,
	_packaged: boolean,
	_appDir: string,
): void {
	throw new Error('not implemented')
}
