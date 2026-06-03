interface Props {
  className?: string
}

export default function RunningIcon({ className = '' }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="13.5" cy="5" r="2" />
      <path d="M9 22l2.5-6h1l2.5 6" />
      <path d="M7 13l3-3 4 2 3-4.5" />
      <path d="M10.5 16l-2 3" />
    </svg>
  )
}
