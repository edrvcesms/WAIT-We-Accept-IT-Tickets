import { useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { api } from "../../config/axiosInstance";
import QueryState, { errorText } from "../../components/QueryState";
import { toast } from "../../components/Toast";
import useConfirm from "../../hooks/useConfirm";
import BackupTab from "./Backup";

const BASE = "/api/admin/configuration";
const TABS = { categories: "Ticket Categories", priorities: "Priority Settings", statuses: "Ticket Status", notifications: "Notification Settings", general: "General Settings", backup: "Backup" };
type Tab = keyof typeof TABS;
type Kind = "categories" | "priorities" | "statuses";
type Value = string | number | boolean | null;
interface Row { id: number; name: string; description: string | null; is_active: boolean | number; score?: string; color?: string; type?: string; tickets_count: number; created_at: string; is_system?: boolean | number }
type Errors = Record<string, string[]>;

const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-blue-500";
const primary = "cursor-pointer rounded-lg bg-emerald-950 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60";
const secondary = "cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60";
const icon = "cursor-pointer rounded-md p-2 text-slate-600 hover:bg-emerald-50";
const card = "rounded-xl border border-slate-200 bg-white";
const errorsOf = (e: unknown): Errors => (e as any)?.response?.data?.errors ?? {};

export default function SystemConfiguration() {
  const [tab, setTab] = useState<Tab>("categories");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 text-slate-700">
      <header>
        <h1 className="text-2xl font-semibold text-emerald-950">System configuration</h1>
        <p className="text-sm text-slate-500">Ticket options and system settings</p>
      </header>
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-slate-200">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`cursor-pointer border-b-2 px-4 py-2 text-sm font-medium ${tab === t ? "border-blue-500 text-emerald-950" : "border-transparent text-slate-500"}`}>{TABS[t]}</button>
        ))}
      </div>
      {tab === "backup" ? <BackupTab /> : tab === "notifications" || tab === "general" ? <Settings key={tab} group={tab} /> : <Records key={tab} kind={tab} />}
    </div>
  );
}

