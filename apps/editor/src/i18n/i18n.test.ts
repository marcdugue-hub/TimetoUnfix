import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { LIGHT_COLORS, PICKER_COLORS } from '../app/colors'
import init, { Board, type ShapeDef } from '../core-pkg/board'
import { FACE_NAMES, faceName } from './faces'
import { dictionaries, isLanguage, type Key, type Language, translate } from './index'

/** The kinds of the table the core compiles: the names are checked against what is really defined. */
let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

const nameOf = (language: Language, def: ShapeDef) => dictionaries[language][def.nameKey as Key]

describe('The export texts', () => {
	const keys = [
		'toolbar.export',
		'toolbar.exportEmpty',
		'export.title',
		'export.format',
		'export.formatSvg',
		'export.formatPng',
		'export.scale',
		'export.scale1',
		'export.scale2',
		'export.scale4',
		'export.background',
		'export.grid',
		'export.confirm',
		'export.cancel',
		'export.size',
		'export.tooLarge',
		'error.exportFailed',
		'help.shortcut.export',
	] as const

	it.each(['en', 'fr'] as const)('holds every key of the export in %s', (language) => {
		for (const key of keys) {
			expect(dictionaries[language], key).toHaveProperty([key])
			expect(dictionaries[language][key].trim(), key).not.toBe('')
		}
	})

	it('writes the names the spec gives', () => {
		const en = dictionaries.en
		const fr = dictionaries.fr
		expect([en['toolbar.export'], fr['toolbar.export']]).toEqual(['Export', 'Exporter'])
		expect([en['toolbar.exportEmpty'], fr['toolbar.exportEmpty']]).toEqual([
			'Nothing to export',
			'Rien à exporter',
		])
		expect([en['export.background'], fr['export.background']]).toEqual(['Background', 'Fond'])
		expect([en['export.grid'], fr['export.grid']]).toEqual(['Grid', 'Grille'])
		expect([en['export.scale'], fr['export.scale']]).toEqual(['Scale', 'Échelle'])
		expect([en['export.cancel'], fr['export.cancel']]).toEqual(['Cancel', 'Annuler'])
		expect(en['export.size'].replace('{w}', '800').replace('{h}', '400')).toBe('Size: 800 × 400 px')
		expect(fr['export.size'].replace('{w}', '800').replace('{h}', '400')).toBe(
			'Taille : 800 × 400 px',
		)
		expect(en['export.tooLarge']).toBe(
			'This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG.',
		)
		expect(fr['export.tooLarge']).toBe(
			'Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG.',
		)
		expect(en['error.exportFailed']).toBe('The export could not be written.')
		expect(fr['error.exportFailed']).toBe("L'export n'a pas pu être écrit.")
	})
})

