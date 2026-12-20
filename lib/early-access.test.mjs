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
const cache = new Map()
function load(file) {
  if (cache.has(file)) return cache.get(file).exports
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } }).outputText
  const mod = new Module(file)
  mod.require = (id) => {
    if (!id.startsWith('@/') && !id.startsWith('.')) return require(id)
    const path = id.startsWith('@/') ? resolve(root, id.slice(2)) : resolve(dirname(file), id)
    for (const ext of ['.ts', '.tsx']) {
      try { return load(path + ext) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    throw new Error(`Cannot resolve ${id}`)
  }
  cache.set(file, mod)
  mod._compile(code, file)
  return mod.exports
}

const { SitePreferences } = load(resolve(root, 'components/site-preferences.tsx'))
const { EarlyAccessPage } = load(resolve(root, 'components/early-access-form.tsx'))
const { BetweenDropsHome, ArchivePage } = load(resolve(root, 'components/collection-list.tsx'))
const h = React.createElement
const archive = { kind: 'ready', value: { entries: [], complete: false } }
function render(Component, props = {}, locale = 'es') {
  return renderToStaticMarkup(h(SitePreferences, { initialLocale: locale, initialTheme: 'light' }, h(Component, props)))
}

const initial = { email: '', phone: '', emailConsent: false, phoneConsent: false }
const valid = { ...initial, email: 'sample@example.invalid', emailConsent: true }
const phone = '+1 (202) 555-0100'
const messages = {
  initial: 'Ingresá tu correo y elegí cómo recibir novedades.',
  disabled: 'El registro aún no está habilitado.',
  invalid: 'Revisá los campos indicados.',
  sending: 'Procesando solicitud…',
  confirmed: 'Solicitud recibida.',
  network: 'No hay conexión. Volvé a intentar.',
  service: 'El servicio no está disponible. Volvé a intentar más tarde.',
}
const errors = {
  email: 'Ingresá un correo válido.',
  emailConsent: 'Aceptá recibir novedades por correo para continuar.',
  phone: 'Ingresá un número internacional válido para autorizar WhatsApp.',
}

function validate(input) {
  const email = input.email.trim().toLowerCase()
  const phone = input.phone.trim().replace(/[\s().-]/g, '')
  const issues = {}
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.email = errors.email
  if (input.emailConsent !== true) issues.emailConsent = errors.emailConsent
  if (input.phoneConsent === true && !/^\+[1-9]\d{7,14}$/.test(phone)) issues.phone = errors.phone
  if (Object.keys(issues).length) return { issues }
  return { data: { email, emailConsent: true, ...(input.phoneConsent === true ? { phone, phoneConsent: true } : {}) } }
}

async function simulate(input, { enabled = true, persist, report }) {
  function state(kind, issues) {
    const result = { kind, text: messages[kind], issues }
    report(result)
    return result
  }
  if (!enabled) return state('disabled')
  const result = validate(input)
  if (result.issues) return state('invalid', result.issues)
  state('sending')
  try {
    const outcome = await persist(result.data)
    return state(['persisted', 'already-recorded'].includes(outcome) ? 'confirmed' : 'service')
  } catch {
    return state('network')
  }
}

function exampleFields(issues) {
  return ['email', 'phone', 'emailConsent'].map((name) => {
    const label = { email: 'Correo electrónico', phone: 'WhatsApp (opcional)', emailConsent: 'Consentimiento de correo' }[name]
    return h('div', { className: 'early-field', key: name },
      h('label', { htmlFor: name }, label),
      h('input', { id: name, disabled: true, type: name === 'phone' ? 'tel' : name === 'emailConsent' ? 'checkbox' : 'email', 'aria-invalid': Boolean(issues?.[name]), 'aria-describedby': issues?.[name] ? `${name}-error` : undefined }),
      issues?.[name] && h('p', { id: `${name}-error`, className: 'form-notice', role: 'alert' }, issues[name]),
    )
  })
}

if (process.argv.includes('--serve')) {
  const origin = 'http://localhost:3000'
  const page = await (await fetch(`${origin}/acceso-anticipado`)).text()
  const styles = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)].map(([, path]) => `<link rel="stylesheet" href="${path}">`).join('')
  const fonts = page.match(/<html[^>]*class="([^"]+)"/)?.[1] ?? ''
  assert.ok(styles && fonts)
  const fixtures = [['Inicial', 'initial', initial], ['Deshabilitado', 'disabled', valid], ['Inválido', 'invalid', { ...initial, phoneConsent: true }], ['Enviando', 'sending', valid], ['Persistido (simulado)', 'confirmed', valid, 'persisted'], ['Duplicado (simulado)', 'confirmed', valid, 'already-recorded'], ['Error de red', 'network', valid, 'network'], ['Error de servicio', 'service', valid, 'service']]
  const cards = await Promise.all(fixtures.map(async ([label, kind, input, outcome]) => {
    let state = { kind, text: messages[kind] }
    if (kind !== 'initial') await simulate(input, { enabled: kind !== 'disabled', persist: async () => {
      if (outcome === 'network') throw new Error('fixture')
      return outcome
    }, report: (entry) => { if (entry.kind === kind) state = entry } })
    return h('section', { className: 'flex flex-col gap-3 border border-input p-4', key: label }, h('h2', { className: 'text-lg' }, label), h('p', null, state.text), state.issues && exampleFields(state.issues))
  }))
  const harness = renderToStaticMarkup(h('main', { className: 'editorial-container py-6' }, h('h1', { className: 'text-h2' }, 'Estados de acceso anticipado'), h('div', { className: 'mt-6 grid gap-4 md:grid-cols-2' }, cards)))
  const pages = { '/': harness, '/between': render(BetweenDropsHome, { archive }) }
  createServer(async (req, res) => {
    const asset = req.url?.split('?')[0]
    if (asset?.startsWith('/_next/static/') && /\.(css|woff2)$/.test(asset) && !asset.includes('..')) {
      try {
        const response = await fetch(`${origin}${req.url}`)
        res.writeHead(response.status, { 'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream' }).end(Buffer.from(await response.arrayBuffer()))
      } catch { res.writeHead(502).end() }
      return
    }
    if (req.method !== 'GET' || !Object.hasOwn(pages, req.url)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; form-action 'none'" })
      .end(`<!doctype html><html data-theme="light" lang="es" class="${fonts}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fase 06 · Simulación aislada</title>${styles}</head><body class="font-sans"><p class="editorial-container py-3">SIMULACIÓN AISLADA / DATOS SINTÉTICOS</p>${pages[req.url]}</body></html>`)
  }).listen(3106, '127.0.0.1')
} else {
  test('public page is disabled, accessible and does not contain a submittable form or demo', () => {
    for (const locale of ['es', 'en']) {
      const markup = render(EarlyAccessPage, {}, locale)
      assert.match(markup, locale === 'es' ? /El registro aún no está habilitado/ : /Sign-up is not open yet/)
      assert.equal((markup.match(/<input[^>]+disabled=""/g) ?? []).length, 2)
      assert.equal((markup.match(/<input[^>]+required=""/g) ?? []).length, 2)
      assert.equal((markup.match(/<label/g) ?? []).length, 2)
      assert.doesNotMatch(markup, /<form|\sname=|checked=""|Solicitud recibida|<img/)
    }
  })
  test('enabled early access has one email field and one explicit unchecked consent, without phone', () => {
    for (const locale of ['es','en']) {
      const markup = render(EarlyAccessPage, {prelaunch:true,emailAccess:{contactHref:'https://wa.me/59890000000'}}, locale)
      assert.equal((markup.match(/type="email"/g) ?? []).length,1)
      assert.equal((markup.match(/type="checkbox"/g) ?? []).length,1)
      assert.match(markup, /<form/)
      assert.doesNotMatch(markup,/type="tel"|checked=""|name="email"|sb_publishable_|x-hs-signup-key/)
    }
  })
  test('Between Drops and archive links target the public page; old anchor and compact control remain', () => {
    const between = render(BetweenDropsHome, { archive })
    assert.equal((between.match(/href="\/acceso-anticipado"/g) ?? []).length, 2)
    assert.match(between, /id="acceso-anticipado"/)
    assert.match(between, /<input[^>]+type="email"[^>]+disabled/)
    assert.doesNotMatch(between, /type="tel"/)
    assert.match(render(ArchivePage, { result: archive }), /href="\/acceso-anticipado"/)
  })
  test('validates independent consents and omits unconsented numbers', () => {
    assert.deepEqual(validate({ ...initial, phoneConsent: true }).issues, errors)
    assert.deepEqual(validate(valid).data, validate({ ...valid, phone: 'not a phone' }).data)
    assert.deepEqual(validate({ ...valid, phone, phoneConsent: true }).data, { ...validate(valid).data, phone: '+12025550100', phoneConsent: true })
    assert.deepEqual(validate({ ...valid, emailConsent: false, phoneConsent: true, phone }).issues, { emailConsent: errors.emailConsent })
  })
  test('blocked and invalid attempts do not call transport; confirmation waits for persistence', async () => {
    const seen = []
    const report = ({ kind }) => seen.push(kind)
    const unexpected = () => assert.fail('No transport expected')
    assert.equal((await simulate(valid, { enabled: false, persist: unexpected, report })).kind, 'disabled')
    assert.equal((await simulate(initial, { persist: unexpected, report })).kind, 'invalid')
    let finish
    const pending = simulate(valid, { persist: () => new Promise((resolve) => { finish = resolve }), report })
    assert.deepEqual(seen, ['disabled', 'invalid', 'sending'])
    finish('persisted')
    assert.deepEqual(await pending, await simulate(valid, { persist: async () => 'already-recorded', report }))
    assert.equal((await simulate(valid, { persist: async () => 'service', report })).kind, 'service')
    assert.equal((await simulate(valid, { persist: async () => { throw new Error('fixture') }, report })).kind, 'network')
  })
}
