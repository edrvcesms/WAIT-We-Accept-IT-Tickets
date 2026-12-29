import { useState } from 'react'
import DatabaseBackupsTab from '../../components/admin/system-configuration/DatabaseBackupsTab'
import RequestCategoriesTab from '../../components/admin/system-configuration/RequestCategoriesTab'
import SystemSettingsTab from '../../components/admin/system-configuration/SystemSettingsTab'
import TicketStatusTab from '../../components/admin/system-configuration/TicketStatusTab'

const TABS = [
  { id: 'categories', label: 'Ticket categories' },
  { id: 'priorities', label: 'Priority settings' },
  { id: 'statuses', label: 'Ticket status' },
  { id: 'notifications', label: 'Notification settings' },
  { id: 'general', label: 'General settings' },
  { id: 'backup', label: 'Backups' },
] as const

type Tab = (typeof TABS)[number]['id']

export default function SuperAdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('categories')

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold text-[#083d66]">Super Admin</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">System configuration</h2>
        <p className="mt-1 text-sm text-slate-600">Configure WAIT request options and system behavior.</p>
      </header>

      <div role="tablist" aria-label="System configuration sections" className="flex flex-wrap gap-1 border-b border-blue-100">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`system-config-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`system-config-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-3 py-2.5 text-sm font-semibold hover:text-[#083d66] sm:px-4 ${activeTab === tab.id ? 'border-[#083d66] text-[#083d66]' : 'border-transparent text-slate-500'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id={`system-config-panel-${activeTab}`} role="tabpanel" aria-labelledby={`system-config-tab-${activeTab}`}>
        {activeTab === 'categories' && <RequestCategoriesTab />}
        {activeTab === 'priorities' && (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <h3 className="font-semibold text-slate-800">Priority settings are not configured here yet.</h3>
            <p className="mt-1 text-sm text-slate-500">Existing WAIT priorities remain available to request processing.</p>
          </section>
        )}
        {activeTab === 'statuses' && <TicketStatusTab />}
        {activeTab === 'backup' && <DatabaseBackupsTab />}
        {(activeTab === 'notifications' || activeTab === 'general') && (
          <SystemSettingsTab group={activeTab} />
        )}
      </div>
    </section>
  )
}
