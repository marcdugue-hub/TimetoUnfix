import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	badgeControls,
	badgeToolbar,
	base,
	buildTtufx,
	drag,
	eventLog,
	makeBadge,
	makeStar,
	makeTeam,
	openEditor,
	openFile,
	readAssets,
	readGuides,
	readShape,
	readShapes,
	readTtufx,
	saveFile,
	seed,
	seedAsset,
	setBadgeNumber,
	sha256,
	teamFigure,
	toScreen,
} from './helpers'

test.describe('Helpers', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, BASES_ONLY)
	})

	test('makeStar creates the kind it is asked for', async ({ page }) => {
		for (const kind of ['starMaintenance', 'starDisruption'] as const) {
			const id = await makeStar(page, kind, { x: 700, y: 500 })
			expect(await readShape(page, id)).toMatchObject({ kind, w: 28, h: 28 })
		}
	})

	test('makeTeam creates the kind it is asked for', async ({ page }) => {
		for (const [kind, dashed, arrows] of [
			['teamSteady', false, [17.5, 17.5]],
			['teamLiquid', true, [7, 7]],
		] as const) {
			const id = await makeTeam(page, kind, { x: 700, y: 500 })
			expect(await readShape(page, id)).toMatchObject({ kind, w: 56, h: 28 })
			expect(await teamFigure(page, id)).toMatchObject({ dashed, arrows: [...arrows], dots: 4 })
		}
	})

	test('makeBadge creates a badge and setBadgeNumber types its number', async ({ page }) => {
		const id = await makeBadge(page, { x: 700, y: 500 })
		expect(await readShape(page, id)).toMatchObject({
			kind: 'lifecycleBadge',
			number: 1,
			w: 28,
			h: 28,
		})
		await expect(badgeToolbar(page)).toBeVisible()
		await setBadgeNumber(page, 6)
		expect((await readShape(page, id)).number).toBe(6)
		await expect(badgeControls(page).input).toHaveValue('6')
	})

	test('Seed and read round trip', async ({ page }) => {
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.id)).toEqual(['A', 'B', 'C'])
		expect(await readShape(page, 'B')).toMatchObject({ x: 500, y: 100, w: 200, h: 200 })
	})

	test('Document points map to client points', async ({ page }) => {
		const origin = await toScreen(page, { x: 0, y: 0 })
		const moved = await toScreen(page, { x: 100, y: 50 })
		expect(moved.x - origin.x).toBeCloseTo(100, 6)
		expect(moved.y - origin.y).toBeCloseTo(50, 6)
		const box = await page.getByTestId('board').boundingBox()
		expect(origin.x).toBeCloseTo(box?.x ?? Number.NaN, 6)
	})

	test('The guides layer reads empty while no gesture runs', async ({ page }) => {
		expect(await readGuides(page)).toEqual({ lines: [], sizes: [] })
	})

	test('Drag sends real pointer events to the core', async ({ page }) => {
		await drag(page, { x: 100, y: 200 }, { x: 140, y: 200 }, { steps: 5 })
		const types = (await eventLog(page)).map((e) => e.type)
		expect(types[0]).toBe('pointerDown')
		expect(types.filter((t) => t === 'pointerMove')).toHaveLength(5)
		expect(types.at(-1)).toBe('pointerUp')
	})
})

test.describe('File helpers', () => {
	test('A built archive reads back', () => {
		const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
		const id = sha256(png)
		const file = buildTtufx({
			document: { shapes: [base('A', 1, 2)], nextId: 4 },
			assets: { [`${id}.png`]: png },
		})
		const read = readTtufx(file)
		expect(read.names).toEqual(['manifest.json', 'document.json', 'README.md', `assets/${id}.png`])
		expect(read.manifest).toMatchObject({ format: 'ttufx', formatVersion: 1 })
		expect(read.document.nextId).toBe(4)
		expect(read.assets[`${id}.png`]).toEqual(png)
	})

	test('A file goes in through the chooser, opens a window and comes out as a download', async ({
		page,
	}) => {
		// A minimal page with the same test ids as the toolbar, to prove the mechanics of the
		// helpers on this engine: a file chooser in, a new window on the file, a download out.
		const html = `<!doctype html><meta charset="utf-8">
			<input id="f" type="file" hidden>
			<button data-testid="open-button" onclick="document.getElementById('f').click()">Open</button>
			<button data-testid="save-button" onclick="
				const a = document.createElement('a');
				a.href = window.URL.createObjectURL(new Blob([window.__held ?? new Uint8Array()]));
				a.download = window.__name ?? 'none.ttufx';
				document.body.append(a);
				a.click();
				a.remove()">Save</button>
			<script>
				const popup = location.search.includes('popup');
				window.__e2e = { ready: popup, openCount: () => window.__opens ?? 0 };
				document.getElementById('f').addEventListener('change', async (e) => {
					const f = e.target.files[0];
					window.__name = f.name;
					window.__held = new Uint8Array(await f.arrayBuffer());
					window.__opens = (window.__opens ?? 0) + 1;
					window.open('/__file-helpers?popup=1');
				});
			</script>`
		// Served from the origin of the application, as the real page is, to the new window too.
		await page
			.context()
			.route('**/__file-helpers*', (route) =>
				route.fulfill({ contentType: 'text/html', body: html }),
			)
		await page.goto('/__file-helpers')
		const file = buildTtufx({ document: { shapes: [base('A', 1, 2)] } })
		const opened = await openFile(page, file, 'plan.ttufx')
		expect(opened.url()).toContain('popup=1')
		await page.waitForFunction(
			() => (window as unknown as { __name?: string }).__name === 'plan.ttufx',
		)
		const saved = await saveFile(page)
		expect(saved.name).toBe('plan.ttufx')
		expect(saved.bytes).toEqual(file)
	})

	test('Assets seeded through the hook are read back', async ({ page }) => {
		await openEditor(page)
		const bytes = new Uint8Array([1, 2, 3, 4])
		const id = await seedAsset(page, 'image/png', bytes)
		expect(id).toBe(sha256(bytes))
		expect(await readAssets(page)).toEqual([{ id, mime: 'image/png', bytes }])
	})
})
