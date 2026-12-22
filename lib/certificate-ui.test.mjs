import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import Module, { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const modules = new Map()

function load(file) {
  if (modules.has(file)) return modules.get(file).exports
  const compiled = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const module = new Module(file)
  modules.set(file, module)
  module.filename = file
  module.require = (id) => {
    if (!id.startsWith('@/') && !id.startsWith('.')) return require(id)
    const path = id.startsWith('@/') ? resolve(root, id.slice(2)) : resolve(dirname(file), id)
    for (const extension of ['.ts', '.tsx']) {
      try { return load(path + extension) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    throw new Error(`Cannot resolve ${id}`)
  }
  module._compile(compiled, file)
  return module.exports
}

const { SitePreferences } = load(resolve(root, 'components/site-preferences.tsx'))
const { CertificateLayout, CertificatePage } = load(resolve(root, 'components/certificate-page.tsx'))
const { CertificateLookup } = load(resolve(root, 'components/certificate-lookup.tsx'))
const synthetic = { status: 'active', product_name: 'Remera sintética 001', collection_name: 'DROP DE PRUEBA', piece_number: 1, edition_size: 15, size: 'L' }
const states = {
  initial: /El certificado digital muestra/,
  disabled: /La verificación no está habilitada/,
  checking: /Verificando certificado/,
  verified: /Remera sintética 001/,
  invalid: /No encontramos un certificado con esos datos/,
  limited: /Alcanzaste el límite de intentos/,
  connection: /No pudimos conectar/,
  unavailable: /no está disponible temporalmente/,
}

function render(Component, props, locale = 'es') {
  return renderToStaticMarkup(React.createElement(SitePreferences, { initialLocale: locale, initialTheme: 'light' }, React.createElement(Component, props)))
}
function fixture(kind, certificate = synthetic) {
  return render(CertificateLayout, { initialState: kind === 'verified' ? { kind, certificate } : { kind } })
}

if (process.argv.includes('--serve')) {
  const origin = 'http://localhost:3000'
  const page = await (await fetch(`${origin}/certificado`)).text()
  const styles = [...page.matchAll(/<link rel="stylesheet" href="([^\"]+)"[^>]*>/g)].map(([, path]) => `<link rel="stylesheet" href="${path}">`).join('')
  const fontClasses = page.match(/<html[^>]*class="([^"]+)"/)?.[1] ?? ''
  assert.ok(styles && fontClasses, 'The development preview must provide styles and fonts')
  createServer(async (req, res) => {
    const asset = req.url?.split('?')[0]
    if (asset?.startsWith('/_next/static/') && /\.(css|woff2)$/.test(asset) && !asset.includes('..')) {
      try {
        const response = await fetch(`${origin}${req.url}`)
        res.writeHead(response.status, { 'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream' })
          .end(Buffer.from(await response.arrayBuffer()))
      } catch {
        res.writeHead(502).end()
      }
      return
    }
    if (req.url === '/hs-mark-dark.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(readFileSync(resolve(root, 'public/hs-mark-dark.svg')))
      return
    }
    const kind = req.url?.slice(1)
    if (!Object.hasOwn(states, kind)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      .end(`<!doctype html><html lang="es-UY" data-theme="light" class="${fontClasses}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simulación aislada</title>${styles}</head><body class="font-sans"><p class="editorial-container font-mono py-3">SIMULACIÓN AISLADA / DATOS SINTÉTICOS</p>${fixture(kind)}</body></html>`)
  }).listen(3104, '127.0.0.1')
} else {
  test('renders all eight states using only synthetic fixtures', () => {
    for (const [kind, expected] of Object.entries(states)) {
      const html = fixture(kind)
      assert.match(html, expected)
      assert.equal(/Remera sintética/.test(html), kind === 'verified')
      assert.equal(/role="alert"/.test(html), ['invalid', 'limited', 'connection', 'unavailable'].includes(kind))
      assert.equal(/disabled=""/.test(html), ['checking', 'disabled'].includes(kind))
    }
  })

  test('does not expose private fields or invent missing metadata', () => {
    const html = fixture('verified', { ...synthetic, product_name: null, collection_name: null, piece_number: null, edition_size: null, size: null, buyer: 'private fixture', id: 'internal fixture', code: 'private code', pin: '0123' })
    assert.doesNotMatch(html, /private fixture|internal fixture|private code|0123|Remera sintética|DROP DE PRUEBA/)
    assert.match(html, /<dd>—<\/dd>/)
  })

  test('enabled certificate form exposes one editable code input and a submit button, never a PIN', () => {
    for (const locale of ['es', 'en']) {
      const html = render(CertificatePage, { enabled: true }, locale)
      assert.equal((html.match(/<label for=/g) ?? []).length, 1)
      assert.match(html, /name="code"/)
      assert.match(html, /placeholder="HS-001-7KMF-9X2Q-W8TR"/)
      assert.match(html, /type="submit"/)
      assert.doesNotMatch(html, /name="pin"|type="password"|disabled=""/i)
    }
  })

  test('public views are disabled in both languages and retain the home anchor', () => {
    for (const locale of ['es', 'en']) {
      for (const Component of [CertificatePage, CertificateLookup]) {
        const html = render(Component, {}, locale)
        assert.match(html, locale === 'es' ? /La verificación no está habilitada/ : /Verification is not enabled/)
        assert.equal((html.match(/\sdisabled=""/g) ?? []).length, 2)
        assert.equal((html.match(/<label for=/g) ?? []).length, 1)
        assert.match(html, /name="code"/)
        assert.doesNotMatch(html, /name="pin"|type="password"/i)
        assert.doesNotMatch(html, /api\/certificates|Remera sintética|Verificado\.|Verified\./)
        if (Component === CertificateLookup) assert.match(html, /id="verificar"/)
      }
    }
  })
}
