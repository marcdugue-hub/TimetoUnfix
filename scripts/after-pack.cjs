// The afterPack hook of electron-builder (change `agent-cli`, design D11): every package carries
// the command-line tool `bin/ttufx` (`bin/ttufx.exe` on Windows). electron-builder only warns when
// the source of an extra resource is missing, so this hook fails the packaging instead. CommonJS:
// electron-builder requires its hooks, and the root package is a module.
const { chmodSync, existsSync, renameSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

/** The file name of the tool on a system (`process.platform` names). */
function cliName(platform) {
	return platform === 'win32' ? 'ttufx.exe' : 'ttufx'
}

/** Throws, naming the missing file and `npm run build:cli`, when the resources lack the tool. */
function checkCli(resources, platform) {
	const file = join(resources, 'bin', cliName(platform))
	if (!existsSync(file)) {
		throw new Error(
			`The package has no command-line tool: ${file} is missing. ` +
				'Run `npm run build:cli` before `npm run package` ' +
				'(on macOS, `npm run build:cli -- --arch x64` and `-- --arch arm64` for the two dmg files).',
		)
	}
}

/** The resources folder of the packed app of an afterPack context. */
function resourcesOf(context) {
	if (context.electronPlatformName === 'darwin' || context.electronPlatformName === 'mas') {
		const app = `${context.packager.appInfo.productFilename}.app`
		return join(context.appOutDir, app, 'Contents', 'Resources')
	}
	return join(context.appOutDir, 'resources')
}

/**
 * On Linux, makes the executable a launcher of the Electron binary, renamed `<executable>.bin`
 * (change `appimage-sandbox`, decision 0100). An AppImage cannot carry the setuid sandbox helper of
 * Chromium, so from an AppImage (an `AppRun` beside the launcher, mounted or extracted) on a system
 * that refuses unprivileged user namespaces, the probe of electron-builder's own AppRun, the binary
 * starts with `--no-sandbox`; elsewhere (the deb) the sandbox stays on. macOS and Windows are left
 * alone.
 */
function writeLauncher(appOutDir, executable, platform) {
	if (platform !== 'linux') return
	const launcher = join(appOutDir, executable)
	renameSync(launcher, `${launcher}.bin`)
	writeFileSync(
		launcher,
		[
			'#!/bin/sh',
			'# TimeToUnfix: an AppImage cannot carry the setuid sandbox helper of Chromium (decision 0100).',
			'here=$(dirname "$(readlink -f "$0")")',
			`if [ -e "$here/AppRun" ] && ! unshare -Ur true 2>/dev/null; then exec "$here/${executable}.bin" --no-sandbox "$@"; fi`,
			`exec "$here/${executable}.bin" "$@"`,
			'',
		].join('\n'),
	)
	chmodSync(launcher, 0o755)
}

/** The hook: checks the resources of the packed app, then writes the launcher on Linux. */
async function afterPack(context) {
	checkCli(resourcesOf(context), context.electronPlatformName)
	writeLauncher(context.appOutDir, context.packager.executableName, context.electronPlatformName)
}

module.exports = afterPack
module.exports.default = afterPack
module.exports.checkCli = checkCli
module.exports.writeLauncher = writeLauncher
