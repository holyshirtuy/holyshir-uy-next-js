import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
const projectRequire = createRequire(import.meta.url)
const { serializePublicProduct } = load('./product-dto.ts', { './release': load('./release.ts', {}) })

const keys = ['slug','name','category','price','currency','description','images','sizes','edition_size','collection']
const row = { slug: 'a', name: 'Fixture', category: 'remeras', currency: 'UYU', price: 10, description: 'Sintético', edition_size: 15, id: 1, collection_id: 3, active: true, created_at: 'internal', updated_at: 'internal', private: 'ignore', sizes: { XL: 0, M: 3 }, images: ['/fixture.png', '/fixture.png?token=synthetic', { private: true }] }
const collection = { id: 3, slug: 'drop', name: 'Drop', active: true, description: 'not needed' }

test('DTO exposes exact fields and only names of offered sizes', () => {
  const dto = serializePublicProduct(row, collection)
  assert.deepEqual(Object.keys(dto), keys)
  assert.deepEqual(dto.collection, { slug: 'drop', name: 'Drop' })
  assert.deepEqual(dto.sizes, ['M', 'XL'])
  assert.deepEqual(dto.images, ['/fixture.png'])
  assert.equal(dto.edition_size, 15)
  assert.deepEqual(serializePublicProduct({}), { slug: null, name: null, category: null, price: null, currency: null, description: null, images: [], sizes: [], edition_size: null, collection: null })
})

function load(path, dependencies) {
  const mod = { exports: {} }
  const js = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('module', 'exports', 'require', js)(mod, mod.exports, (name) => dependencies[name] ?? projectRequire(name))
  return mod.exports
}
