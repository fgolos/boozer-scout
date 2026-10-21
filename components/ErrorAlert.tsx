type Props = {
  message: string
  className?: string
}

export default function ErrorAlert({ message, className = '' }: Props) {
  return (
    <p role="alert" className={`rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm px-3 py-2 ${className}`.trim()}>
      {message}
    </p>
  )
}
