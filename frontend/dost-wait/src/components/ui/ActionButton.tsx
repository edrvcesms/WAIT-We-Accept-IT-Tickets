import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ActionIconName = 'plus' | 'edit' | 'delete' | 'activate' | 'deactivate' | 'key' | 'view' | 'save' | 'cancel' | 'download' | 'database'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ActionIconName
  variant?: 'primary' | 'secondary' | 'danger'
  children: ReactNode
}

const iconContent: Record<ActionIconName, ReactNode> = {
  plus: <path d="M12 5v14m-7-7h14" />,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
  delete: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>,
  activate: <path d="m5 12 4 4L19 6" />,
  deactivate: <><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m10.8 12.2 8-8L21 6.4l-2 2 1.5 1.5-2 2L17 10.4l-3.4 3.4" /></>,
  view: <><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
  save: <><path d="M5 4h12l3 3v13H4V4h1Z" /><path d="M8 4v6h8V4M8 20v-6h8v6" /></>,
  cancel: <path d="m6 6 12 12M18 6 6 18" />,
  download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 17v4h14v-4" /></>,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
}

const variants = {
  primary: 'border-[#083d66] bg-[#083d66] text-white hover:bg-[#062f50]',
  secondary: 'border-blue-200 bg-white text-[#083d66] hover:bg-blue-50',
  danger: 'border-red-200 bg-white text-red-700 hover:bg-red-50',
}

export default function ActionButton({
  icon,
  variant = 'secondary',
  type = 'button',
  className = '',
  children,
  ...props
}: Props) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
        {iconContent[icon]}
      </svg>
      {children}
    </button>
  )
}
