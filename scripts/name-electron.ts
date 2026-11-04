// Gives the Electron bundle of node_modules the product name on macOS, so that the Dock, the menu
// bar, the application switcher and Activity Monitor say TimeToUnfix in the development launch
// (`npm run dev:desktop`), where they would say "Electron" (design D3 of the change app-name).
//   node scripts/name-electron.ts
// Pure text first (`patchPlist`), a small file step (`nameElectron`), a CLI entry below.

export interface NameElectronOptions {
	/** The repository root: the bundle is under `node_modules/electron/dist/Electron.app`. */
	root: string
	platform: NodeJS.Platform
	/** Downloads the Electron binary (the same step as `prepackage`); it may throw. */
	install: () => void
	/** Runs `plutil` with these arguments, for a plist in binary form. */
	plutil: (args: string[]) => void
	/** The name to write; the product name by default. */
	name?: string
}

export interface NameResult {
	changed: boolean
	message: string
}

/** Sets `CFBundleName` and `CFBundleDisplayName` in the XML text of an `Info.plist`. */
export function patchPlist(_xml: string, _name: string): string {
	throw new Error('not implemented')
}

/** Names the Electron bundle of `root`, once and for all. Never throws for a tolerated case. */
export function nameElectron(_options: NameElectronOptions): NameResult {
	throw new Error('not implemented')
}
