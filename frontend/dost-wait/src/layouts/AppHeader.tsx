import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useAppBranding from '../hooks/useAppBranding'

export default function AppHeader() {
  const { session, setSession } = useAuth()
  const { branding, error } = useAppBranding()
  return (
    <header className="border-b border-slate-200/80 bg-white/95">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
        <Link to="/requestee" className="flex items-center gap-3 text-left">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-700 text-sm font-bold text-white">W</span>
          <span>
            <span className="block text-sm font-bold text-blue-800">{branding.app_name}</span>
            <span className="block text-xs text-slate-500">{branding.app_description}</span>
          </span>
        </Link>
        {session ? <button type="button" onClick={() => setSession(null)} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Logout</button> : <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">Login</Link>}
      </div>
      {error && <p role="status" className="sr-only">System branding could not be loaded: {error}</p>}
    </header>
  )
}
