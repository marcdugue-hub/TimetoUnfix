import { describe, expect, it } from 'vitest'
import { externalAddress } from './external'
import { MAX_URL_LENGTH } from './ipc'

describe('externalAddress', () => {
	it('accepts http, https and mailto', () => {
		expect(externalAddress('http://unfix.com')).toBe('http://unfix.com/')
		expect(externalAddress('https://unfix.com/path?q=1#h')).toBe('https://unfix.com/path?q=1#h')
		expect(externalAddress('mailto:hello@unfix.com')).toBe('mailto:hello@unfix.com')
	})

	it('accepts the scheme in any case and opens the normalized address', () => {
		expect(externalAddress('HTTPS://UNFIX.com/A')).toBe('https://unfix.com/A')
		expect(externalAddress('MailTo:hello@unfix.com')).toBe('mailto:hello@unfix.com')
	})

	it('judges the scheme of the address and not a text that looks like one', () => {
		expect(externalAddress('https://javascript:alert(1)@evil.example/')).toBe(
			'https://javascript:alert(1)@evil.example/',
		)
		expect(externalAddress('javascript:alert(1)//https://unfix.com')).toBeNull()
		expect(externalAddress('  https://unfix.com')).toBe('https://unfix.com/')
	})

	it('refuses other schemes', () => {
		for (const url of [
			'javascript:alert(1)',
			'JaVaScRiPt:alert(1)',
			'file:///etc/passwd',
			'ftp://unfix.com/',
			'data:text/html,<b>x</b>',
			'app://ttufx/index.html',
			'vbscript:x',
			'tel:+33123456789',
			'ssh://host',
			'about:blank',
			'blob:https://unfix.com/1',
			'x-apple.systempreferences:com.apple.preference.security',
			'ms-msdt:/id PCWDiagnostic',
		])
			expect(externalAddress(url), url).toBeNull()
	})

	it('refuses an address that is not an address', () => {
		for (const url of [
			'',
			' ',
			'unfix.com',
			'//unfix.com',
			'https://',
			'http:',
			'https:///',
			'/path',
			'not a url',
		])
			expect(externalAddress(url), url).toBeNull()
	})

	it('refuses an address that is too long', () => {
		expect(externalAddress(`https://a.com/${'x'.repeat(MAX_URL_LENGTH)}`)).toBeNull()
	})

	it('refuses what is not a string', () => {
		for (const v of [undefined, null, 5, {}, ['https://unfix.com']])
			expect(externalAddress(v), String(v)).toBeNull()
	})
})