describe('Dictionaries', () => {
	it('gives French exactly the keys of English', () => {
		expect(Object.keys(dictionaries.fr).sort()).toEqual(Object.keys(dictionaries.en).sort())
	})

	it('has no empty value', () => {
		for (const [language, dictionary] of Object.entries(dictionaries)) {
			for (const [key, value] of Object.entries(dictionary)) {
				expect(value.trim(), `${language}: ${key}`).not.toBe('')
			}
		}
	})

	it.each(['en', 'fr'] as const)(
		'says why a file could not be written or read, in %s',
		(language) => {
			for (const key of ['error.saveFailed', 'error.readFailed']) {
				expect(dictionaries[language], key).toHaveProperty([key])
			}
			expect(dictionaries[language]['error.saveFailed' as Key]).not.toBe(
				dictionaries[language]['error.readFailed' as Key],
			)
		},
	)

	it('holds the name of every defined kind in both languages', () => {
		// Includes Start and Subprocess.
		expect(kinds).toHaveLength(53)
		for (const def of kinds) {
			expect(dictionaries.en, def.nameKey).toHaveProperty([def.nameKey])
			expect(dictionaries.fr, def.nameKey).toHaveProperty([def.nameKey])
		}
	})

	it('has no name of a kind that is not defined', () => {
		const defined = new Set(kinds.map((d) => d.nameKey))
		const names = Object.keys(dictionaries.en).filter((k) => k.startsWith('kind.'))
		expect(names.filter((k) => !defined.has(k))).toEqual([])
	})

	it.each(['en', 'fr'] as const)('gives the 53 kinds 53 different names in %s', (language) => {
		const names = kinds.map((d) => nameOf(language, d))
		expect(new Set(names).size).toBe(53)
		expect(names.filter((n) => !n)).toEqual([])
	})

	it('names the four Investment Horizon stars after their horizon, in both languages', () => {
		const stars = kinds.filter((d) => d.family === 'annotation' && d.key.startsWith('star'))
		expect(stars.map((d) => dictionaries.en[d.nameKey as Key])).toEqual([
			'Maintenance star',
			'Improvement star',
			'Extension star',
			'Disruption star',
		])
		expect(stars.map((d) => dictionaries.fr[d.nameKey as Key])).toEqual([
			'Étoile Maintenance',
			'Étoile Amélioration',
			'Étoile Extension',
			'Étoile Disruption',
		])
		for (const language of ['en', 'fr'] as const) {
			expect(dictionaries[language]['palette.family.annotation']).toBe('Annotations')
			expect(dictionaries[language]['star.toolbar'].trim()).not.toBe('')
		}
		expect(dictionaries.en['star.toolbar']).toBe('Star type')
		expect(dictionaries.fr['star.toolbar']).toBe("Type d'étoile")
	})

	it('names the four Teaming Options after the cards, in both languages', () => {
		const teams = kinds.filter((d) => d.family === 'teaming')
		expect(teams.map((d) => d.key)).toEqual([
			'teamSteady',
			'teamDynamic',
			'teamMission',
			'teamLiquid',
		])
		expect(teams.map((d) => dictionaries.en[d.nameKey as Key])).toEqual([
			'Steady Team',
			'Dynamic Team',
			'Mission Team',
			'Liquid Team',
		])
		expect(teams.map((d) => dictionaries.fr[d.nameKey as Key])).toEqual([
			'Équipe stable',
			'Équipe dynamique',
			'Équipe à mission',
			'Équipe fluide',
		])
		expect(dictionaries.en['team.toolbar']).toBe('Teaming option')
		expect(dictionaries.fr['team.toolbar']).toBe("Composition d'équipe")
	})

	it('names the Import image button, the image kind and the three refusals in both languages', () => {
		expect(dictionaries.en['toolbar.importImage']).toBe('Import image')
		expect(dictionaries.fr['toolbar.importImage']).toBe('Importer une image')
		expect(dictionaries.en['kind.image']).toBe('Image')
		expect(dictionaries.fr['kind.image']).toBe('Image')
		expect(dictionaries.en['error.imageTooLarge']).toBe('The file is too large (over 20 MB).')
		expect(dictionaries.fr['error.imageTooLarge']).toBe(
			'Le fichier est trop volumineux (plus de 20 Mo).',
		)
		expect(dictionaries.en['error.imageUnsupported']).toBe('This file is not a supported image.')
		expect(dictionaries.fr['error.imageUnsupported']).toBe(
			"Ce fichier n'est pas une image prise en charge.",
		)
		expect(dictionaries.en['error.imageUnsafe']).toBe('This SVG cannot be made safe.')
		expect(dictionaries.fr['error.imageUnsafe']).toBe('Ce SVG ne peut pas être rendu sûr.')
	})

	it('says in both languages that a pasted text was cut', () => {
		expect(dictionaries.en['error.textCut']).toBe('The text was cut to 10 000 characters.')
		expect(dictionaries.fr['error.textCut']).toBe('Le texte a été coupé à 10 000 caractères.')
	})

	it('names the legend and its rows in both languages', () => {
		expect(dictionaries.en['kind.legend']).toBe('Legend')
		expect(dictionaries.fr['kind.legend']).toBe('Légende')
		expect(dictionaries.en['legend.empty']).toBe('No symbol yet')
		expect(dictionaries.fr['legend.empty']).toBe('Aucun symbole')
		expect(dictionaries.en['legend.baseMarker']).toBe('Base marker')
		expect(dictionaries.fr['legend.baseMarker']).toBe('Marqueur de Base')
		expect(dictionaries.en['legend.lead']).toBe('Lead')
		expect(dictionaries.fr['legend.lead']).toBe('Lead')
		expect(dictionaries.en['legend.stage']).toBe('Stage {n}: {name}')
		expect(dictionaries.fr['legend.stage']).toBe('Étape {n} : {name}')
		for (const language of ['en', 'fr'] as const) {
			const text = dictionaries[language]['legend.stage']
			expect(text, language).toContain('{n}')
			expect(text, language).toContain('{name}')
		}
		// The name of the legend differs from the name of every other kind.
		for (const language of ['en', 'fr'] as const) {
			const others = kinds.filter((d) => d.key !== 'legend').map((d) => nameOf(language, d))
			expect(others).not.toContain(dictionaries[language]['kind.legend'])
		}
	})

	it('names the Text sizes section and its eleven rows in both languages', () => {
		const families = [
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
		]
		const names = (language: Language) =>
			families.map((f) => dictionaries[language][`properties.size.${f}` as Key])
		expect(dictionaries.en['properties.textSizes' as Key]).toBe('Text sizes')
		expect(dictionaries.fr['properties.textSizes' as Key]).toBe('Tailles de texte')
		expect(names('en')).toEqual([
			'Avatar names',
			'Base marker names',
			'Base and Turf titles',
			'Crew titles',
			'Forum titles',
			'Post-its',
			'Free texts',
			'Free shapes',
			'Connector labels',
			'Frame names (on screen)',
			'Legend',
		])
		expect(names('fr')).toEqual([
			'Noms des avatars',
			'Noms des marqueurs de Base',
			'Titres des Bases et des Turfs',
			'Titres des Crews',
			'Titres des Forums',
			'Post-its',
			'Textes libres',
			'Formes libres',
			'Étiquettes des connecteurs',
			"Noms des cadres (à l'écran)",
			'Légende',
		])
	})

	it('names the lifecycle badge and its ten stages, in both languages', () => {
		expect(dictionaries.en['kind.lifecycleBadge']).toBe('Lifecycle badge')
		expect(dictionaries.fr['kind.lifecycleBadge']).toBe('Badge de cycle de vie')
		const stage = (language: Language) =>
			Array.from({ length: 10 }, (_, i) => dictionaries[language][`stage.${i + 1}` as Key])
		expect(stage('en')).toEqual([
			'Initiation',
			'Expedition',
			'Formation',
			'Validation',
			'Stabilization',
			'Acceleration',
			'Crystallization',
			'Expansion',
			'Conservation',
			'Termination',
		])
		expect(stage('fr')).toEqual([
			'Initiation',
			'Exploration',
			'Constitution',
			'Validation',
			'Stabilisation',
			'Accélération',
			'Cristallisation',
			'Expansion',
			'Conservation',
			'Fin de vie',
		])
		for (const language of ['en', 'fr'] as const) {
			expect(new Set(stage(language)).size, language).toBe(10)
		}
		expect(dictionaries.en['badge.toolbar']).toBe('Lifecycle stage')
		expect(dictionaries.fr['badge.toolbar']).toBe('Étape du cycle de vie')
		expect(dictionaries.en['badge.previous']).toBe('Previous stage')
		expect(dictionaries.en['badge.next']).toBe('Next stage')
		expect(dictionaries.en['badge.number']).toBe('Stage number')
		expect(dictionaries.fr['badge.previous']).toBe('Étape précédente')
		expect(dictionaries.fr['badge.next']).toBe('Étape suivante')
		expect(dictionaries.fr['badge.number']).toBe("Numéro d'étape")
	})

	it('names the four Turf types in the order of the toolbar', () => {
		const turf = kinds.filter((d) => d.family === 'turf' && !d.legacy)
		expect(turf.map((d) => dictionaries.en[d.nameKey as Key])).toEqual([
			'Team of Teams Turf',
			'House Turf',
			'Product Area Turf',
			'Business Unit Turf',
		])
		expect(turf.map((d) => dictionaries.fr[d.nameKey as Key])).toEqual([
			'Turf Team of Teams',
			'Turf House',
			'Turf Product Area',
			'Turf Business Unit',
		])
	})

	it('names the four avatar tiles', () => {
		const avatars = kinds.filter((d) => d.family === 'person' && d.inPalette)
		expect(avatars.map((d) => dictionaries.en[d.nameKey as Key])).toEqual([
			'Avatar',
			'Slightly smiling avatar',
			'Robot avatar',
			'Lead avatar',
		])
		expect(avatars.map((d) => dictionaries.fr[d.nameKey as Key])).toEqual([
			'Avatar',
			'Avatar légèrement souriant',
			'Avatar robot',
			'Avatar Lead',
		])
	})

	it('names the group that holds the Base and the Turf tiles', () => {
		expect(dictionaries.en['palette.family.baseTurf']).toBe('Base and Turf')
		expect(dictionaries.fr['palette.family.baseTurf']).toBe('Base et Turf')
		// The two group keys that no component reads are gone.
		expect(Object.keys(dictionaries.en)).not.toContain('palette.family.base')
		expect(Object.keys(dictionaries.en)).not.toContain('palette.family.turf')
	})

	it('has no key left for the group of the laser pointer tile', () => {
		// The tile left the palette for the zoom cluster, and its group went with it.
		for (const language of ['en', 'fr'] as const) {
			expect(Object.keys(dictionaries[language]), language).not.toContain('palette.family.laser')
		}
	})

	it.each(['en', 'fr'] as const)(
		'keeps the unFIX term of the family in the name, in %s',
		(language) => {
			const term = { base: 'Base', forum: 'Forum', crew: 'Crew', turf: 'Turf' } as const
			for (const def of kinds) {
				const name = nameOf(language, def)
				if (def.key === 'postIt') expect(name, def.key).toBe('Post-it')
				else if (def.key === 'legend') expect(['Legend', 'Légende'], def.key).toContain(name)
				else if (def.key === 'image') expect(name, def.key).toBe('Image')
				else if (def.key === 'card') expect(['Card', 'Carte'], def.key).toContain(name)
				else if (def.family === 'note') expect(['Text', 'Texte'], def.key).toContain(name)
				else if (def.family === 'person') expect(name, def.key).toMatch(/avatar/i)
				else if (def.family === 'annotation') expect(name, def.key).toMatch(/star|toile|badge/i)
				else if (def.family === 'teaming') expect(name, def.key).toMatch(/team|quipe/i)
				// The free shapes are not unFIX symbols: their names carry no unFIX term (spec
				// `i18n`, change `shapes-core`).
				else if (def.family === 'shape' || def.family === 'connector' || def.family === 'frame')
					// The connector is no unFIX symbol either (V9, change `connectors-model`), nor
					// the frame, a presentation aid (change `frames`).
					for (const t of Object.values(term)) expect(name, def.key).not.toContain(t)
				else expect(name, def.key).toContain(term[def.family])
			}
		},
	)

	it('names the Fully Integrated Base, the Governance Crew and the Regional Forum', () => {
		expect(dictionaries.en['kind.base']).toBe('Fully Integrated Base')
		expect(dictionaries.en['kind.crewGovernance']).toBe('Governance Crew')
		expect(dictionaries.en['kind.forumRegional']).toBe('Regional Forum')
		expect(dictionaries.en['kind.crewBar']).toBe('Value Stream Crew')
	})

	it('translates a qualifier only where the French cards give a term', () => {
		expect(dictionaries.fr['kind.base']).toBe('Base intégrée')
		expect(dictionaries.fr['kind.baseFullySegregated']).toBe('Base fractionnée')
		expect(dictionaries.fr['kind.crewBar']).toBe('Crew chaîne de valeur')
		expect(dictionaries.fr['kind.crewCapability']).toBe('Crew spécialistes')
		expect(dictionaries.fr['kind.forumRegional']).toBe('Forum régional')
		expect(dictionaries.fr['kind.forumBusinessModel']).toBe('Forum Business Model')
	})
})

describe('The toolbar commands', () => {
	const keys = [
		'toolbar.open',
		'toolbar.save',
		'toolbar.fileGroup',
		'toolbar.displayGroup',
		'toolbar.palette',
		'toolbar.nonOverlap',
		'toolbar.memberNonOverlap',
		'toolbar.scaleMembers',
		'toolbar.shadows',
		'toolbar.grid',
		'toolbar.snap',
		'toolbar.guides',
	] as const

	it('names no language control: the key left with the control', () => {
		for (const language of ['en', 'fr'] as const)
			expect(dictionaries[language], language).not.toHaveProperty(['toolbar.language'])
	})

	it('has a name in both languages, and French differs', () => {
		for (const key of keys) {
			expect(dictionaries.en[key], key).toBeTruthy()
			expect(dictionaries.fr[key], key).toBeTruthy()
			expect(dictionaries.fr[key], key).not.toBe(dictionaries.en[key])
		}
	})

	it('names the Save As button in both languages', () => {
		// Change `save-as-button`, spec `i18n`: the words of the File menu entry, without its ellipsis.
		expect(dictionaries.en['toolbar.saveAs']).toBe('Save As')
		expect(dictionaries.fr['toolbar.saveAs']).toBe('Enregistrer sous')
	})

	it('gives the seven switches different names', () => {
		for (const language of ['en', 'fr'] as const) {
			const names = [
				dictionaries[language]['toolbar.nonOverlap'],
				dictionaries[language]['toolbar.memberNonOverlap'],
				dictionaries[language]['toolbar.scaleMembers'],
				dictionaries[language]['toolbar.shadows'],
				dictionaries[language]['toolbar.grid'],
				dictionaries[language]['toolbar.snap'],
				dictionaries[language]['toolbar.guides'],
			]
			expect(new Set(names).size, language).toBe(7)
		}
		expect(dictionaries.en['toolbar.nonOverlap']).toBe('Bases do not overlap')
		expect(dictionaries.en['toolbar.memberNonOverlap']).toBe('Resizing stops at other Bases')
		expect(dictionaries.en['toolbar.scaleMembers']).toBe('Scale members with the Base')
		expect(dictionaries.en['toolbar.shadows']).toBe('Shapes cast a shadow')
		expect(dictionaries.en['toolbar.grid']).toBe('Show the grid')
		expect(dictionaries.en['toolbar.snap']).toBe('Snap to the grid')
		expect(dictionaries.en['toolbar.guides']).toBe('Alignment guides')
		expect(dictionaries.fr['toolbar.grid']).toBe('Afficher la grille')
		expect(dictionaries.fr['toolbar.snap']).toBe('Aligner sur la grille')
		expect(dictionaries.fr['toolbar.guides']).toBe("Repères d'alignement")
	})

	it('has no word for the state of a switch: the icon shows it', () => {
		expect(Object.keys(dictionaries.en)).not.toContain('toolbar.on')
		expect(Object.keys(dictionaries.en)).not.toContain('toolbar.off')
	})
})

