'use client'

import { useRouter } from 'next/navigation'
import { startTransition } from 'react'
import { ProductDetailState } from '@/components/product-detail-page'

export default function ProductError({ reset }: { reset: () => void }) {
  const router = useRouter()
  return <ProductDetailState retry={() => startTransition(() => { router.refresh(); reset() })} />
}
