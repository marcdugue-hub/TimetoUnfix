import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { KindInfo, ShapeDef } from '../../core-pkg/board'
import init, { Board, kinds } from '../../core-pkg/board'
import { en, type Key } from '../../i18n/en'
import { fr } from '../../i18n/fr'
import { POST_IT_COLORS } from '../colors'

let listed: KindInfo[] = []
let table: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	listed = kinds().kinds
	table = new Board().definitions().kinds
})

describe('Kinds lists the vocabulary of the definitions table', () => {
	it('The names of a kind are those of the interface', () => {
		expect(listed.map((k) => k.kind)).toEqual(table.map((d) => d.key))
		for (const def of table) {
			const entry = listed.find((k) => k.kind === def.key)
			const key = def.nameKey as Key
			expect(entry?.names.en, def.key).toBe(en[key])
			expect(entry?.names.fr, def.key).toBe(fr[key])
		}
	})

	it('The palette of the Post-it is that of the interface', () => {
		const postIt = listed.find((k) => k.kind === 'postIt')
		const palette = (postIt?.palette ?? []).map((c) => ({ name: c.name, hex: c.hex }))
		expect(palette).toEqual(POST_IT_COLORS.map((c) => ({ name: c.key, hex: c.hex })))
	})
})