describe('The Base toolbar names', () => {
	const fills = [
		'base.fill.none',
		'base.fill.white',
		'base.fill.lightest',
		'base.fill.light',
		'base.fill.medium',
		'base.fill.dark',
		'base.fill.darkest',
	] as const

	it('gives White a name in both languages', () => {
		expect(dictionaries.en['base.fill.white']).toBe('White')
		expect(dictionaries.fr['base.fill.white']).toBe('Blanc')
	})

	it.each(['en', 'fr'] as const)(
		'gives the seven fills seven different names in %s',
		(language) => {
			const names = fills.map((key) => dictionaries[language][key])
			for (const name of names) expect(name.trim()).not.toBe('')
			expect(new Set(names).size).toBe(7)
		},
	)
})

describe('The text controls', () => {
	const keys = Object.keys(dictionaries.en).filter((k) => k.startsWith('text.')) as Key[]

	it('has a label for every button and for the link field', () => {
		const expected = [
			'bold',
			'italic',
			'underline',
			// The strikethrough button (change `text-marks`).
			'strike',
			'h1',
			'h2',
			'h3',
			'bullet',
			'link',
			'linkAddress',
			'alignLeft',
			'alignCenter',
			'alignRight',
			'toolbar',
			// The first group of the text toolbar and of the text tools (`text-style`).
			'options',
			'font',
			'fonts',
			'textColor',
			'textColors',
			// The vertical alignment control (`text-vertical-align`).
			'valign',
			'valignTop',
			'valignMiddle',
			'valignBottom',
			// The text size control (`text-size`).
			'size',
			'sizeDown',
			'sizeUp',
			'sizeAuto',
		].map((name) => `text.${name}`)
		expect([...keys].sort()).toEqual(expected.sort())
	})

	it('has them in French as well as in English, and French differs', () => {
		for (const key of keys) {
			expect(dictionaries.fr[key], key).toBeTruthy()
			expect(dictionaries.fr[key], key).not.toBe(dictionaries.en[key])
		}
	})

	it('names the text size control in both languages', () => {
		// The text size control is named in both languages (change `text-size`).
		expect(dictionaries.fr['text.size']).toBe('Taille du texte')
		expect(dictionaries.en['text.size']).toBe('Text size')
		expect(dictionaries.fr['text.sizeDown']).toBe('Réduire la taille du texte')
		expect(dictionaries.fr['text.sizeUp']).toBe('Augmenter la taille du texte')
		expect(dictionaries.en['text.sizeDown']).toBe('Decrease text size')
		expect(dictionaries.en['text.sizeUp']).toBe('Increase text size')
		expect(dictionaries.fr['text.sizeAuto']).toBe('Taille automatique')
		expect(dictionaries.en['text.sizeAuto']).toBe('Automatic size')
	})

	it('names the Post-it the same in both languages', () => {
		expect(dictionaries.fr['kind.postIt']).toBe('Post-it')
		expect(dictionaries.en['kind.postIt']).toBe('Post-it')
	})

	it('names the free text Text in English and Texte in French, in the Facilitation tools group', () => {
		// The Notes group is renamed Facilitation tools (change `palette-order`, issue #127).
		expect(dictionaries.en['kind.text']).toBe('Text')
		expect(dictionaries.fr['kind.text']).toBe('Texte')
		expect(dictionaries.en['palette.family.facilitation']).toBe('Facilitation tools')
		expect(dictionaries.fr['palette.family.facilitation']).toBe('Outils de facilitation')
		for (const language of ['en', 'fr'] as const) {
			expect(Object.keys(dictionaries[language]), language).not.toContain('palette.family.note')
		}
	})
})

describe('The connector is named in both languages', () => {
	it('names the connector Connector in English and Connecteur in French', () => {
		expect(dictionaries.en['kind.connector' as Key]).toBe('Connector')
		expect(dictionaries.fr['kind.connector' as Key]).toBe('Connecteur')
	})
})

describe('The vertical alignment control is named in both languages', () => {
	const words = (language: 'en' | 'fr') => dictionaries[language] as Record<string, string>

	it('The dictionaries hold the same keys', () => {
		const keys = ['valign', 'valignTop', 'valignMiddle', 'valignBottom'].map((n) => `text.${n}`)
		for (const key of keys) {
			expect(words('en')[key], `en ${key}`).toBeTruthy()
			expect(words('fr')[key], `fr ${key}`).toBeTruthy()
		}
	})

	it('names the group and the three buttons as the spec words them', () => {
		expect(words('en')['text.valign']).toBe('Vertical alignment')
		expect(words('en')['text.valignTop']).toBe('Align text to the top')
		expect(words('en')['text.valignMiddle']).toBe('Align text to the middle')
		expect(words('en')['text.valignBottom']).toBe('Align text to the bottom')
		expect(words('fr')['text.valign']).toBe('Alignement vertical')
		expect(words('fr')['text.valignTop']).toBe('Aligner le texte en haut')
		expect(words('fr')['text.valignMiddle']).toBe('Aligner le texte au milieu')
		expect(words('fr')['text.valignBottom']).toBe('Aligner le texte en bas')
	})
})

describe('Strikethrough', () => {
	it('The strikethrough button has a pictogram and a name', () => {
		const words = (language: 'en' | 'fr') => dictionaries[language] as Record<string, string>
		expect(words('en')['text.strike']).toBe('Strikethrough')
		expect(words('fr')['text.strike']).toBe('Barré')
	})
})

describe('The language of a document', () => {
	it('accepts the two codes of a document and nothing else', () => {
		expect(isLanguage('en')).toBe(true)
		expect(isLanguage('fr')).toBe(true)
	})

	it('refuses anything that is not one of the two codes', () => {
		for (const value of ['de', '', 'FR', 'en-US', 'fr ', undefined, null, 1, true, {}, ['fr']]) {
			expect(isLanguage(value), String(value)).toBe(false)
		}
	})
})

describe('Lookup', () => {
	it('translates by language', () => {
		expect(translate('en', 'toolbar.save')).toBe(dictionaries.en['toolbar.save'])
		expect(translate('fr', 'toolbar.save')).toBe(dictionaries.fr['toolbar.save'])
		expect(translate('fr', 'toolbar.save')).not.toBe(translate('en', 'toolbar.save'))
	})

	it('falls back to English for a missing key, and never shows a key', () => {
		const partial = { en: { 'toolbar.save': 'Save' }, fr: {} }
		expect(translate('fr', 'toolbar.save' as Key, partial)).toBe('Save')
	})
})

describe('The avatar controls', () => {
	const keys = [
		'palette.family.person',
		'kind.avatar',
		'avatar.toolbar',
		'avatar.face',
		'avatar.faces',
		'avatar.role',
		'avatar.name',
		'avatar.delete',
	] as const

	it.each(['en', 'fr'] as const)('are named in %s, with no empty name', (language) => {
		for (const key of keys) expect(dictionaries[language][key].trim(), key).not.toBe('')
	})

	it('call the family Avatars and the tile Avatar in both languages', () => {
		for (const language of ['en', 'fr'] as const) {
			expect(dictionaries[language]['palette.family.person']).toBe('Avatars')
			expect(dictionaries[language]['kind.avatar']).toBe('Avatar')
		}
	})
})

