import type { Metadata } from 'next'
import PageHeader from '@/components/PageHeader'
import BasketApp from '@/components/BasketApp'

export const metadata: Metadata = { title: 'Basket' }

export default function BasketPage() {
  return (
    <div className="min-h-screen">
      <PageHeader title="Basket" />
      <BasketApp />
    </div>
  )
}
