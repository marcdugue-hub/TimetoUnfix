// The afterPack hook of electron-builder (change `agent-cli`, design D11): every package carries
// the command-line tool `bin/ttufx` (`bin/ttufx.exe` on Windows). electron-builder only warns when
// the source of an extra resource is missing, so this hook fails the packaging instead. CommonJS:
// electron-builder requires its hooks, and the root package is a module.
const { existsSync } = require('node:fs')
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

/** The hook: checks the resources of the packed app. */
async function afterPack(context) {
	checkCli(resourcesOf(context), context.electronPlatformName)
}

module.exports = afterPack
module.exports.default = afterPack
module.exports.checkCli = checkCli
