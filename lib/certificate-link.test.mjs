import assert from 'node:assert/strict'
import { test } from 'node:test'
import { certificateCodeFromHash, certificateLink } from './certificate-link.ts'

const code = 'HS-' + 'ABCDEF01'.repeat(4)
test('delivery links keep the issued code out of the request URL', () => {
  const url = new URL(certificateLink(code.toLowerCase()))
  assert.equal(url.origin + url.pathname, 'https://www.holyshirt.uy/certificado')
  assert.equal(url.search, '')
  assert.equal(certificateCodeFromHash(url.hash), code)
})
test('reject invalid, legacy, extra or ambiguous fragments and codes', () => {
  for (const invalid of ['', '#code=HS-1234', '#code=' + code + '&pin=1234', '#code=' + code + '%0a', '#other=' + code, '#code=' + code + '#code=' + code]) {
    assert.equal(certificateCodeFromHash(invalid), null)
  }
  assert.equal(certificateLink('https://example.invalid'), null)
  assert.equal(certificateLink('HS-1234'), null)
})
