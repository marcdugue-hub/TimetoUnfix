/**
 * The name a guest gave at its last join by a link, remembered in the browser (change
 * `guest-links`, design D7). Every access goes through a `Storage`-like parameter.
 */

/** The key of the remembered name. */
const KEY = 'ttufx.guestName'

/** What the module needs of a storage. */
export type NameStorage = Pick<Storage, 'getItem' | 'setItem'>

/** The name this browser gave at its last guest join, or `''`. */
export function rememberedName(storage: NameStorage | null): string {
	try {
		return storage?.getItem(KEY) ?? ''
	} catch {
		return ''
	}
}

/** Remembers `name` for the next guest join. */
export function rememberName(storage: NameStorage | null, name: string): void {
	try {
		storage?.setItem(KEY, name)
	} catch {
		// A blocked storage remembers nothing: the field starts empty next time.
	}
}
