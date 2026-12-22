import type { Key } from '../../i18n'
import type { Platform } from './key-bindings'

/**
 * The reminder of the path shortcuts shown while a connector shows its path handles (spec
 * `connectors`, change `edit-bezier-connectors`, design D8), in the language of `t`, naming the Alt
 * key Option on macOS.
 */
export function pathHint(_t: (key: Key) => string, _platform: Platform): string {
	throw new Error('not implemented')
}
