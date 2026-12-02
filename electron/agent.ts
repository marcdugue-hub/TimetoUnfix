/**
 * The live mode of the agents in the shell (change `agent-mcp`, design D3 and D5): the token, the
 * configuration, the address of the socket, the check of a request and the store of the
 * preference. Pure functions and file calls, tested without Electron.
 */

/** The preference and the token, as the user data folder keeps them. */
export interface AgentAccess {
	enabled: boolean
	token: string | null
}

/** A request of `ttufx mcp`, once checked. */
export interface AgentRequest {
	id: number
	token: string
	client: string
	method: 'listWindows' | 'apply' | 'describe' | 'render'
	params: Record<string, unknown>
}

export function tokenMatches(_given: unknown, _expected: string | null): boolean {
	throw new Error('not implemented')
}

export function newToken(): string {
	throw new Error('not implemented')
}

export function agentConfig(_ttufx: string, _token: string, _socket: string): string {
	throw new Error('not implemented')
}

export function agentSocketPath(
	_userData: string,
	_platform: NodeJS.Platform,
	_tmp: string,
): string {
	throw new Error('not implemented')
}

export function parseAgentRequest(_value: unknown): AgentRequest | null {
	throw new Error('not implemented')
}

export async function readAgentAccess(_path: string): Promise<AgentAccess> {
	throw new Error('not implemented')
}

export async function writeAgentAccess(_path: string, _access: AgentAccess): Promise<void> {
	throw new Error('not implemented')
}