function Records({ kind }: { kind: Kind }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ row?: Row; view?: boolean } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["config", kind, search, page],
    queryFn: async () => (await api.get<{ data: Row[]; last_page: number }>(`${BASE}/${kind}`, { params: { search, page } })).data,
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.data ?? [];

  const action = useMutation({
    mutationFn: ({ method, id, body }: { method: "post" | "put" | "delete"; id?: number; body?: object; message: string }) =>
      api.request({ method, url: id ? `${BASE}/${kind}/${id}` : `${BASE}/${kind}`, data: body }),
    onSuccess: (_, v) => { toast.success(v.message); setDialog(null); if (v.method === "delete") setPage(1); client.invalidateQueries({ queryKey: ["config"] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const open = (next: typeof dialog) => { action.reset(); setDialog(next); };

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const id = dialog?.row?.id;
    action.mutate({ method: id ? "put" : "post", id, body: { ...values, is_active: true }, message: id ? "Changes saved." : "Record created." });
  }
  async function destroy(r: Row) {
    if (await confirm("Delete record", `Delete ${r.name}? This cannot be undone.`)) action.mutate({ method: "delete", id: r.id, message: `${r.name} deleted.` });
  }

  const row = dialog?.row;
  const errors = errorsOf(action.error);
  const headers = ["Name", ...(kind === "priorities" ? ["Score"] : []), "Description", ...(kind === "statuses" ? ["Type"] : []), "Tickets", "Created", "Actions"];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input type="search" aria-label="Search" placeholder="Search by name" className={`${input} max-w-xs`} value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <button className={primary} onClick={() => open({})}>Create new</button>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b-2 border-blue-500 bg-emerald-50 text-emerald-950"><tr>{headers.map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="p-3 font-medium">
                  {r.color && <span aria-hidden="true" className="mr-2 inline-block size-3 rounded-full" style={{ backgroundColor: r.color }} />}{r.name}
                </td>
                {kind === "priorities" && <td className="p-3">{Number(r.score).toFixed(2)}</td>}
                <td className="p-3">{r.description || "–"}</td>
                {kind === "statuses" && <td className="p-3 capitalize">{r.type}</td>}
                <td className="p-3">{r.tickets_count}</td>
                <td className="p-3">{new Date(r.created_at).toLocaleDateString("en-PH")}</td>
                <td className="whitespace-nowrap p-2">
                  <button title="View" aria-label={`View ${r.name}`} className={icon} onClick={() => open({ row: r, view: true })}><Eye className="size-4" /></button>
                  <button title="Edit" aria-label={`Edit ${r.name}`} className={icon} onClick={() => open({ row: r })}><Pencil className="size-4" /></button>
                  <button title={r.is_system ? "System status, cannot be deleted" : "Delete"} aria-label={`Delete ${r.name}`} disabled={action.isPending || !!r.is_system} className={`${icon} text-red-600 disabled:cursor-not-allowed disabled:opacity-30`} onClick={() => destroy(r)}><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <QueryState query={query} empty={!rows.length} emptyText={search ? "No matches for your search." : "Nothing here yet. Create one to get started."} />
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-3 text-sm">
          <button className={secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          Page {page} of {query.data?.last_page ?? 1}
          <button className={secondary} disabled={page >= (query.data?.last_page ?? 1)} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4" onKeyDown={(e) => e.key === "Escape" && open(null)}>
          <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border-t-4 border-blue-500 bg-white p-6 shadow-xl">
            <form onSubmit={submit} className="space-y-3 text-sm font-medium">
              <h2 className="text-lg font-semibold text-emerald-950">{dialog.view ? "Details" : row ? "Edit" : "Create"}</h2>
              <fieldset disabled={dialog.view || action.isPending} className="space-y-3">
                <label className="block">Name<input name="name" required maxLength={80} defaultValue={row?.name} className={input} /><span className="text-red-700">{errors.name?.[0]}</span></label>
                {kind === "priorities" && <label className="block">Score (0.00 to 1.00)<input name="score" type="number" step="0.01" min="0" max="1" required defaultValue={row ? Number(row.score).toFixed(2) : ""} className={input} /><span className="text-red-700">{errors.score?.[0]}</span></label>}
                <label className="block">Description<textarea name="description" maxLength={255} defaultValue={row?.description ?? ""} className={input} /><span className="text-red-700">{errors.description?.[0]}</span></label>
                {kind !== "categories" && <label className="block">Color<input name="color" type="color" defaultValue={row?.color ?? "#2563eb"} className="ml-3 h-9 w-16 cursor-pointer align-middle" /></label>}
                {kind === "statuses" && <label className="block">Type<select name="type" defaultValue={row?.type ?? "open"} className={input}>{["open", "active", "waiting", "completed", "cancelled"].map((t) => <option key={t}>{t}</option>)}</select></label>}
              </fieldset>
              {action.isError && <p role="alert" className="text-red-700">{errorText(action.error)}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" autoFocus className={secondary} onClick={() => open(null)}>Close</button>
                {!dialog.view && <button className={primary} disabled={action.isPending}>{action.isPending ? "Saving..." : "Save"}</button>}
              </div>
            </form>
          </div>
        </div>
      )}
      {confirmDialog}
    </>
  );
}

const SWITCHES = [["email_enabled", "Email notifications"], ["email_created", "Email: ticket created"], ["email_status", "Email: status changed"], ["email_escalated", "Email: ticket escalated"], ["email_resolved", "Email: ticket resolved"]];
const FIELDS = [["app_name", "Application name", "text"], ["app_description", "Application description", "text"], ["max_attachment_mb", "Maximum attachment size (MB)", "number"], ["allowed_file_types", "Allowed file types (comma separated)", "text"], ["response_hours", "Default response time (hours)", "number"], ["closed_from", "Stop accepting tickets from (leave blank to always accept)", "time"], ["closed_to", "Accept tickets again at", "time"]];
const DEFAULTS = [["default_category_id", "Default category", "categories"], ["default_priority_id", "Default priority", "priorities"], ["default_status_id", "Default status", "statuses"]] as const;

// Every 30 minutes, saved as "17:00" and shown as "5:00 PM"
const TIMES = Array.from({ length: 48 }, (_, i) => {
  const hour = Math.floor(i / 2);
  const minute = i % 2 ? "30" : "00";
  return { value: `${String(hour).padStart(2, "0")}:${minute}`, label: `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}` };
});

function Settings({ group }: { group: "notifications" | "general" }) {
  const [draft, setDraft] = useState<Record<string, Value>>({});
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["config", group], queryFn: async () => (await api.get<{ data: Record<string, Value> }>(`${BASE}/${group}`)).data.data });
  const options = useQuery({
    queryKey: ["config", "options"],
    enabled: group === "general",
    queryFn: async () => Promise.all(DEFAULTS.map(async ([, , kind]) => (await api.get<{ data: Row[] }>(`${BASE}/${kind}`, { params: { all: 1 } })).data.data)),
  });
  const save = useMutation({
    mutationFn: (body: object) => api.put(`${BASE}/${group}`, body),
    onSuccess: async () => { toast.success("Settings saved."); await client.invalidateQueries({ queryKey: ["config", group] }); setDraft({}); },
    onError: (e) => toast.error(errorText(e)),
  });

  if (!query.data) return <QueryState query={query} />;
  const values = { ...query.data, ...draft };
  const set = (key: string, value: Value) => setDraft({ ...draft, [key]: value });
  const errors = errorsOf(save.error);
  const error = (key: string) => <span className="block text-red-700">{errors[key]?.[0]}</span>;

  return (
    <form className={`${card} mx-auto w-full max-w-2xl space-y-4 p-5 text-sm font-medium`} onSubmit={(e) => { e.preventDefault(); save.mutate(values); }}>
      {group === "notifications" ? SWITCHES.map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center justify-between gap-4">
          {label}
          <input type="checkbox" role="switch" checked={!!values[key]} onChange={(e) => set(key, e.target.checked)}
            className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition checked:bg-emerald-800 checked:after:translate-x-5" />
        </label>
      )) : (
        <>
          {FIELDS.map(([key, label, type]) => (
            <label key={key} className="block">{label}
              {type === "time" ? (
                <select className={`${input} cursor-pointer`} value={String(values[key] ?? "")} onChange={(e) => set(key, e.target.value || null)}>
                  <option value="">None</option>
                  {TIMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              ) : (
                <input type={type} className={input} value={String(values[key] ?? "")} onChange={(e) => set(key, e.target.value)} />
              )}
              {error(key)}
            </label>
          ))}
          <QueryState query={options} />
          {DEFAULTS.map(([key, label], i) => (
            <label key={key} className="block">{label}
              <select className={input} disabled={!options.data} value={String(values[key] ?? "")} onChange={(e) => set(key, e.target.value ? Number(e.target.value) : null)}>
                <option value="">None</option>
                {options.data?.[i].map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>{error(key)}
            </label>
          ))}
        </>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" className={secondary} disabled={!Object.keys(draft).length} onClick={() => setDraft({})}>Cancel changes</button>
        <button className={primary} disabled={!Object.keys(draft).length || save.isPending}>{save.isPending ? "Saving..." : "Save changes"}</button>
      </div>
    </form>
  );
}