describe('The robot avatar and the face tabs', () => {
	const read = (language: 'en' | 'fr', key: string) =>
		(dictionaries[language] as Record<string, string>)[key]

	it('name the two tabs of the face grid in both languages', () => {
		expect(read('en', 'avatar.tabPeople')).toBe('People')
		expect(read('fr', 'avatar.tabPeople')).toBe('Humain')
		expect(read('en', 'avatar.tabAi')).toBe('AI')
		expect(read('fr', 'avatar.tabAi')).toBe('IA')
	})
})

describe('The composition palette', () => {
	const keys = [
		'compose.toolbar',
		'compose.sameWidth',
		'compose.sameHeight',
		'compose.alignLeft',
		'compose.alignCenter',
		'compose.alignRight',
		'compose.alignTop',
		'compose.alignMiddle',
		'compose.alignBottom',
	] as const
	const commands = keys.slice(1)

	it.each(['en', 'fr'] as const)('names the palette in %s', (language) => {
		expect(dictionaries[language]['compose.toolbar'].trim()).not.toBe('')
	})

	it.each(['en', 'fr'] as const)('names its eight commands in %s', (language) => {
		for (const key of commands) expect(dictionaries[language][key].trim(), key).not.toBe('')
	})

	it.each(['en', 'fr'] as const)(
		'gives the eight commands eight different names in %s',
		(language) => {
			const names = commands.map((key) => dictionaries[language][key])
			expect(new Set(names).size).toBe(8)
		},
	)

	it('names every command in French differently from English', () => {
		for (const key of commands) expect(dictionaries.fr[key], key).not.toBe(dictionaries.en[key])
	})

	it.each(['en', 'fr'] as const)('names Group and Ungroup in %s', (language) => {
		for (const key of ['compose.group', 'compose.ungroup'] as const) {
			expect(dictionaries[language][key].trim(), key).not.toBe('')
		}
	})

	it('names Group and Ungroup as the specification does', () => {
		expect(dictionaries.en['compose.group']).toBe('Group')
		expect(dictionaries.en['compose.ungroup']).toBe('Ungroup')
		expect(dictionaries.fr['compose.group']).toBe('Grouper')
		expect(dictionaries.fr['compose.ungroup']).toBe('Dégrouper')
	})

	it('gives Group and Ungroup names of their own', () => {
		for (const language of ['en', 'fr'] as const) {
			const all = [
				...commands.map((key) => dictionaries[language][key]),
				dictionaries[language]['compose.group'],
				dictionaries[language]['compose.ungroup'],
			]
			expect(new Set(all).size).toBe(all.length)
		}
	})

	it('names the eight commands as the specification does', () => {
		expect(commands.map((key) => dictionaries.en[key])).toEqual([
			'Same width',
			'Same height',
			'Align left',
			'Align center',
			'Align right',
			'Align top',
			'Align middle',
			'Align bottom',
		])
		expect(commands.map((key) => dictionaries.fr[key])).toEqual([
			'Même largeur',
			'Même hauteur',
			'Aligner à gauche',
			'Aligner au centre',
			'Aligner à droite',
			'Aligner en haut',
			'Aligner au milieu',
			'Aligner en bas',
		])
	})
})

describe('The names of the faces', () => {
	const FACES = join(__dirname, '../../../../assets/avatars/smyley/flat')
	const ROBOTS = join(__dirname, '../../../../assets/avatars/robots')
	const stemsOf = (folder: string) =>
		readdirSync(folder)
			.filter((f) => f.endsWith('.svg'))
			.map((f) => f.replace(/\.svg$/, ''))
			.sort()
	const smileys = stemsOf(FACES)
	const robots = stemsOf(ROBOTS)
	// The faces of the grid: the Fluent smileys and the robots (robot-avatars, design D6).
	const stems = [...smileys, ...robots].sort()

	it('are 125 smileys and 12 robots, the faces of the grid', () => {
		expect(smileys).toHaveLength(125)
		expect(robots).toHaveLength(12)
		expect(stems).toHaveLength(137)
	})

	it.each(['en', 'fr'] as const)('give every file a name in %s', (language) => {
		const missing = stems.filter((stem) => !FACE_NAMES[language][stem])
		expect(missing).toEqual([])
	})

	it.each(['en', 'fr'] as const)('name no file that is not in the set, in %s', (language) => {
		const extra = Object.keys(FACE_NAMES[language]).filter((stem) => !stems.includes(stem))
		expect(extra).toEqual([])
	})

	it.each(['en', 'fr'] as const)('are not empty, in %s', (language) => {
		for (const stem of stems) expect(faceName(language, stem).trim(), stem).not.toBe('')
	})

	it.each(['en', 'fr'] as const)('do not repeat within a language, in %s', (language) => {
		const names = stems.map((stem) => faceName(language, stem))
		const repeated = names.filter((name, i) => names.indexOf(name) !== i)
		expect(repeated).toEqual([])
	})

	it('differ between the two languages for most faces', () => {
		const same = stems.filter((stem) => FACE_NAMES.en[stem] === FACE_NAMES.fr[stem])
		expect(same.length).toBeLessThan(20)
	})
})

