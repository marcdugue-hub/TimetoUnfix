import { describe, expect, it } from 'vitest'
import { dictionaries } from '../i18n'
import { BEHAVIOR_BUTTON, BEHAVIOR_SWITCHES, FILE_COMMANDS } from './topBar'

/**
 * The command lists of the top bar (changes `top-bar-split` and `top-bar-tidy`, spec `icon-toolbar`,
 * design D1). They are pinned without a browser: the e2e scenarios check what the page renders, these check
 * the order and the dictionaries the page renders it from.
 */
describe('The two command lists of the top bar', () => {
	it('gives the File group exactly New, Open, Save, Save As, Properties, Export and Help in that order', () => {
		// Change `document-properties`, design D8: the Properties command follows Save. Change
		// `save-as-button`, design D1: the Save As command sits between them. Change `image-import`,
		// design D10: the Import image command followed Properties; change `palette-order`, issue
		// #127: it left for the Facilitation tools group of the palette, and Export follows Properties.
		expect(FILE_COMMANDS.map((command) => command.id)).toEqual([
			'new-button',
			'open-button',
			'save-button',
			'save-as-button',
			'properties-button',
			'export-button',
			// Templates, shown only for a signed-in owner online (change `insert-page-template`).
			'templates-button',
			// Help closes the File group (change `top-bar-tidy`, design D2).
			'help-button',
		])
		expect(FILE_COMMANDS.map((command) => command.id)).not.toContain('import-image-button')
	})

	it('gives the settings panel the seven switches in that order, and no Help', () => {
		expect(BEHAVIOR_SWITCHES.map((command) => command.id)).toEqual([
			'non-overlap-switch',
			'member-resize-switch',
			'scale-members-switch',
			'shadows-switch',
			'grid-toggle',
			'snap-toggle',
			'guides-toggle',
		])
		expect(BEHAVIOR_SWITCHES.map((command) => command.id)).not.toContain('help-button')
	})

	it('gives the Display group one settings button named for the behavior settings', () => {
		expect(BEHAVIOR_BUTTON.id).toBe('behavior-button')
		expect(BEHAVIOR_BUTTON.label).toBe('toolbar.behavior')
		expect(BEHAVIOR_BUTTON.icon).toBe('ui-behavior-settings')
		expect(dictionaries.en['toolbar.behavior']).toBe('Behavior settings')
		expect(dictionaries.fr['toolbar.behavior']).toBe('Réglages du comportement')
	})

	it('gives every command a name in both languages', () => {
		for (const command of [...FILE_COMMANDS, ...BEHAVIOR_SWITCHES, BEHAVIOR_BUTTON]) {
			expect(command.label, command.id).toBeTruthy()
			expect(dictionaries.en[command.label] ?? '', command.id).not.toBe('')
			expect(dictionaries.fr[command.label] ?? '', command.id).not.toBe('')
		}
	})

	it('gives every command a name of its own', () => {
		const labels = [...FILE_COMMANDS, ...BEHAVIOR_SWITCHES, BEHAVIOR_BUTTON].map(
			(command) => command.label,
		)
		expect(new Set(labels).size).toBe(labels.length)
	})

	it('gives the top bar no language control', () => {
		const ids = [...FILE_COMMANDS, ...BEHAVIOR_SWITCHES, BEHAVIOR_BUTTON].map(
			(command) => command.id,
		)
		expect(ids).not.toContain('language-button')
	})

	it('gives every command a pictogram, and every switch one per state', () => {
		for (const command of FILE_COMMANDS) expect(command.icon, command.id).toBeTruthy()
		expect(BEHAVIOR_BUTTON.icon).toBeTruthy()
		for (const command of BEHAVIOR_SWITCHES) {
			expect(command.iconOn, command.id).toBeTruthy()
			expect(command.iconOff, command.id).toBeTruthy()
			expect(command.iconOff, command.id).not.toBe(command.iconOn)
		}
	})
})
