// The Agent skill button in the web build (change `agent-skill`): the install needs the desktop
// app, so the button keeps its place and says why, and a press changes nothing.
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	chooseLanguage,
	createShape,
	openEditor,
	openEditorInFrench,
	readDocument,
	readHistory,
	selectedIds,
} from './helpers'

const agentSkillButton = (page: Page) => page.getByTestId('agent-skill-button')
const tooltip = (page: Page) => page.getByRole('tooltip')

/** What a press must leave as it was: the document, the selection and the history. */
async function state(page: Page) {
	return {
		document: await readDocument(page),
		selection: await selectedIds(page),
		history: await readHistory(page),
	}
}

test.use({ locale: 'en-US' })

test.describe('The Agent skill button needs the desktop app', () => {
	test('The button is disabled in the web build', async ({ page }) => {
		await openEditor(page)
		await expect(agentSkillButton(page)).toHaveAttribute('aria-disabled', 'true')
		await expect(agentSkillButton(page)).toHaveAccessibleName('Agent skill')
		await agentSkillButton(page).hover()
		await expect(tooltip(page)).toHaveText('The agent skill needs the desktop app.')
	})

	test('A press in the web build opens nothing', async ({ page }) => {
		await openEditor(page)
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const before = await state(page)
		await agentSkillButton(page).click({ force: true })
		await expect(page.getByTestId('agent-skill-dialog')).toHaveCount(0)
		await agentSkillButton(page).focus()
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('agent-skill-dialog')).toHaveCount(0)
		await expect(page.getByRole('dialog')).toHaveCount(0)
		expect(await state(page)).toEqual(before)
	})
})

test.describe('The agent skill is named in both languages', () => {
	test('The button is named in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await expect(agentSkillButton(page)).toHaveAccessibleName('Skill pour agent')
		await agentSkillButton(page).hover()
		// The tooltip of the web build says why the button is disabled, with the name in it.
		await expect(tooltip(page)).toContainText(/skill pour agent/i)
		await chooseLanguage(page, 'en')
		await expect(agentSkillButton(page)).toHaveAccessibleName('Agent skill')
		await agentSkillButton(page).hover()
		await expect(tooltip(page)).toContainText(/agent skill/i)
	})

	test('The disabled button says why in both languages', async ({ page }) => {
		await openEditorInFrench(page)
		await agentSkillButton(page).hover()
		await expect(tooltip(page)).toHaveText("Le skill pour agent nécessite l'application de bureau.")
		await chooseLanguage(page, 'en')
		await agentSkillButton(page).hover()
		await expect(tooltip(page)).toHaveText('The agent skill needs the desktop app.')
	})
})
