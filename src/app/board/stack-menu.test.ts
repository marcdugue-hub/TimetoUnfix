import { describe, expect, it } from 'vitest'
import type { StackCommands } from '../../core-pkg/board'
import { dictionaries, type Key, type Language } from '../../i18n'
import { stackMenuItems } from './stack-menu'

/**
 * The items of the context menu of the selection (change `stacking-order`, design D8): pure data
 * that the generic menu draws, so that their order, their shortcuts, their labels and their
 * disabled state need no browser.
 */

const tOf = (language: Language) => (key: Key) => dictionaries[language][key]
const ALL: StackCommands = {
	bringToFront: true,
	bringForward: true,
	sendBackward: true,
	sendToBack: true,
}

describe('The selection has a context menu with the four commands', () => {
	it('the items are the four commands in order with their shortcuts', () => {
		const items = stackMenuItems(tOf('en'), ALL)
		expect(items.map((item) => item.id)).toEqual([
			'bringToFront',
			'bringForward',
			'sendBackward',
			'sendToBack',
		])
		expect(items.map((item) => item.shortcut)).toEqual([']', 'Alt+]', 'Alt+[', '['])
	})
})

describe('An item of the context menu is disabled when it would do nothing', () => {
	it('each item follows its flag', () => {
		const items = stackMenuItems(tOf('en'), {
			bringToFront: false,
			bringForward: true,
			sendBackward: false,
			sendToBack: true,
		})
		expect(items.map((item) => item.disabled)).toEqual([true, false, true, false])
		const none = stackMenuItems(tOf('en'), {
			bringToFront: false,
			bringForward: false,
			sendBackward: false,
			sendToBack: false,
		})
		expect(none.map((item) => item.disabled)).toEqual([true, true, true, true])
	})
})

describe('The context menu follows the language of the document', () => {
	it('The context menu is labelled in French', () => {
		const items = stackMenuItems(tOf('fr'), ALL)
		expect(items.map((item) => item.label)).toEqual([
			'Mettre au premier plan',
			'Avancer',
			'Reculer',
			"Mettre à l'arrière-plan",
		])
		expect(items.map((item) => item.shortcut)).toEqual([']', 'Alt+]', 'Alt+[', '['])
	})

	it('The context menu is labelled in English', () => {
		const items = stackMenuItems(tOf('en'), ALL)
		expect(items.map((item) => item.label)).toEqual([
			'Bring to front',
			'Bring forward',
			'Send backward',
			'Send to back',
		])
	})
})
