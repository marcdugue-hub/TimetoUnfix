import type { Key } from '../../i18n'
import type { Platform } from './key-bindings'

/**
 * The reminder of the path shortcuts shown while a connector shows its path handles (spec
 * `connectors`, change `edit-bezier-connectors`, design D8), in the language of `t`, naming the Alt
 * key Option on macOS.
 */
export function pathHint(t: (key: Key) => string, platform: Platform): string {
	return t('connectorPath.hint').replaceAll('{alt}', platform === 'darwin' ? 'Option' : 'Alt')
}
