import { parseAst } from 'rolldown/parseAst'

interface Edge {
	from: string
	typeOnly: boolean
}

export function imports(source: string): Edge[] {
	const edges: Edge[] = []
	const program = parseAst(source, { lang: 'tsx' })
	for (const node of program.body) {
		if (node.type === 'ImportDeclaration') {
			const typeOnly =
				node.importKind === 'type' ||
				(node.specifiers.length > 0 &&
					node.specifiers.every((s) => s.type === 'ImportSpecifier' && s.importKind === 'type'))
			edges.push({ from: node.source.value, typeOnly })
		} else if (
			(node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') &&
			node.source
		) {
			const typeOnly =
				node.exportKind === 'type' ||
				(node.type === 'ExportNamedDeclaration' &&
					node.specifiers.length > 0 &&
					node.specifiers.every((s) => s.exportKind === 'type'))
			edges.push({ from: node.source.value, typeOnly })
		}
		visit(node)
	}
	return edges

	// Walk nested expressions as well as top-level declarations.
	function visit(value: unknown): void {
		if (!value || typeof value !== 'object') return
		const node = value as {
			type?: string
			source?: unknown
			callee?: { type: string; name: string }
			arguments?: unknown[]
		}
		const arg =
			node.type === 'ImportExpression'
				? node.source
				: node.type === 'CallExpression' &&
						node.callee?.type === 'Identifier' &&
						node.callee.name === 'require'
					? node.arguments?.[0]
					: null
		if (arg && typeof arg === 'object' && 'value' in arg && typeof arg.value === 'string') {
			edges.push({ from: arg.value, typeOnly: false })
		}
		for (const child of Object.values(value)) visit(child)
	}
}

export function specifiers(source: string): string[] {
	return imports(source).map((i) => i.from)
}
