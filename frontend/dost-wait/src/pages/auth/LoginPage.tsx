import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import useAuth from '../../hooks/useAuth'
import useAppBranding from '../../hooks/useAppBranding'
import { login } from '../../services/authService'

const controlClass = 'h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'

export default function LoginPage() {
  const { setSession } = useAuth()
  const { branding, error: brandingError } = useAppBranding()
  const navigate = useNavigate()
  const location = useLocation()
  const [credentials, setCredentials] = useState({ email: '', password: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const state = location.state as { from?: string } | null
      const authenticated = await login(credentials.email, credentials.password)
      setSession(authenticated)
      const roles = authenticated.user.roles
      const destination = state?.from ?? (roles.includes('Personnel') ? '/personnel' : roles.includes('Admin') || roles.includes('Super Admin') ? '/admin' : '/requestee')
      navigate(destination, { replace: true })
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to sign in.'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-[1.15fr_.85fr]">
      <section className="relative hidden overflow-hidden flex-col justify-center bg-gradient-to-br from-blue-950 via-blue-800 to-blue-700 px-[8vw] text-white lg:flex">
        <Link to="/requestee" className="absolute left-[8vw] top-10 text-sm font-semibold text-blue-100">← Request form</Link>
        <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/40 bg-white/10 text-3xl font-extrabold">W</div>
        <p className="mt-7 text-xs font-bold tracking-[.18em]">DOST-FPRDI</p>
        <h1 className="mt-1 text-5xl font-bold leading-tight tracking-[.04em]">{branding.app_name}</h1>
        <h2 className="mt-4 text-2xl font-medium">{branding.app_description}</h2>
        {brandingError && <p role="status" className="sr-only">System branding could not be loaded: {brandingError}</p>}
      </section>

      <section className="grid min-h-screen place-items-center px-6 py-12">
        <form onSubmit={submit} aria-busy={submitting} className="w-full max-w-sm">
          <Link to="/requestee" className="mb-10 inline-flex text-sm font-semibold text-blue-700 lg:hidden">← Request form</Link>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Secure access</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Sign in to WAIT</h1>
          <p className="mt-2 text-sm text-slate-500">Enter your account credentials to continue.</p>
          {error && <p role="alert" aria-live="polite" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <fieldset disabled={submitting} className="contents">
            <label className="mt-8 block text-sm font-semibold text-slate-700">Email<input type="email" name="email" autoComplete="email" spellCheck={false} value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} required className={`mt-2 ${controlClass}`} /></label>
            <label className="mt-5 block text-sm font-semibold text-slate-700">Password<input type="password" name="password" autoComplete="current-password" value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} required className={`mt-2 ${controlClass}`} /></label>
          </fieldset>
          <button type="submit" disabled={submitting} className="mt-7 h-12 w-full rounded-lg bg-blue-700 text-sm font-semibold text-white shadow-lg shadow-blue-700/20 hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-70">
            {submitting ? <LoadingSpinner label="Signing in…" /> : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
