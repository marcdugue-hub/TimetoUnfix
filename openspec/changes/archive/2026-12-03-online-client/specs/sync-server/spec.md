# Spec Delta

## ADDED Requirements

### Requirement: The server sends a content security policy with the web page

The server SHALL send, with every file of the web page folder it serves (`index.html` given for the root and for any other path included), a `Content-Security-Policy` header that allows scripts from its own address and WebAssembly but no inline script (`script-src 'self' 'wasm-unsafe-eval'`), and connections to its own address and to secure WebSockets only (`connect-src 'self' wss:`). The WebSocket route of the boards and the health routes SHALL NOT carry it.

#### Scenario: The page carries the policy
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/`
- **THEN** the response carries a `Content-Security-Policy` header whose `script-src` is `'self' 'wasm-unsafe-eval'` and whose `connect-src` is `'self' wss:`

#### Scenario: The health check carries no policy
- **WHEN** a client requests `/healthz` on a server whose web page folder holds an `index.html`
- **THEN** it receives the status 200 and no `Content-Security-Policy` header
