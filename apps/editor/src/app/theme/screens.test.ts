import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_TOKENS } from './tokens'

const SCREENS_CSS = join(__dirname, 'screens.css')
const UI_CSS = join(__dirname, '..', 'ui.css')

/** The selectors of the screens of design D1, which leave `ui.css` for `screens.css`. */
const SCREEN_SELECTOR =
	/\.(account-screen|account-menu|account-avatar-button:focus-visible|share-|documents-|versions-|privacy-|account-delete-)/

/** A declaration of the stylesheet with the selector it belongs to. */
type Declaration = { selector: string; property: string; value: string }

/** The declarations of a stylesheet (`screens.css` by default), comments stripped (design D6). */
function declarations(path = SCREENS_CSS): Declaration[] {
	const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
	const found: Declaration[] = []
	for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const selector = (block[1] ?? '').trim().replace(/\s+/g, ' ')
		for (const part of (block[2] ?? '').split(';')) {
			const colon = part.indexOf(':')
			if (colon < 0) continue
			const property = part.slice(0, colon).trim()
			const value = part
				.slice(colon + 1)
				.trim()
				.replace(/\s+/g, ' ')
			if (property) found.push({ selector, property, value })
		}
	}
	return found
}

/** CSS named colours (CSS Color Module Level 4), without `transparent` and `currentColor`. */
const NAMED_COLORS = new Set(
	`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
	burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan
	darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid
	darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet
	deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro
	ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki
	lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow
	lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
	lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine
	mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise
	mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab
	orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru
	pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown
	seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan
	teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/),
)

/** Words a `font` shorthand may hold besides its family. */
const FONT_KEYWORDS = new Set([
	'inherit',
	'normal',
	'italic',
	'oblique',
	'bold',
	'bolder',
	'lighter',
	'small-caps',
])

/** A value with its `var(--ttufx-…)` references removed (a fallback or another variable stays). */
function withoutVars(value: string): string {
	let previous = ''
	let current = value
	while (current !== previous) {
		previous = current
		current = current.replace(/var\(\s*--ttufx-[a-z0-9-]+\s*\)/g, ' ')
	}
	return current
}

/** Why a declaration holds a raw colour or a raw font family, or nothing. */
function rawValue({ property, value }: Declaration): string | undefined {
	const bare = withoutVars(value).toLowerCase()
	if (/#[0-9a-f]{3,8}\b/.test(bare)) return 'hex colour'
	if (/\b(rgba?|hsla?)\(/.test(bare)) return 'functional colour'
	const named = bare.match(/[a-z-]+/g)?.find((word) => NAMED_COLORS.has(word))
	if (named) return `named colour ${named}`
	if (property === 'font-family' && bare.trim() !== '' && bare.trim() !== 'inherit')
		return 'font family'
	if (property === 'font') {
		const words = (bare.match(/[a-z][a-z-]*/g) ?? []).filter((word) => !/^(px|em|rem)$/.test(word))
		if (words.some((word) => !FONT_KEYWORDS.has(word))) return 'font family'
	}
	return undefined
}

describe('Design tokens style the online screens', () => {
	it('Design tokens style the online screens › The screens stylesheet holds no raw colour', () => {
		const raw = declarations().flatMap((declaration) => {
			const reason = rawValue(declaration)
			return reason
				? [`${declaration.selector} { ${declaration.property}: ${declaration.value} } (${reason})`]
				: []
		})
		const leftInUi = [
			...new Set(
				declarations(UI_CSS)
					.map(({ selector }) => selector)
					.filter((selector) => SCREEN_SELECTOR.test(selector)),
			),
		]
		expect(leftInUi).toEqual([])
		expect(declarations().length).toBeGreaterThan(0)
		expect(raw).toEqual([])
	})
})

describe('The token names are a public contract', () => {
	it('The token names are a public contract › The screens use only listed tokens', () => {
		const references = declarations().flatMap(({ value }) =>
			[...value.matchAll(/var\(\s*(--ttufx-[a-z0-9-]+)/g)].map((match) => match[1] ?? ''),
		)
		expect(references.length).toBeGreaterThan(0)
		expect(references.filter((name) => !THEME_TOKENS.includes(name))).toEqual([])
	})
})
