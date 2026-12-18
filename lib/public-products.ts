import 'server-only'

import { readCommercialSnapshot } from './snapshot-rpc'
import { filterProducts, projectInventory, type CatalogFilters } from './snapshot-public'
import { snapshotResponse } from './snapshot-response'

export function listProductsResponse(filters: CatalogFilters) {
 return snapshotResponse(({ products }) => ({ products: filterProducts(products, filters) }))
}

export function productResponse(slug: string) {
 return snapshotResponse(({ products }) => {
  const product = products.find(({ product }) => product.slug === slug)?.product
  return product ? { product } : null
 })
}

export async function isProductMissing(slug: string) {
 const snapshot = await readCommercialSnapshot()
 return !!snapshot && !snapshot.projection.products.some((product) => product.slug === slug) && snapshot.remaining() > 0
}
