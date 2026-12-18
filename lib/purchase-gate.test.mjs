import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const source = readFileSync(new URL('../components/product-actions.tsx', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
} })
const jsx = (await import('react/jsx-runtime')).default
const load = (locale) => {
  const module = { exports: {} }
  const imports = {
    react: React,
    'react/jsx-runtime': jsx,
    'lucide-react': { ArrowUpRight: (props) => React.createElement('svg', props) },
    '@/lib/release': {
      offeredSizes: () => ['M'], commerceStatus: () => 'available',
      whatsappLink: () => assert.fail('No debe construirse enlace de compra'),
    },
    './ui/button': { Button: ({ size, ...props }) => React.createElement('button', props) },
    './site-preferences': { useSitePreferences: () => ({ locale, t: (key) => ({
      purchaseWhatsApp: locale === 'es' ? 'Comprar por WhatsApp' : 'Buy on WhatsApp',
      commerceUnknown: locale === 'es' ? 'No podemos confirmar disponibilidad comercial.' : 'Commercial availability is not confirmed.',
    })[key] ?? key }) },
  }
  new Function('module', 'exports', 'require', 'process', outputText)(module, module.exports, (key) => imports[key], {
    env: { NEXT_PUBLIC_WHATSAPP_NUMBER: '+59800000000' },
  })
  return module.exports
}

for (const locale of ['es', 'en']) {
  test(`compra cerrada en ${locale} con número y disponibilidad sintéticos`, () => {
    const { ProductActions } = load(locale)
    const html = renderToStaticMarkup(React.createElement(ProductActions, { product: { name: 'Pieza QA', sizes: ['M'] } }))
    assert.doesNotMatch(html, /wa\.me|59800000000/)
    const description = html.match(/<button[^>]*type="button"[^>]*disabled=""[^>]*aria-describedby="([^"]+)"/)?.[1]
    assert.ok(description)
    assert.ok(html.includes(`<p id="${description}">`))
    assert.ok(html.includes(locale === 'es' ? 'Comprar por WhatsApp' : 'Buy on WhatsApp'))
  })
}
