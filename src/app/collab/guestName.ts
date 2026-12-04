/**
 * The name a guest gave at its last join by a link, remembered in the browser (change
 * `guest-links`, design D7). Every access goes through a `Storage`-like parameter.
 */

/** What the module needs of a storage. */
export type NameStorage = Pick<Storage, 'getItem' | 'setItem'>

/** The name this browser gave at its last guest join, or `''`. */
export function rememberedName(_storage: NameStorage | null): string {
	return ''
}

/** Remembers `name` for the next guest join. */
export function rememberName(_storage: NameStorage | null, _name: string): void {}
