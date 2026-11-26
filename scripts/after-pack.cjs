// The afterPack hook of electron-builder (change `agent-cli`, design D11). CommonJS: electron-builder
// requires its hooks, and the root package is a module.

/** Throws, naming the missing file and `npm run build:cli`, when the resources lack the tool. */
function checkCli(_resources, _platform) {
	throw new Error('not implemented')
}

/** The hook: checks the resources of the packed app. */
async function afterPack(_context) {
	throw new Error('not implemented')
}

module.exports = afterPack
module.exports.default = afterPack
module.exports.checkCli = checkCli