describe('The page control and its menus are named in both languages', () => {
	/** The words of the page control (change `pages-ui`, design D9), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'pages.control': ['Page: {name}', 'Page : {name}'],
		'pages.list': ['Pages', 'Pages'],
		'pages.create': ['Create a new page', 'Créer une nouvelle page'],
		'pages.actions': ['Actions for {name}', 'Actions de {name}'],
		'pages.rename': ['Rename', 'Renommer'],
		'pages.duplicate': ['Duplicate', 'Dupliquer'],
		'pages.delete': ['Delete', 'Supprimer'],
		'pages.moveUp': ['Move up', 'Monter'],
		'pages.moveDown': ['Move down', 'Descendre'],
		'pages.keepOne': ['A document keeps at least one page', 'Un document garde au moins une page'],
		'pages.alreadyFirst': ['Already the first page', 'Déjà la première page'],
		'pages.alreadyLast': ['Already the last page', 'Déjà la dernière page'],
		'pages.nameField': ['Page name', 'Nom de la page'],
		'pages.deleteTitle': ['Delete page', 'Supprimer la page'],
		'pages.deleteText': [
			'Delete the page “{name}” and everything on it?',
			'Supprimer la page « {name} » et tout son contenu ?',
		],
		'pages.deleteConfirm': ['Delete', 'Supprimer'],
		'pages.deleteCancel': ['Cancel', 'Annuler'],
		'pages.copyName': ['{name} copy', '{name} (copie)'],
	}

	it('The page words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		const named = Object.keys(WORDS).filter((key) => en[key]?.includes('{name}'))
		expect(named.sort()).toEqual(
			['pages.actions', 'pages.control', 'pages.copyName', 'pages.deleteText'].sort(),
		)
		for (const key of named) expect(fr[key], key).toContain('{name}')
	})
})

describe('The background dialog of a page is named in both languages', () => {
	/** The words of the background action and dialog (change `page-background`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'pages.background': ['Background color…', 'Couleur de fond…'],
		'pages.backgroundTitle': [
			'Background color of the page “{name}”',
			'Couleur de fond de la page « {name} »',
		],
		'pages.backgroundDefault': ['Default', 'Par défaut'],
		'pages.backgroundCustom': ['Custom color', 'Couleur personnalisée'],
		'pages.backgroundHex': ['Hex code', 'Code hexadécimal'],
		'pages.backgroundClose': ['Close', 'Fermer'],
		'properties.colorInvalid': [
			'Enter a color as #rrggbb.',
			'Saisissez une couleur au format #rrggbb.',
		],
	}

	it('The background words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
	})
})

describe('The Tools dialog of a page is named in both languages', () => {
	/** The words of the Tools action and dialog (change `page-tool-sets`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'pages.tools': ['Tools…', 'Outils…'],
		'pages.toolsDialog': ['Tools of the page “{name}”', 'Outils de la page « {name} »'],
		'pages.toolsFamily.unfix': ['unFIX', 'unFIX'],
		'pages.toolsFamily.common': ['Common', 'Commun'],
		'pages.toolsFamily.diagram': ['Diagram', 'Diagramme'],
		'pages.toolsFamily.presentation': ['Presentation', 'Présentation'],
		'pages.toolsColumn.owner': ['Owner', 'Propriétaire'],
		'pages.toolsColumn.participants': ['Participants', 'Participants'],
		'pages.toolsSwitch': ['{family} for {column}', '{family} pour {column}'],
		'pages.toolsClose': ['Close', 'Fermer'],
	}

	it('The Tools dialog words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
	})
})

describe('The shape toolbar and the palette colors are named in both languages', () => {
	const names: Record<Language, { picker: string[]; light: string[] }> = {
		en: {
			picker: [
				'Black',
				'Grey',
				'White',
				'Red',
				'Orange',
				'Ochre',
				'Olive',
				'Green',
				'Emerald',
				'Turquoise',
				'Blue',
				'Indigo',
				'Violet',
				'Magenta',
				'Pink',
			],
			light: [
				'Light red',
				'Light orange',
				'Light ochre',
				'Light olive',
				'Light green',
				'Light emerald',
				'Light turquoise',
				'Light blue',
				'Light indigo',
				'Light violet',
				'Light magenta',
				'Light pink',
			],
		},
		fr: {
			picker: [
				'Noir',
				'Gris',
				'Blanc',
				'Rouge',
				'Orange',
				'Ocre',
				'Olive',
				'Vert',
				'Émeraude',
				'Turquoise',
				'Bleu',
				'Indigo',
				'Violet',
				'Magenta',
				'Rose',
			],
			light: [
				'Rouge clair',
				'Orange clair',
				'Ocre clair',
				'Olive clair',
				'Vert clair',
				'Émeraude clair',
				'Turquoise clair',
				'Bleu clair',
				'Indigo clair',
				'Violet clair',
				'Magenta clair',
				'Rose clair',
			],
		},
	}

	it('The fifteen swatch names are different', () => {
		expect(PICKER_COLORS).toHaveLength(15)
		expect(LIGHT_COLORS).toHaveLength(12)
		const keys = [...PICKER_COLORS, ...LIGHT_COLORS].map((swatch) => swatch.nameKey)
		expect(new Set(keys).size).toBe(27)
		for (const language of ['en', 'fr'] as const) {
			const dictionary = dictionaries[language]
			for (const key of keys) {
				expect(dictionary[key]?.trim(), `${language} ${key}`).toBeTruthy()
			}
			const picker = PICKER_COLORS.map((swatch) => dictionary[swatch.nameKey])
			const light = LIGHT_COLORS.map((swatch) => dictionary[swatch.nameKey])
			expect(picker, language).toEqual(names[language].picker)
			expect(light, language).toEqual(names[language].light)
			expect(new Set([...picker, ...light]).size, language).toBe(27)
		}
	})
})

describe('The free shapes and the Shapes group are named in both languages', () => {
	const NAMES = {
		'kind.shapeOval': ['Oval', 'Ovale'],
		'kind.shapeRect': ['Rectangle', 'Rectangle'],
		'kind.shapeDiamond': ['Diamond', 'Losange'],
		'kind.shapeTriangle': ['Triangle', 'Triangle'],
		'kind.shapeStart': ['Start', 'Début'],
		'kind.shapeSubprocess': ['Subprocess', 'Sous-processus'],
		'palette.family.shapes': ['Shapes', 'Formes'],
	} as const

	it('names the six free shapes and the Shapes group in English and in French', () => {
		for (const [key, [en, fr]] of Object.entries(NAMES)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
	})

	it('gives each free shape a key of its own', () => {
		const shapes = kinds.filter((d) => d.family === 'shape')
		expect(shapes.map((d) => d.nameKey)).toEqual([
			'kind.shapeOval',
			'kind.shapeRect',
			'kind.shapeDiamond',
			'kind.shapeTriangle',
			'kind.shapeStart',
			'kind.shapeSubprocess',
		])
	})
})

describe('The shape style bar is named in both languages', () => {
	const NAMES: Record<string, [string, string]> = {
		'shapeStyle.toolbar': ['Shape style', 'Style de la forme'],
		'shapeStyle.stroke': ['Stroke color', 'Couleur du contour'],
		'shapeStyle.strokes': ['Stroke colors', 'Couleurs du contour'],
		'shapeStyle.fill': ['Fill color', 'Couleur de remplissage'],
		'shapeStyle.fills': ['Fill colors', 'Couleurs de remplissage'],
		'shapeStyle.noFill': ['No fill', 'Sans remplissage'],
		'shapeStyle.thickness': ['Thickness', 'Épaisseur'],
		'shapeStyle.thicknesses': ['Thicknesses', 'Épaisseurs'],
		'shapeStyle.thin': ['Thin', 'Fine'],
		'shapeStyle.medium': ['Medium', 'Moyenne'],
		'shapeStyle.thick': ['Thick', 'Épaisse'],
		'shapeStyle.dash': ['Line style', 'Style de trait'],
		'shapeStyle.dashes': ['Line styles', 'Styles de trait'],
		'shapeStyle.solid': ['Solid', 'Continu'],
		'shapeStyle.dashed': ['Dashed', 'Tirets'],
		'shapeStyle.dotted': ['Dotted', 'Pointillés'],
		'shapeStyle.radius': ['Corner radius', 'Arrondi des angles'],
	}

	it('The style bar words are in both dictionaries', () => {
		const read = (language: Language, key: string) =>
			(dictionaries[language] as Record<string, string>)[key]
		for (const [key, [en, fr]] of Object.entries(NAMES)) {
			expect(read('en', key), key).toBe(en)
			expect(read('fr', key), key).toBe(fr)
		}
		const keys = (language: Language) =>
			Object.keys(dictionaries[language]).filter((k) => k.startsWith('shapeStyle.'))
		expect(keys('en').sort()).toEqual(Object.keys(NAMES).sort())
		expect(keys('fr').sort()).toEqual(Object.keys(NAMES).sort())
	})
})

describe('The connector style bar is named in both languages', () => {
	const NAMES: Record<string, [string, string]> = {
		'connectorStyle.toolbar': ['Connector style', 'Style du connecteur'],
		'connectorStyle.stroke': ['Line color', 'Couleur du trait'],
		'connectorStyle.strokes': ['Line colors', 'Couleurs du trait'],
		'connectorStyle.startHead': ['Start arrowhead', 'Pointe de départ'],
		'connectorStyle.startHeads': ['Start arrowheads', 'Pointes de départ'],
		'connectorStyle.endHead': ['End arrowhead', "Pointe d'arrivée"],
		'connectorStyle.endHeads': ['End arrowheads', "Pointes d'arrivée"],
		'connectorStyle.head.none': ['None', 'Aucune'],
		'connectorStyle.head.arrow': ['Open arrow', 'Flèche ouverte'],
		'connectorStyle.head.triangle': ['Filled triangle', 'Triangle plein'],
		'connectorStyle.head.circle': ['Filled circle', 'Rond plein'],
		'connectorStyle.head.diamond': ['Filled diamond', 'Losange plein'],
		'connectorStyle.route': ['Path', 'Tracé'],
		'connectorStyle.routes': ['Paths', 'Tracés'],
		'connectorStyle.route.elbow': ['Right angle', 'Angle droit'],
		'connectorStyle.route.straight': ['Straight', 'Ligne droite'],
		'connectorStyle.route.curve': ['Curve', 'Courbe'],
		// Change `edit-bezier-connectors`: the Reset path button.
		'connectorStyle.resetPath': ['Reset path', 'Réinitialiser le tracé'],
	}

	it('The connector style bar words are in both dictionaries', () => {
		const read = (language: Language, key: string) =>
			(dictionaries[language] as Record<string, string>)[key]
		for (const [key, [en, fr]] of Object.entries(NAMES)) {
			expect(read('en', key), key).toBe(en)
			expect(read('fr', key), key).toBe(fr)
		}
		const keys = (language: Language) =>
			Object.keys(dictionaries[language]).filter((k) => k.startsWith('connectorStyle.'))
		expect(keys('en').sort()).toEqual(Object.keys(NAMES).sort())
		expect(keys('fr').sort()).toEqual(Object.keys(NAMES).sort())
		// The dash style keeps the names of the shape style bar.
		expect(read('en', 'shapeStyle.dash')).toBe('Line style')
		expect(read('fr', 'shapeStyle.dash')).toBe('Style de trait')
	})
})

describe('The frames and the export scope are named in both languages', () => {
	it('The frame keys exist in both dictionaries', () => {
		const wanted: Key[] = [
			'kind.frame',
			'frame.defaultName',
			'frame.nameField',
			'frame.bar',
			'frame.export',
			'properties.presentation',
			'properties.frameRatio',
			'export.scope',
			'export.scopePage',
			'export.scopeSelection',
			'export.scopeFrame',
			'export.frameChoice',
		] as Key[]
		for (const language of ['en', 'fr'] as const) {
			for (const key of wanted) {
				expect((dictionaries[language][key] ?? '').trim(), `${language} ${key}`).not.toBe('')
			}
		}
		expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.fr).sort())
	})
})

describe('The Presentation panel is named in both languages', () => {
	it('The presentation words are in both dictionaries', () => {
		const en = Object.keys(dictionaries.en).sort()
		expect(Object.keys(dictionaries.fr).sort()).toEqual(en)
		const keys = en.filter((k) => k.startsWith('presentation.') || k === 'toolbar.presentation')
		// The button, the heading, the close button, Present and its tooltip, the transition and its
		// two choices, the list, a row, the three buttons with their names and tooltips, the two
		// disabled tooltips, the field, the empty message and the announcement; and the three words
		// of the running presentation (change `presentation-mode`): its region, the announcement of
		// a slide and the highlighter.
		expect(keys).toHaveLength(24)
		for (const key of keys) {
			expect(dictionaries.en[key as Key].trim(), key).not.toBe('')
			expect(dictionaries.fr[key as Key].trim(), key).not.toBe('')
		}
		expect(dictionaries.fr['presentation.slide' as Key]).toBe(
			'Diapositive {number} : {name}, {page}',
		)
		expect(dictionaries.fr['presentation.moved' as Key]).toBe(
			'« {name} » est maintenant en position {position} sur {count}',
		)
	})
})

describe('The presentation is accessible and speaks both languages', () => {
	/** The dictionaries read by any key, so that a missing key is an assertion, not a type error. */
	const words = (language: Language) => dictionaries[language] as Record<string, string | undefined>

	it('The presentation speaks French', () => {
		const pairs: [string, string, string][] = [
			['presentation.region', 'Presentation', 'Présentation'],
			[
				'presentation.announce',
				'Slide {n} of {total}: {name}',
				'Diapositive {n} sur {total} : {name}',
			],
			['presentation.highlighter', 'Highlighter', 'Surligneur'],
			['help.group.presentation', 'Presentation', 'Présentation'],
			['help.shortcut.present', 'Start the presentation', 'Lancer la présentation'],
			['help.shortcut.highlighter', 'Highlighter', 'Surligneur'],
			['help.shortcut.eraseHighlights', 'Erase the highlights', 'Effacer le surlignage'],
		]
		for (const [key, en, fr] of pairs) {
			expect(words('en')[key], key).toBe(en)
			expect(words('fr')[key], key).toBe(fr)
		}
		for (const key of [
			'help.shortcut.nextSlide',
			'help.shortcut.previousSlide',
			'help.shortcut.firstSlide',
			'help.shortcut.lastSlide',
			'help.shortcut.endPresentation',
		]) {
			expect(words('en')[key]?.trim(), key).toBeTruthy()
			expect(words('fr')[key]?.trim(), key).toBeTruthy()
			expect(words('fr')[key], key).not.toBe(words('en')[key])
		}
	})
})

