import { Suspense } from 'react'
import PageHeader from '@/components/PageHeader'
import SearchApp from '@/components/SearchApp'

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <PageHeader />
      <Suspense>
        <SearchApp />
      </Suspense>
    </div>
  )
}
