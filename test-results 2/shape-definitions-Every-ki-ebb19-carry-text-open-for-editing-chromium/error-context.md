# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: shape-definitions.spec.ts >> Every kind has a definition >> Only the kinds that carry text open for editing
- Location: e2e/shape-definitions.spec.ts:59:2

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "P"
Received: null
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - application "unFIX board" [ref=e4]
  - toolbar [ref=e15]:
    - button "Open" [ref=e16]
    - button "Save" [ref=e17]
    - group "Shapes" [ref=e18]:
      - button "Base" [ref=e19]
      - button "Turf" [ref=e20]
      - button "Crew bar" [ref=e21]
      - button "Post-it" [ref=e22]
    - 'switch "Bases do not overlap: on" [checked] [ref=e23]'
    - combobox "Language" [ref=e24]:
      - option "English" [selected]
      - option "Français"
```

# Test source

```ts
  1   | import { expect, test } from '@playwright/test'
  2   | import {
  3   | 	bar,
  4   | 	base,
  5   | 	click,
  6   | 	dragShapeBy,
  7   | 	editingId,
  8   | 	openEditor,
  9   | 	postIt,
  10  | 	readShape,
  11  | 	readShapes,
  12  | 	seed,
  13  | 	selectedIds,
  14  | 	toScreen,
  15  | 	turf,
  16  | } from './helpers'
  17  | 
  18  | test.describe('Every kind has a definition', () => {
  19  | 	test.beforeEach(async ({ page }) => {
  20  | 		await openEditor(page)
  21  | 	})
  22  | 
  23  | 	test('The palette lists the defined kinds', async ({ page }) => {
  24  | 		const names = await page.getByTestId('palette').getByRole('button').allTextContents()
  25  | 		expect(names).toEqual(['Base', 'Turf', 'Crew bar', 'Post-it'])
  26  | 	})
  27  | 
  28  | 	test('A free shape is hit on its whole surface', async ({ page }) => {
  29  | 		await seed(page, { shapes: [turf('T', 200, 200, 300, 120)] })
  30  | 		await click(page, { x: 350, y: 260 })
  31  | 		expect(await selectedIds(page)).toEqual(['T'])
  32  | 	})
  33  | 
  34  | 	test('A free shape carries no members and has no footprint', async ({ page }) => {
  35  | 		await seed(page, {
  36  | 			shapes: [base('A', 100, 100), turf('T', 350, 150, 100, 50)],
  37  | 			settings: { nonOverlap: true },
  38  | 		})
  39  | 		await dragShapeBy(page, 'T', { x: -300, y: 0 })
  40  | 		expect(await readShape(page, 'T')).toMatchObject({ x: 50, y: 150 })
  41  | 		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
  42  | 	})
  43  | 
  44  | 	test('A free shape moves alone', async ({ page }) => {
  45  | 		await seed(page, {
  46  | 			shapes: [
  47  | 				base('A', 100, 100),
  48  | 				bar('m1', 'A', 150, 180, 100, 40),
  49  | 				turf('T', 140, 120, 120, 150),
  50  | 			],
  51  | 			settings: { nonOverlap: true },
  52  | 		})
  53  | 		await dragShapeBy(page, 'T', { x: 400, y: 0 }, { x: 200, y: 250 })
  54  | 		expect(await readShape(page, 'T')).toMatchObject({ x: 540, y: 120 })
  55  | 		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
  56  | 		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180 })
  57  | 	})
  58  | 
  59  | 	test('Only the kinds that carry text open for editing', async ({ page }) => {
  60  | 		await seed(page, {
  61  | 			shapes: [
  62  | 				base('A', 100, 100),
  63  | 				bar('m1', 'A', 150, 180, 100, 40),
  64  | 				turf('T', 600, 100, 200, 100),
  65  | 				postIt('P', 600, 300),
  66  | 			],
  67  | 		})
  68  | 		for (const [at, opens] of [
  69  | 			[{ x: 700, y: 150 }, null],
  70  | 			[{ x: 200, y: 200 }, null],
  71  | 			[{ x: 700, y: 400 }, 'P'],
  72  | 		] as const) {
  73  | 			const s = await toScreen(page, at)
  74  | 			await page.mouse.dblclick(s.x, s.y)
> 75  | 			expect(await editingId(page)).toBe(opens)
      |                                  ^ Error: expect(received).toBe(expected) // Object.is equality
  76  | 		}
  77  | 	})
  78  | })
  79  | 
  80  | test.describe('Kinds are drawn from their definition', () => {
  81  | 	test.beforeEach(async ({ page }) => {
  82  | 		await openEditor(page)
  83  | 		await seed(page, {
  84  | 			shapes: [
  85  | 				base('A', 100, 100),
  86  | 				bar('m1', 'A', 150, 180, 100, 40),
  87  | 				turf('T', 500, 100, 200, 100),
  88  | 				postIt('P', 500, 300),
  89  | 			],
  90  | 		})
  91  | 	})
  92  | 
  93  | 	test('A Base is an outline', async ({ page }) => {
  94  | 		const ellipse = page.getByTestId('shape-A').locator('ellipse')
  95  | 		await expect(ellipse).toHaveAttribute('fill', 'none')
  96  | 		await expect(ellipse).toHaveAttribute('stroke', '#000')
  97  | 	})
  98  | 
  99  | 	test('A Crew bar is a filled rounded rectangle', async ({ page }) => {
  100 | 		const rect = page.getByTestId('shape-m1').locator('rect')
  101 | 		await expect(rect).toHaveAttribute('fill', '#fad45a')
  102 | 		await expect(rect).toHaveAttribute('stroke', '#000')
  103 | 		expect(Number(await rect.getAttribute('rx'))).toBeGreaterThan(0)
  104 | 	})
  105 | 
  106 | 	test('A Turf is a grey band', async ({ page }) => {
  107 | 		const rect = page.getByTestId('shape-T').locator('rect')
  108 | 		await expect(rect).toHaveAttribute('fill', '#d9d9d9')
  109 | 		await expect(rect).toHaveAttribute('stroke', '#bfbfbf')
  110 | 		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
  111 | 	})
  112 | 
  113 | 	test('A post-it is a pale yellow square', async ({ page }) => {
  114 | 		const rect = page.getByTestId('shape-P').locator('rect').first()
  115 | 		await expect(rect).toHaveAttribute('fill', '#fff3a0')
  116 | 		await expect(rect).toHaveAttribute('stroke', '#d9c24a')
  117 | 		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
  118 | 	})
  119 | })
  120 | 
```