describe('The PDF format needs the desktop application', () => {
	it('Web: the tooltip of the PDF format follows the language', () => {
		expect(dictionaries.en['export.formatPdf' as Key]).toBe('PDF')
		expect(dictionaries.fr['export.formatPdf' as Key]).toBe('PDF')
		expect(dictionaries.en['export.scopePresentation' as Key]).toBe('Presentation')
		expect(dictionaries.fr['export.scopePresentation' as Key]).toBe('Présentation')
		expect(dictionaries.en['export.pdfNeedsDesktop' as Key]).toBe(
			'PDF export needs the desktop application.',
		)
		expect(dictionaries.fr['export.pdfNeedsDesktop' as Key]).toBe(
			"L'export PDF nécessite l'application de bureau.",
		)
	})
})

describe('The document colors are named in both languages', () => {
	it('The document color words are in both dictionaries', () => {
		const word = (language: Language, key: string, n?: number) =>
			(dictionaries[language] as Record<string, string>)[key]?.replace('{n}', String(n))
		const expected: [string, number | undefined, string, string][] = [
			['properties.documentColors', undefined, 'Document colors', 'Couleurs du document'],
			['color.documentColors', undefined, 'Document colors', 'Couleurs du document'],
			['properties.colorChoose', 1, 'Choose color 1', 'Choisir la couleur 1'],
			['properties.colorHex', 2, 'Hex code of color 2', 'Code hexadécimal de la couleur 2'],
			['properties.colorName', 3, 'Name of color 3', 'Nom de la couleur 3'],
			['properties.colorClear', 4, 'Clear color 4', 'Effacer la couleur 4'],
			[
				'properties.colorInvalid',
				undefined,
				'Enter a color as #rrggbb.',
				'Saisissez une couleur au format #rrggbb.',
			],
		]
		for (const [key, n, en, fr] of expected) {
			expect(word('en', key, n), key).toBe(en)
			expect(word('fr', key, n), key).toBe(fr)
		}
	})
})

