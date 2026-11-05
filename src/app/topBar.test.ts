import { describe, expect, it } from 'vitest'
import { dictionaries } from '../i18n'
import { DISPLAY_COMMANDS, FILE_COMMANDS } from './topBar'

/**
 * The two command lists of the top bar (change `top-bar-split`, spec `icon-toolbar`, design D3).
 * They are pinned without a browser: the e2e scenarios check what the page renders, these check
 * the order and the dictionaries the page renders it from.
 */
describe('The two command lists of the top bar', () => {
	it('gives the File group exactly New, Open, Save, Save As, Properties and Export in that order', () => {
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
		])
		expect(FILE_COMMANDS.map((command) => command.id)).not.toContain('import-image-button')
	})

	it('gives the Display group the seven switches and Help in that order', () => {
		expect(DISPLAY_COMMANDS.map((command) => command.id)).toEqual([
			'non-overlap-switch',
			'member-resize-switch',
			'scale-members-switch',
			'shadows-switch',
			'grid-toggle',
			'snap-toggle',
			'guides-toggle',
			// The Help command closes the group (change `help-dialog`, design D7).
			'help-button',
		])
	})

	it('gives every command a name in both languages', () => {
		for (const command of [...FILE_COMMANDS, ...DISPLAY_COMMANDS]) {
			expect(command.label, command.id).toBeTruthy()
			expect(dictionaries.en[command.label] ?? '', command.id).not.toBe('')
			expect(dictionaries.fr[command.label] ?? '', command.id).not.toBe('')
		}
	})

	it('gives every command a name of its own', () => {
		const labels = [...FILE_COMMANDS, ...DISPLAY_COMMANDS].map((command) => command.label)
		expect(new Set(labels).size).toBe(labels.length)
	})

	it('gives the Display group no language control', () => {
		expect(DISPLAY_COMMANDS.map((command) => command.kind)).not.toContain('language')
		expect(DISPLAY_COMMANDS.map((command) => command.id)).not.toContain('language-button')
	})

	it('gives every command a pictogram, and every switch one per state', () => {
		for (const command of FILE_COMMANDS) expect(command.icon, command.id).toBeTruthy()
		for (const command of DISPLAY_COMMANDS) {
			if (command.kind === 'button') {
				expect(command.icon, command.id).toBeTruthy()
			} else {
				expect(command.iconOn, command.id).toBeTruthy()
				expect(command.iconOff, command.id).toBeTruthy()
				expect(command.iconOff, command.id).not.toBe(command.iconOn)
			}
		}
	})
})
