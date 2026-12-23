import type { Key } from '../../i18n'

/**
 * The reason shown for the refusal `code` of a personal template write (change
 * `personal-page-templates`): a code of the server, or `imagesLoading` when the page still waits
 * for a picture of the board.
 */
export function templateReason(code: string): Key {
	switch (code) {
		case 'quota':
			return 'templates.reasonQuota'
		case 'too-many-templates':
			return 'templates.reasonTooMany'
		case 'too-large':
		case 'too-large-unpacked':
			return 'templates.reasonTooLarge'
		case 'import-running':
			return 'templates.reasonBusy'
		case 'disk-full':
			return 'templates.reasonDisk'
		case 'imagesLoading':
			return 'templates.reasonImages'
		default:
			return 'templates.reasonFailed'
	}
}