describe('The sign-in screens are named in both languages (change owner-auth)', () => {
	it('The sign-in words are in both dictionaries', () => {
		const words: Record<string, [string, string]> = {
			'auth.signInTitle': ['Sign in to open this board', 'Connectez-vous pour ouvrir ce tableau'],
			'auth.signInWith': ['Sign in with {provider}', 'Se connecter avec {provider}'],
			'auth.refused': [
				'This account is not an owner of this server. Ask its administrator, or sign in with another account.',
				"Ce compte n'est pas propriétaire sur ce serveur. Demandez à son administrateur, ou connectez-vous avec un autre compte.",
			],
			'auth.notOwner': [
				'This board belongs to another owner.',
				'Ce tableau appartient à un autre propriétaire.',
			],
			'account.button': ['Account: {name}', 'Compte : {name}'],
			'account.name': ['Display name', 'Nom affiché'],
			'account.signOut': ['Sign out', 'Se déconnecter'],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
		for (const language of ['en', 'fr'] as const) {
			const failed = dictionaries[language]['auth.failed' as Key]
			expect(failed?.trim(), language).toBeTruthy()
		}
		expect(dictionaries.fr['auth.failed' as Key]).not.toBe(dictionaries.en['auth.failed' as Key])
	})
})

describe('The screens of a link are named in both languages (change guest-links)', () => {
	it('The sharing words are in both dictionaries', () => {
		const words: Record<string, [string, string]> = {
			'toolbar.share': ['Share', 'Partager'],
			'share.dialog': ['Share', 'Partager'],
			'share.guest': ['Guest (can edit)', 'Invité (peut modifier)'],
			'share.reader': ['Reader (view only)', 'Lecteur (lecture seule)'],
			'share.pages': ['Pages shared', 'Pages partagées'],
			'share.copy': ['Copy link', 'Copier le lien'],
			'share.new': ['New link', 'Nouveau lien'],
			'share.copied': ['Link copied', 'Lien copié'],
			'share.newConfirm': [
				'The current link will stop working. Make a new link?',
				'Le lien actuel cessera de fonctionner. Créer un nouveau lien ?',
			],
			'share.joinTitle': ['Join the board', 'Rejoindre le tableau'],
			'share.yourName': ['Your name', 'Votre nom'],
			'share.join': ['Join', 'Rejoindre'],
			'share.linkGone': [
				'This link no longer works. Ask the owner of the board for a new one.',
				'Ce lien ne fonctionne plus. Demandez-en un nouveau au propriétaire du tableau.',
			],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
		const keys = (language: 'en' | 'fr') =>
			Object.keys(dictionaries[language])
				.filter((k) => k.startsWith('share.'))
				.sort()
		expect(keys('fr')).toEqual(keys('en'))
		for (const key of keys('en')) {
			expect(dictionaries.fr[key as Key]?.trim(), key).toBeTruthy()
		}
	})
})

describe('The owners section of the Share dialog is named in both languages', () => {
	it('The owner words are in both dictionaries', () => {
		const words: Record<string, [string, string]> = {
			'owners.title': ['Owners', 'Propriétaires'],
			'owners.email': ["Owner's e-mail address", 'Adresse e-mail du propriétaire'],
			'owners.add': ['Add', 'Ajouter'],
			'owners.remove': ['Remove', 'Retirer'],
			'owners.you': ['(you)', '(vous)'],
			'owners.notSignedIn': ['Not signed in yet', 'Pas encore connecté'],
			'owners.removeConfirm': [
				'Remove this owner from the board?',
				'Retirer ce propriétaire du tableau ?',
			],
			'owners.notWhitelisted': [
				'This address is not on the list of owners of this server.',
				'Cette adresse ne figure pas dans la liste des propriétaires de ce serveur.',
			],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
		const keys = (language: 'en' | 'fr') =>
			Object.keys(dictionaries[language])
				.filter((k) => k.startsWith('owners.'))
				.sort()
		expect(keys('fr')).toEqual(keys('en'))
		expect(keys('en')).toEqual(Object.keys(words).sort())
	})
})

describe('The documents page is named in both languages', () => {
	/** The words of the documents page (change `documents-page`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'documents.banner': [
			'This server has no backup policy. Remember to export your important boards locally.',
			"Ce serveur ne fait pas l'objet d'une politique de sauvegarde. Pensez à exporter vos boards importants en local.",
		],
		'documents.mine': ['My boards', 'Mes tableaux'],
		'documents.shared': ['Shared with me', 'Partagés avec moi'],
		'documents.trash': ['Trash', 'Corbeille'],
		'documents.search': ['Search boards', 'Rechercher un tableau'],
		'documents.new': ['New board', 'Nouveau tableau'],
		'documents.rename': ['Rename', 'Renommer'],
		'documents.titleField': ['Board title', 'Titre du tableau'],
		'documents.ok': ['OK', 'OK'],
		'documents.duplicate': ['Duplicate', 'Dupliquer'],
		'documents.share': ['Share', 'Partager'],
		'documents.delete': ['Delete', 'Supprimer'],
		'documents.more': ['More', 'Plus'],
		'documents.moreFor': ['More actions for {title}', "Plus d'actions pour {title}"],
		'documents.deleteConfirm': [
			'Move this board to the trash?',
			'Mettre ce tableau à la corbeille ?',
		],
		'documents.restore': ['Restore', 'Restaurer'],
		'documents.forever': ['Delete forever', 'Supprimer définitivement'],
		'documents.foreverConfirm': [
			'Delete this board forever? This cannot be undone.',
			'Supprimer définitivement ce tableau ? Cette action est irréversible.',
		],
		'documents.untitled': ['Untitled board', 'Tableau sans titre'],
		'documents.copyOf': ['Copy of {title}', 'Copie de {title}'],
		'documents.inTrash': [
			'This board is in the trash. Restore it from My boards.',
			'Ce tableau est dans la corbeille. Restaurez-le depuis Mes tableaux.',
		],
		'account.myBoards': ['My boards', 'Mes tableaux'],
		// Change `online-import-export`: the import, its refusals and the download.
		'documents.import': ['Import a board', 'Importer un tableau'],
		'documents.download': ['Download', 'Télécharger'],
		'documents.importRefused': [
			'{file} could not be imported: {reason}',
			"{file} n'a pas pu être importé : {reason}",
		],
		'documents.importInvalid': [
			'it is not a valid TimeToUnfix file.',
			"ce n'est pas un fichier TimeToUnfix valide.",
		],
		'documents.importTooNew': [
			'it was made by a newer version of TimeToUnfix.',
			'il a été créé par une version plus récente de TimeToUnfix.',
		],
		'documents.importQuota': ['your storage quota is full.', 'votre quota de stockage est plein.'],
		'documents.importBadImage': [
			'one of its images is not accepted.',
			"une de ses images n'est pas acceptée.",
		],
		'documents.importTooLarge': ['it is too large.', 'il est trop volumineux.'],
		'documents.importFailed': [
			'the server could not take it.',
			"le serveur n'a pas pu le recevoir.",
		],
		'documents.importRunning': [
			'an import is already running; wait for it to finish.',
			"un import est déjà en cours ; attendez qu'il se termine.",
		],
		// New board from template and Copy to my templates (change `insert-page-template`).
		'documents.fromTemplate': ['New board from template', 'Nouveau tableau depuis un modèle'],
		'documents.close': ['Close', 'Fermer'],
		'documents.fromTemplateRefused': [
			'The board could not be created from the template: {reason}',
			"Le tableau n'a pas pu être créé depuis le modèle : {reason}",
		],
		'documents.copyTemplate': ['Copy to my templates', 'Copier dans mes modèles'],
		'documents.copied': [
			'“{title}” was copied to your templates.',
			'« {title} » a été copié dans vos modèles.',
		],
		'documents.copyRefused': [
			'The template could not be copied: {reason}.',
			"Le modèle n'a pas pu être copié : {reason}.",
		],
	}

	it('The documents words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		const keys = Object.keys(en).filter((k) => k.startsWith('documents.'))
		expect(keys.sort()).toEqual(
			Object.keys(WORDS)
				.filter((k) => k.startsWith('documents.'))
				.sort(),
		)
	})
})

describe('Import and download are named in both languages', () => {
	it('The import and download words are in both dictionaries', () => {
		const keys = [
			'documents.import',
			'documents.download',
			'documents.importRefused',
			'documents.importInvalid',
			'documents.importTooNew',
			'documents.importQuota',
			'documents.importBadImage',
			'documents.importTooLarge',
			'documents.importFailed',
			'error.imagesLoading',
		]
		for (const language of ['en', 'fr'] as const) {
			const dictionary = dictionaries[language] as Record<string, string>
			for (const key of keys) {
				expect(dictionary[key]?.trim() ?? '', `${language} ${key}`).not.toBe('')
			}
		}
	})
})

describe('The presence is named in both languages', () => {
	/** The words of the presence (change `presence`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'presence.list': ['Participants', 'Participants'],
		'presence.you': ['{name} (you)', '{name} (vous)'],
		'presence.owner': ['Owner', 'Propriétaire'],
		'presence.guest': ['Guest', 'Invité'],
		'presence.reader': ['Reader', 'Lecteur'],
		'presence.selectedBy': ['Selected by {name}', 'Sélectionné par {name}'],
		'presence.more': ['{n} more participants', '{n} autres participants'],
	}

	it('The presence words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		const keys = Object.keys(en).filter((k) => k.startsWith('presence.'))
		expect(keys.sort()).toEqual(Object.keys(WORDS).sort())
	})
})

describe('The facilitation is named in both languages', () => {
	/** The words of the facilitation (change `facilitation`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'facilitation.lead': ['Lead the workshop', "Animer l'atelier"],
		'facilitation.following': ['Following {name}', 'Vous suivez {name}'],
	}

	it('The facilitation words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		const keys = Object.keys(en).filter((k) => k.startsWith('facilitation.'))
		expect(keys.sort()).toEqual(Object.keys(WORDS).sort())
	})
})

describe('Versions are named in both languages', () => {
	/** The words of the versions (change `document-versions`), English then French. */
	const WORDS: Record<string, [string, string]> = {
		'versions.button': ['Versions', 'Versions'],
		'versions.title': ['Versions of {title}', 'Versions de {title}'],
		'versions.empty': ['No version yet.', 'Aucune version pour le moment.'],
		'versions.beforeRestore': ['Before restore', 'Avant restauration'],
		'versions.restore': ['Restore', 'Restaurer'],
		'versions.confirm': [
			'Restore this version? The board changes for everyone connected.',
			'Restaurer cette version ? Le tableau change pour toutes les personnes connectées.',
		],
		'versions.restored': ['Version restored.', 'Version restaurée.'],
		'versions.restoreFailed': [
			'The version could not be restored.',
			"La version n'a pas pu être restaurée.",
		],
		'versions.readFailed': [
			'The versions could not be read.',
			"Les versions n'ont pas pu être lues.",
		],
		'versions.rateLimited': [
			'Too many requests. Try again in a minute.',
			'Trop de demandes. Réessayez dans une minute.',
		],
		'versions.close': ['Close', 'Fermer'],
	}

	it('The version words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		const keys = Object.keys(en).filter((k) => k.startsWith('versions.'))
		expect(keys.sort()).toEqual([...Object.keys(WORDS), ...Object.keys(CREATE_WORDS)].sort())
	})
})

/** The words of creating a version (change `manual-version`), English then French. */
const CREATE_WORDS: Record<string, [string, string]> = {
	'versions.create': ['Create a version', 'Créer une version'],
	'versions.created': ['Version created.', 'Version créée.'],
	'versions.createFailed': [
		'The version could not be created.',
		"La version n'a pas pu être créée.",
	],
	'versions.manual': ['Created by hand', 'Créée à la main'],
}

describe('Creating a version is named in both languages', () => {
	it('The words of creating a version are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(CREATE_WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
	})
})

describe('The privacy page is written in both languages', () => {
	/** The keys of the privacy page and its link (change `account-deletion-privacy`). */
	const KEYS = [
		'privacy.link',
		'privacy.title',
		'privacy.stored',
		'privacy.storedOwner',
		'privacy.storedBoards',
		'privacy.storedTemplates',
		'privacy.storedGuest',
		'privacy.storedLogs',
		'privacy.storedSession',
		'privacy.used',
		'privacy.usedOnly',
		'privacy.usedNot',
		'privacy.where',
		'privacy.whereText',
		'privacy.whereUnknown',
		'privacy.howLong',
		'privacy.keepAccount',
		'privacy.keepSession',
		'privacy.keepBoard',
		'privacy.keepVersion',
		'privacy.keepImage',
		'privacy.keepLink',
		'privacy.keepTemplate',
		// Change `board-folders`.
		'privacy.storedFolders',
		'privacy.keepFolder',
		'privacy.deletingFolder',
		'privacy.keepLogs',
		'privacy.keepLogsHost',
		'privacy.day',
		'privacy.days',
		'privacy.backups',
		'privacy.backupsText',
		'privacy.cookies',
		'privacy.cookiesText',
		'privacy.deleting',
		'privacy.deletingTemplate',
		'privacy.deletingOwner',
		'privacy.deletingGuest',
		'privacy.contact',
		'privacy.noContact',
	]

	it('The privacy words are in both dictionaries', () => {
		for (const language of ['en', 'fr'] as const) {
			const dictionary = dictionaries[language] as Record<string, string>
			for (const key of KEYS) {
				expect(dictionary[key]?.trim() ?? '', `${language} ${key}`).not.toBe('')
			}
			const keys = Object.keys(dictionary).filter((k) => k.startsWith('privacy.'))
			expect(keys.sort(), language).toEqual([...KEYS].sort())
		}
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		expect([en['privacy.title'], fr['privacy.title']]).toEqual(['Privacy', 'Confidentialité'])
		expect([en['privacy.noContact'], fr['privacy.noContact']]).toEqual([
			'This server states no contact.',
			"Ce serveur n'indique aucun contact.",
		])
		expect([en['privacy.used'], fr['privacy.used']]).toEqual([
			'What it is used for',
			'À quoi elles servent',
		])
		expect(en['privacy.keepLogsHost']).toContain(
			'The host of this server decides how long it keeps them.',
		)
		expect(fr['privacy.keepLogsHost']).toContain(
			"L'hébergeur de ce serveur décide combien de temps il les garde.",
		)
	})

	it('The purpose of the data is written in French', () => {
		const fr = dictionaries.fr as Record<string, string>
		expect(fr['privacy.usedOnly']).toBe(
			"Les données servent uniquement à faire fonctionner l'application : la connexion, la conservation et le partage des tableaux, et la collaboration en direct.",
		)
		expect(fr['privacy.usedNot']).toBe(
			"Aucun usage commercial, aucune publicité, aucune vente ni transmission à des tiers, aucun pistage ni mesure d'audience.",
		)
	})
})

describe('The account deletion is written in both languages', () => {
	/** The words of the Account section, its dialog and the message after it, English then French. */
	const WORDS: Record<string, [string, string]> = {
		'account.section': ['Account', 'Compte'],
		'account.delete': ['Delete my account', 'Supprimer mon compte'],
		'account.deleteTitle': ['Delete your account?', 'Supprimer votre compte ?'],
		'account.deleteText': [
			'Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone.',
			"Votre compte, vos dossiers, vos modèles et chaque tableau dont vous êtes le seul propriétaire, avec ses versions et ses images, seront supprimés définitivement. Les tableaux que vous partagez avec d'autres propriétaires leur restent. Cette action est irréversible.",
		],
		'account.deleteCancel': ['Cancel', 'Annuler'],
		'account.deleteConfirm': ['Delete my account', 'Supprimer mon compte'],
		'account.deleteFailed': [
			'Your account could not be deleted. Try again.',
			"Votre compte n'a pas pu être supprimé. Réessayez.",
		],
		'auth.accountDeleted': ['Your account has been deleted.', 'Votre compte a été supprimé.'],
		// Change `privacy-reauth-retention`, design D6.
		'account.deleteNote': [
			'You may be asked to sign in again to confirm.',
			'Vous devrez peut-être vous reconnecter pour confirmer.',
		],
		'account.reauthFailed': [
			'Your sign-in could not be confirmed. Your account was not deleted.',
			"Votre connexion n'a pas pu être confirmée. Votre compte n'a pas été supprimé.",
		],
	}

	it('The account deletion words are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		for (const [key, [english, french]] of Object.entries(WORDS)) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
		// The account menu of a board already holds `account.*` keys: compare the deletion's only.
		const keys = Object.keys(en).filter((k) => /^account\.delete/.test(k))
		expect(keys.sort()).toEqual(
			Object.keys(WORDS)
				.filter((k) => /^account\.delete/.test(k))
				.sort(),
		)
	})

	it('The re-authentication messages are written in French', () => {
		const fr = dictionaries.fr as Record<string, string>
		expect(fr['account.deleteNote']).toBe('Vous devrez peut-être vous reconnecter pour confirmer.')
		expect(fr['account.reauthFailed']).toBe(
			"Votre connexion n'a pas pu être confirmée. Votre compte n'a pas été supprimé.",
		)
	})
})

