import Link from 'next/link'
import Settings from './Settings'

type Props = {
  title?: string
  action?: React.ReactNode
}

export default function PageHeader({ title, action }: Props) {
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200 px-2 py-2 shadow-sm">
      <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-1.5 font-bold text-lg text-indigo-600 hover:text-indigo-700 shrink-0">
          <span>🔎</span>
          <span className="hidden sm:inline">Boozer Scout</span>
        </Link>
        {title && <h1 className="min-w-0 truncate font-bold text-lg">{title}</h1>}
        <nav className="flex shrink-0 items-center gap-3 text-sm">
          <Link href="/basket" className="text-gray-500 hover:text-indigo-600">Basket</Link>
          <Link href="/stores" className="text-gray-500 hover:text-indigo-600">Stores</Link>
          {action}
          <Settings />
        </nav>
      </div>
    </header>
  )
}
