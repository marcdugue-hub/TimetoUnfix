import { expect, type Page } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import { boardPage, type SignedInServer, welcomeRoles } from './auth'
import { callServer } from './documents'
import { buildTtufxV2, manifestOf } from './files'

/**
 * The personal templates of an owner (change `personal-page-templates`): its boards made from a
 * file, its templates read and written through the server's routes with the owner's session from
 * the page, and the template editor.
 */

/** A personal template of the listing (`GET /templates`). */
export interface ListedTemplate {
	id: string
	title: string
	page: string
	elements: number
	images: number
	sha256: string
	updated: number
}

/** Sends the bytes `bytes` to the route `path` with the session of the owner of `page`. */
export async function sendBytes(
	page: Page,
	method: string,
	path: string,
	bytes: Uint8Array,
): Promise<{ status: number; json: unknown }> {
	return page.evaluate(
		async ({ method, path, body }) => {
			const session = await (await fetch('/auth/session', { cache: 'no-store' })).json()
			const answer = await fetch(path, {
				method,
				credentials: 'same-origin',
				headers: { 'X-CSRF-Token': session.csrf, 'Content-Type': 'application/octet-stream' },
				body: new Uint8Array(body),
			})
			const text = await answer.text()
			return { status: answer.status, json: text ? JSON.parse(text) : null }
		},
		{ method, path, body: [...bytes] },
	)
}

/** Makes the `.ttufx` file `bytes` a board of the owner of `page`: its name. */
export async function boardFromFile(page: Page, bytes: Uint8Array): Promise<string> {
	const made = await sendBytes(page, 'POST', '/documents/import', bytes)
	expect(made.status).toBe(200)
	return (made.json as { name: string }).name
}

/** Opens the board `name` of `server` in `page` and waits until the server made it the owner. */
export async function openOwnBoard(
	page: Page,
	server: SignedInServer,
	name: string,
): Promise<void> {
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, name))
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await expect.poll(() => roles).toEqual(['owner'])
}

/** The templates of the owner of `page`, as the server lists them. */
export async function listTemplates(page: Page): Promise<ListedTemplate[]> {
	const answer = await callServer(page, 'GET', '/templates')
	expect(answer.status).toBe(200)
	return (answer.json as { templates: ListedTemplate[] }).templates
}

/** The bytes of the file of the template `id` of the owner of `page`. */
export async function templateBytes(page: Page, id: string): Promise<Uint8Array> {
	const bytes = await page.evaluate(async (id) => {
		const session = await (await fetch('/auth/session', { cache: 'no-store' })).json()
		const answer = await fetch(`/templates/${id}`, {
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { 'X-CSRF-Token': session.csrf },
		})
		if (!answer.ok) throw new Error(`template ${id}: ${answer.status}`)
		return [...new Uint8Array(await answer.arrayBuffer())]
	}, id)
	return new Uint8Array(bytes)
}

/** Makes the `.ttufx` file `bytes` a template of the owner of `page`: its id. */
export async function templateFromFile(page: Page, bytes: Uint8Array): Promise<string> {
	const made = await sendBytes(page, 'POST', '/templates/import', bytes)
	expect(made.status).toBe(200)
	return (made.json as { id: string }).id
}

/** The address of the template editor of the template `id` on `server`, with the test hook. */
export function templatePage(server: SignedInServer, id: string): string {
	return `${server.origin}/?e2e=1&template=${encodeURIComponent(id)}`
}

/** A one-page file titled `title` whose page `page` holds `shapes`. */
export function templateFile(title: string, shapes: Shape[] = [], page = 'Page 1'): Uint8Array {
	return buildTtufxV2(
		[{ id: 'page-1', name: page, shapes }],
		{ nextId: 100 },
		{
			manifest: manifestOf({ formatVersion: 2, title }),
		},
	)
}

/** Makes a template of the owner of `page` titled `title` holding `shapes`: its id. */
export async function templateTitled(
	page: Page,
	title: string,
	shapes: Shape[] = [],
): Promise<string> {
	return templateFromFile(page, templateFile(title, shapes))
}

/** The titles of the rows of the card Templates of the documents page, in order. */
export function templateTitles(page: Page) {
	return page.getByRole('region', { name: 'Templates' }).getByTestId('template-title')
}

/** The row of the template titled `title` in the card Templates. */
export function templateRow(page: Page, title: string) {
	return page
		.getByRole('region', { name: 'Templates' })
		.getByRole('listitem')
		.filter({ has: page.getByTestId('template-title').getByText(title, { exact: true }) })
}

/** Opens the template editor of the template `id` of `server` in `page`, ready for gestures. */
export async function openTemplate(page: Page, server: SignedInServer, id: string): Promise<void> {
	await page.goto(templatePage(server, id))
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

/** The title of the template in the top bar of the template editor. */
export function templateName(page: Page) {
	return page.getByTestId('template-name')
}

/** The word "Template" in the top bar of the template editor. */
export function templateLabel(page: Page) {
	return page.getByTestId('template-label')
}

/** The save status in the top bar of the template editor. */
export function templateStatus(page: Page) {
	return page.getByTestId('template-status')
}