describe('The refusal of an import while another runs is named in both languages', () => {
	it('The words of the refusal of an import while another runs are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		expect(en['documents.importRunning']).toBe(
			'an import is already running; wait for it to finish.',
		)
		expect(fr['documents.importRunning']).toBe(
			"un import est déjà en cours ; attendez qu'il se termine.",
		)
	})
})

describe('The touch input is named in both languages', () => {
	it('The touch input is named in both languages › The words of the touch input are in both dictionaries', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		const words: [string, string, string][] = [
			['touch.toolbar', 'Touch tools', 'Outils tactiles'],
			['touch.postIt', 'Post-it', 'Post-it'],
			['touch.editText', 'Edit text', 'Modifier le texte'],
			['touch.undo', 'Undo', 'Annuler'],
			['touch.redo', 'Redo', 'Rétablir'],
			['touch.viewOnly', 'View only on a phone', 'Lecture seule sur un téléphone'],
		]
		for (const [key, english, french] of words) {
			expect(en[key], key).toBe(english)
			expect(fr[key], key).toBe(french)
		}
	})
})

describe('The navigation choice is named in both languages', () => {
	it('The words of the navigation are in both dictionaries', () => {
		const words: Record<string, [string, string]> = {
			'zoom.navigation': ['Navigation', 'Navigation'],
			'zoom.navigation.trackpad': ['Trackpad navigation', 'Navigation au pavé tactile'],
			'zoom.navigation.mouse': ['Mouse navigation', 'Navigation à la souris'],
			'zoom.navigation.toTrackpad': [
				'Switch to trackpad navigation',
				'Passer à la navigation au pavé tactile',
			],
			'zoom.navigation.toMouse': [
				'Switch to mouse navigation',
				'Passer à la navigation à la souris',
			],
			'help.shortcut.pan': ['Pan (trackpad)', 'Déplacer la vue (pavé tactile)'],
			'help.shortcut.zoom': ['Zoom (trackpad)', 'Zoom (pavé tactile)'],
			'help.shortcut.zoomMouse': ['Zoom (mouse)', 'Zoom (souris)'],
			'help.shortcut.navigation': [
				'Choose trackpad or mouse navigation (buttons at the bottom right)',
				'Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)',
			],
			'help.shortcut.handPan': ['Pan with the hand', 'Déplacer la vue avec la main'],
			'help.shortcut.middlePan': [
				'Pan with the middle button',
				'Déplacer la vue avec le bouton du milieu',
			],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
	})
})

describe('The Hand tool is named in both languages', () => {
	it('The words of the Hand tool are in both dictionaries', () => {
		const words: Record<string, [string, string]> = {
			'zoom.hand': ['Hand (H)', 'Main (H)'],
			'help.shortcut.handTool': ['Hand tool', 'Outil main'],
			'help.shortcut.selectTool': ['Back to the selection tool', "Revenir à l'outil de sélection"],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
	})
})

describe('The fit and the zoom shortcuts are named in both languages', () => {
	it('The words of the fit are in both dictionaries', () => {
		for (const key of [
			'zoom.fit',
			'help.shortcut.zoomIn',
			'help.shortcut.zoomOut',
			'help.shortcut.zoomReset',
			'help.shortcut.fitContent',
			'help.shortcut.fitSelection',
		]) {
			for (const language of ['en', 'fr'] as const) {
				const value = dictionaries[language][key as Key]
				expect(value, `${language} ${key}`).toBeTruthy()
				expect(value.trim(), `${language} ${key}`).not.toBe('')
			}
		}
	})

	it('names the fit entry in both languages', () => {
		expect(dictionaries.en['zoom.fit' as Key]).toBe('Fit to content')
		expect(dictionaries.fr['zoom.fit' as Key]).toBe('Ajuster au contenu')
	})

	it('names the five Help rows in both languages', () => {
		const words: Record<string, [string, string]> = {
			'help.shortcut.zoomIn': ['Zoom in', 'Zoom avant'],
			'help.shortcut.zoomOut': ['Zoom out', 'Zoom arrière'],
			'help.shortcut.zoomReset': ['Zoom to 100 %', 'Zoom à 100 %'],
			'help.shortcut.fitContent': ['Fit to content', 'Ajuster au contenu'],
			'help.shortcut.fitSelection': ['Fit to the selection', 'Ajuster à la sélection'],
		}
		for (const [key, [en, fr]] of Object.entries(words)) {
			expect(dictionaries.en[key as Key], key).toBe(en)
			expect(dictionaries.fr[key as Key], key).toBe(fr)
		}
	})
})

describe('The notice of a refused clipboard is translated', () => {
	it('names the notice in both languages', () => {
		const en = dictionaries.en as Record<string, string>
		const fr = dictionaries.fr as Record<string, string>
		expect(en['error.clipboardRefused']).toBe(
			'The browser does not let the page read the clipboard: paste with {keys}.',
		)
		expect(fr['error.clipboardRefused']).toBe(
			'Le navigateur ne laisse pas la page lire le presse-papiers : collez avec {keys}.',
		)
	})
})
