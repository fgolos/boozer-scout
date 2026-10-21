type Props = {
  icon?: string
  title?: string
  description?: string
  action?: React.ReactNode
}

export default function EmptyState({ icon = '🍾', title = 'Nothing here yet', description, action }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="text-5xl mb-4">{icon}</div>
      <h3 className="text-base font-semibold text-gray-700 mb-1">{title}</h3>
      {description && <p className="text-sm text-gray-400 max-w-xs mb-4">{description}</p>}
      {action}
    </div>
  )
}
