import type { Paragraph, RichText, Run } from '../../core-pkg/board'

/**
 * The HTML of a text structure (rich-post-it, design D6). It has the shape of what the text editor
 * renders (paragraphs, headings, a list of items that each hold a paragraph, and the marks as
 * `a`, `u`, `s`, `strong`, `em`), so that the same stylesheet gives the same lines to the drawn text,
 * to the text being edited and to the measure. It holds no rule of the format: the structure comes
 * from the core.
 */

const ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
}

function escapeText(text: string): string {
	return text.replace(/[&<>]/g, (c) => ESCAPES[c] ?? c)
}

function escapeAttribute(text: string): string {
	return text.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c)
}

function runHtml(run: Run): string {
	let out = escapeText(run.text)
	if (run.italic) out = `<em>${out}</em>`
	if (run.bold) out = `<strong>${out}</strong>`
	if (run.strike) out = `<s>${out}</s>`
	if (run.underline) out = `<u>${out}</u>`
	if (run.link) out = `<a href="${escapeAttribute(run.link)}" rel="noopener noreferrer">${out}</a>`
	return out
}

function inner(p: Paragraph): string {
	// An empty paragraph keeps its line, as it does in the editor.
	return p.runs.length === 0 ? '<br>' : p.runs.map(runHtml).join('')
}

function tag(name: string, p: Paragraph): string {
	const style = p.align === 'left' ? '' : ` style="text-align: ${p.align}"`
	return `<${name}${style}>${inner(p)}</${name}>`
}

export function richTextToHtml(text: RichText): string {
	let out = ''
	let list = false
	for (const p of text.paragraphs) {
		const bullet = p.block === 'bullet'
		if (bullet && !list) out += '<ul>'
		if (!bullet && list) out += '</ul>'
		list = bullet
		switch (p.block) {
			case 'bullet':
				out += `<li>${tag('p', p)}</li>`
				break
			case 'h1':
			case 'h2':
			case 'h3':
				out += tag(p.block, p)
				break
			default:
				out += tag('p', p)
		}
	}
	return list ? `${out}</ul>` : out
}
