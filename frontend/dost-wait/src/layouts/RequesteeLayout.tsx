import { NavLink, Outlet } from 'react-router-dom'
import AppHeader from './AppHeader'

export default function RequesteeLayout() {
  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-5 py-2 text-sm font-semibold ${isActive ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-blue-700'}`

  return (
    <div className="min-h-screen bg-blue-50/30">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 pb-12 pt-8">
        <nav aria-label="Requestee pages" className="mb-7 flex justify-center">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <NavLink to="/requestee" end className={tabClass}>Submit</NavLink>
            <NavLink to="/requestee/track" className={tabClass}>Track</NavLink>
          </div>
        </nav>
        <Outlet />
      </main>
    </div>
  )
}
