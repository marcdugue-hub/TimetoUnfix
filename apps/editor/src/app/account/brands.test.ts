import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Change `provider-assets-and-screenshots` (decision 0140, design D2): the provider marks are the
// providers' official files, byte for byte, with their SHA-256 written in the README of the folder.
const BRANDS = resolve(__dirname, '../../../../../assets/brands')
const GOOGLE_SHA256 = '6587b180203a99da15c0a041018e15c94ffd9556c4b9855bdc69806081a93791'
const MICROSOFT_SHA256 = '929f48f88c8ca7f3f5d294be47ec4caf51acc28ac25340c19a903125d7ecd84a'

function sha256(file: string): string {
	return createHash('sha256')
		.update(readFileSync(resolve(BRANDS, file)))
		.digest('hex')
}

describe("The provider marks are the providers' official files", () => {
	it("The provider marks are the providers' official files › The brand files are the providers' files unmodified", () => {
		expect(sha256('google-g.svg')).toBe(GOOGLE_SHA256)
		expect(sha256('microsoft.svg')).toBe(MICROSOFT_SHA256)

		const readme = readFileSync(resolve(BRANDS, 'README.md'), 'utf8')
		expect(readme).toContain(GOOGLE_SHA256)
		expect(readme).toContain(MICROSOFT_SHA256)

		const google = readFileSync(resolve(BRANDS, 'google-g.svg'), 'utf8').toUpperCase()
		for (const colour of ['#3186FF', '#FF4641']) expect(google).toContain(colour)
		for (const colour of ['#EA4335', '#4285F4', '#FBBC05', '#34A853'])
			expect(google).not.toContain(colour)

		const microsoft = readFileSync(resolve(BRANDS, 'microsoft.svg'), 'utf8')
		for (const colour of ['#f25022', '#7fba00', '#00a4ef', '#ffb900'])
			expect(microsoft).toContain(colour)
	})
})
