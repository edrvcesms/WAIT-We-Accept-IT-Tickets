import { NavLink, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useAppBranding from '../hooks/useAppBranding'

type OperationsLayoutProps = { title: string; basePath: string; links: Array<{ label: string; to: string }> }

export default function OperationsLayout({ title, basePath, links }: OperationsLayoutProps) {
  const { session, setSession } = useAuth()
  const { branding, error } = useAppBranding()
  return (
    <div className="min-h-screen bg-blue-50/40">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-blue-800 bg-blue-700 text-white md:block">
        <div className="flex h-20 items-center gap-3 border-b border-blue-600 px-6">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white text-lg font-bold text-blue-700">W</span>
          <div><p className="font-bold text-white">{branding.app_name}</p><p className="text-xs text-blue-100">{title}</p></div>
        </div>
        <nav className="space-y-1 p-4" aria-label={`${title} navigation`}>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === basePath} className={({ isActive }) => `block rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-blue-600 text-white' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`}>{link.label}</NavLink>
          ))}
          {session?.user.roles.includes('Super Admin') && (
            <>
              {[
                { label: 'Catalog management', to: '/admin/configuration' },
                { label: 'User accounts', to: '/admin/users' },
                { label: 'Roles and permissions', to: '/admin/access' },
                { label: 'System configuration', to: '/admin/system-settings' },
              ].map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `block rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-blue-600 text-white' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`}>{link.label}</NavLink>)}
            </>
          )}
        </nav>
        <button type="button" onClick={() => setSession(null)} className="absolute bottom-5 left-4 right-4 rounded-lg border border-white/30 py-2 text-sm font-semibold text-white hover:bg-white/10">Logout</button>
      </aside>
      <div className="md:pl-64">
        <header className="flex h-20 items-center justify-between border-b border-blue-100 bg-white px-5 md:px-8">
          <div><h1 className="text-lg font-bold text-slate-900">{title}</h1><p className="text-xs text-slate-500">{branding.app_description}</p></div>
          <div className="text-right"><p className="text-sm font-semibold text-slate-800">{session?.user.name}</p><p className="text-xs text-slate-500">{session?.user.roles.join(', ')}</p></div>
        </header>
        {error && <p role="status" className="sr-only">System branding could not be loaded: {error}</p>}
        <main className="mx-auto max-w-6xl p-5 md:p-8"><Outlet /></main>
      </div>
    </div>
  )
}
