import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { familyReferenceSize, stepTextSizeRow, TEXT_FAMILIES } from './text-sizes'

/**
 * The pure parts of the Text sizes section of the Properties dialog (change `text-size-defaults`,
 * design D9): the families in their order, the placeholder of an empty row and the steps of a row.
 */

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

describe('The Properties dialog sets the text sizes of the document', () => {
	it('A new document shows every text size empty', () => {
		expect(TEXT_FAMILIES).toEqual([
			'avatarName',
			'markerName',
			'baseTitle',
			'crewTitle',
			'forumTitle',
			'postIt',
			'freeText',
			'shapeLabel',
			'connectorLabel',
			'frameName',
			'legend',
		])
		expect(TEXT_FAMILIES.map((f) => familyReferenceSize(f, kinds))).toEqual([
			8, 8, 14, 14, 14, 72, 16, 16, 14, 12, 12,
		])
	})

	it('Plus in an empty row starts from its placeholder', () => {
		const once = stepTextSizeRow(undefined, 1, 8)
		expect(once).toBe(9)
		expect(stepTextSizeRow(once, 1, 8)).toBe(10)
		expect(stepTextSizeRow(undefined, -1, 72)).toBe(71)
		// The bounds of the control.
		expect(stepTextSizeRow(200, 1, 8)).toBe(200)
		expect(stepTextSizeRow(6, -1, 8)).toBe(6)
	})
})
