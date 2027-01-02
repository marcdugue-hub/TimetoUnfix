import caveat400 from '@fontsource/caveat/files/caveat-latin-400-normal.woff2?url'
import caveat700 from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url'
import inter400i from '@fontsource/inter/files/inter-latin-400-italic.woff2?url'
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url'
import inter700i from '@fontsource/inter/files/inter-latin-700-italic.woff2?url'
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url'
import mono400i from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-italic.woff2?url'
import mono400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?url'
import mono700i from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-italic.woff2?url'
import mono700 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2?url'
import lora400i from '@fontsource/lora/files/lora-latin-400-italic.woff2?url'
import lora400 from '@fontsource/lora/files/lora-latin-400-normal.woff2?url'
import lora700i from '@fontsource/lora/files/lora-latin-700-italic.woff2?url'
import lora700 from '@fontsource/lora/files/lora-latin-700-normal.woff2?url'
import { fontFamily } from '../text/fonts'
import { type FontFace, fontFaceRule } from './svg'

/**
 * The font files of the four bundled families (spec `export`, "The bundled fonts used are
 * embedded"; design D6): every face the application bundles for a family, the Latin subset of its
 * `@fontsource` package, as the URL the build gives it. Fetched at export time, from the page's own
 * origin (`connect-src 'self'`), so nothing is added to the main bundle. The faces are the ones of
 * `text/fonts.css`; the family names are the ones of the text catalogue.
 */
interface FaceFile {
	weight: number
	style: 'normal' | 'italic'
	url: string
}

const FACE_FILES: Readonly<Record<string, readonly FaceFile[]>> = {
	Inter: [
		{ weight: 400, style: 'normal', url: inter400 },
		{ weight: 700, style: 'normal', url: inter700 },
		{ weight: 400, style: 'italic', url: inter400i },
		{ weight: 700, style: 'italic', url: inter700i },
	],
	Lora: [
		{ weight: 400, style: 'normal', url: lora400 },
		{ weight: 700, style: 'normal', url: lora700 },
		{ weight: 400, style: 'italic', url: lora400i },
		{ weight: 700, style: 'italic', url: lora700i },
	],
	Caveat: [
		{ weight: 400, style: 'normal', url: caveat400 },
		{ weight: 700, style: 'normal', url: caveat700 },
	],
	'JetBrains Mono': [
		{ weight: 400, style: 'normal', url: mono400 },
		{ weight: 700, style: 'normal', url: mono700 },
		{ weight: 400, style: 'italic', url: mono400i },
		{ weight: 700, style: 'italic', url: mono700i },
	],
}

/** The bytes of each font file, kept once fetched: a second export reads no file. */
const fetched = new Map<string, Promise<Uint8Array>>()

function bytesOf(url: string): Promise<Uint8Array> {
	let bytes = fetched.get(url)
	if (!bytes) {
		bytes = fetch(url).then(async (response) => {
			if (!response.ok) throw new Error(`A font file could not be read: ${url}`)
			return new Uint8Array(await response.arrayBuffer())
		})
		// A failed read is tried again at the next export.
		bytes.catch(() => fetched.delete(url))
		fetched.set(url, bytes)
	}
	return bytes
}

/**
 * The families the texts of a drawing use, each once, in the order of the catalogue: from the
 * `data-font` that the scene writes on every drawn text. An absent or unknown key is the system
 * font and is not embedded.
 */
export function familiesUsed(keys: Iterable<string>): string[] {
	const used = new Set<string>()
	for (const key of keys) {
		const family = fontFamily(key)
		if (family !== undefined && family in FACE_FILES) used.add(family)
	}
	return Object.keys(FACE_FILES).filter((family) => used.has(family))
}

/** The `@font-face` rules of the families, every face of each, as base64 `data:` sources. */
export async function fontFaceCss(families: readonly string[]): Promise<string> {
	const faces: FontFace[] = []
	for (const family of families) {
		for (const file of FACE_FILES[family] ?? []) {
			faces.push({
				family,
				weight: file.weight,
				style: file.style,
				bytes: await bytesOf(file.url),
			})
		}
	}
	return faces.map(fontFaceRule).join('\n')
}
