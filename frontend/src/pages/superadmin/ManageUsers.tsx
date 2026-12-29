import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, KeyRound, Pencil, Plus, Search, UserCheck, UserX, Users } from "lucide-react";
import QueryState, { errorText } from "../../components/QueryState";
import { toast } from "../../components/Toast";
import useConfirm from "../../hooks/useConfirm";
import { api } from "../../config/axiosInstance";

interface Account {
  id: number; employee_id: string | null; first_name: string | null; middle_name: string | null;
  last_name: string | null; name: string; email: string; department: string | null;
  role: string | null; is_active: boolean; created_at: string;
}
interface AccountPage {
  data: Account[]; current_page: number; last_page: number;
  stats: { total: number; active: number; inactive: number };
  roles: string[]; departments: string[];
}
type Dialog = { type: "form" | "view" | "status" | "reset"; account?: Account } | { type: "password"; password: string };

const URL = "/api/admin/users";
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-blue-500";
const primary = "rounded-lg bg-emerald-950 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60";
const secondary = "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm";
const link = "text-sm font-medium text-emerald-800 hover:underline";
const iconButton = "rounded-md p-2 text-slate-600 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-blue-500";
const FIELDS = [
  ["employee_id", "Employee ID"], ["first_name", "First name"], ["middle_name", "Middle name"],
  ["last_name", "Last name"], ["email", "Email"], ["department", "Section / Department"],
] as const;

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border-t-4 border-blue-500 bg-white p-6 shadow-xl">
        <div className="mb-4 flex justify-between">
          <h2 className="text-lg font-semibold text-emerald-950">{title}</h2>
          <button type="button" autoFocus onClick={onClose} className={link}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function ManageAccounts() {
  const [filters, setFilters] = useState({ search: "", role: "", department: "", status: "" });
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  const client = useQueryClient();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const query = useQuery({
    queryKey: ["accounts", { ...filters, search }, page],
    queryFn: async () => (await api.get<AccountPage>(URL, { params: { ...filters, search, page } })).data,
    placeholderData: keepPreviousData,
  });
  const { data, isPending, isError } = query;

  // Step back if the current page no longer exists
  useEffect(() => {
    if (data && page > data.last_page) setPage(data.last_page);
  }, [data, page]);

  const open = (next: Dialog | null) => { setError(""); setFields({}); setDialog(next); };
  const filter = (key: keyof typeof filters, value: string) => { setFilters({ ...filters, [key]: value }); setPage(1); };

  async function run(request: () => Promise<{ data?: { password?: string | null } }>, message: string) {
    setBusy(true); setError(""); setFields({});
    try {
      const res = await request();
      toast.success(message);
      setDialog(res.data?.password ? { type: "password", password: res.data.password } : null);
      await client.invalidateQueries({ queryKey: ["accounts"] });
    } catch (e: any) {
      setError(errorText(e));
      toast.error(errorText(e));
      setFields(e.response?.data?.errors ?? {});
    } finally {
      setBusy(false);
    }
  }

  async function save(e: FormEvent<HTMLFormElement>, account?: Account) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const body = { ...values, is_active: values.is_active === "1" };
    if (account && account.role !== values.role && !(await confirm("Change role", `Change the role of ${account.name} to ${values.role}?`))) return;
    run(() => (account ? api.put(`${URL}/${account.id}`, body) : api.post(URL, body)), account ? "Account updated." : "Account added.");
  }

  const select = (key: "role" | "department" | "status", all: string, options: string[]) => (
    <select aria-label={all} className={input} value={filters[key]} onChange={(e) => filter(key, e.target.value)}>
      <option value="">{all}</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const account = dialog && dialog.type !== "password" ? dialog.account : undefined;

  return (
    <div className="space-y-5 text-slate-700">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-emerald-950">Manage accounts</h1>
          <p className="text-sm text-slate-500">Accounts and roles for the FPRDI job order system</p>
        </div>
        <button type="button" className={`${primary} flex items-center gap-2`} onClick={() => open({ type: "form" })}>
          <Plus className="size-4" aria-hidden="true" />Add account
        </button>
      </header>

      <dl className="grid gap-4 sm:grid-cols-3">
        {([["total", Users, "text-emerald-900 bg-emerald-100"], ["active", UserCheck, "text-green-800 bg-green-100"], ["inactive", UserX, "text-blue-800 bg-blue-100"]] as const).map(([k, Icon, tone]) => (
          <div key={k} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <span className={`rounded-lg p-3 ${tone}`}><Icon className="size-5" aria-hidden="true" /></span>
            <div>
              <dt className="text-sm text-slate-500">{k[0].toUpperCase() + k.slice(1)} accounts</dt>
              <dd className="text-2xl font-semibold text-slate-900">{data?.stats[k] ?? "–"}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" aria-hidden="true" />
          <input type="search" aria-label="Search accounts" placeholder="Search name, email or ID" className={`${input} pl-9`}
            value={filters.search} onChange={(e) => filter("search", e.target.value)} />
        </div>
        {select("role", "All roles", data?.roles ?? [])}
        {select("department", "All departments", data?.departments ?? [])}
        {select("status", "All statuses", ["active", "inactive"])}
        <button type="button" className={secondary} onClick={() => { setFilters({ search: "", role: "", department: "", status: "" }); setPage(1); }}>Clear</button>
      </div>


      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[64rem] text-left text-sm">
          <thead className="border-b-2 border-blue-500 bg-emerald-50 text-emerald-950">
            <tr>{["Employee ID", "Full name", "Email", "Department", "Role", "Status", "Created", "Actions"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data?.data.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="p-3">{a.employee_id ?? "–"}</td>
                <td className="p-3 font-medium text-slate-900">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-900 text-xs text-white">
                      {a.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </span>
                    {a.name}
                  </div>
                </td>
                <td className="p-3">{a.email}</td>
                <td className="p-3">{a.department ?? "–"}</td>
                <td className="p-3"><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium capitalize">{a.role ?? "None"}</span></td>
                <td className="p-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${a.is_active ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}>
                    {a.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="p-3">{new Date(a.created_at).toLocaleDateString("en-PH")}</td>
                <td className="whitespace-nowrap p-2">
                  {([["view", "View details", Eye], ["form", "Edit account and role", Pencil],
                    ["status", a.is_active ? "Deactivate" : "Activate", a.is_active ? UserX : UserCheck],
                    ["reset", "Reset password", KeyRound]] as const).map(([type, label, Icon]) => (
                    <button key={type} type="button" title={label} aria-label={`${label}: ${a.name}`} className={iconButton}
                      onClick={() => open({ type, account: a })}>
                      <Icon className="size-4" aria-hidden="true" />
                    </button>
                  ))}
                </td>
              </tr>
            ))}
            {(isPending || isError || !data?.data.length) && (
              <tr><td colSpan={8}>
                <QueryState query={query} empty={!data?.data.length}
                  emptyText={Object.values(filters).some(Boolean) ? "No accounts match your filters. Clear them to see all accounts." : "No accounts yet. Add one to get started."} />
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {data && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <button className={secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          Page {data.current_page} of {data.last_page}
          <button className={secondary} disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {dialog?.type === "form" && (
        <Modal title={account ? "Edit account" : "Add account"} onClose={() => open(null)}>
          <form onSubmit={(e) => save(e, account)} className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([key, label]) => (
              <label key={key} className="text-sm font-medium">{label}
                <input name={key} type={key === "email" ? "email" : "text"} required={key !== "middle_name"}
                  maxLength={key === "employee_id" ? 30 : key === "email" ? 255 : key === "department" ? 150 : 80}
                  defaultValue={account?.[key] ?? ""} className={input} aria-invalid={!!fields[key]} />
                <span className="text-red-700">{fields[key]?.[0]}</span>
              </label>
            ))}
            <label className="text-sm font-medium">Role
              <select name="role" required defaultValue={account?.role ?? ""} className={input}>
                <option value="" disabled>Select a role</option>
                {data?.roles.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">Status
              <select name="is_active" defaultValue={account?.is_active === false ? "0" : "1"} className={input}>
                <option value="1">Active</option><option value="0">Inactive</option>
              </select>
            </label>
            {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
            <button disabled={busy} className={`${primary} sm:col-span-2`}>{busy ? "Saving..." : "Save account"}</button>
          </form>
        </Modal>
      )}

      {dialog?.type === "view" && account && (
        <Modal title={account.name} onClose={() => open(null)}>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {[...FIELDS.map(([k, l]) => [l, account[k]]), ["Role", account.role], ["Status", account.is_active ? "Active" : "Inactive"]].map(([l, v]) => (
              <div key={l as string}><dt className="text-slate-500">{l}</dt><dd className="break-words">{v || "–"}</dd></div>
            ))}
          </dl>
        </Modal>
      )}

      {(dialog?.type === "status" || dialog?.type === "reset") && account && (
        <Modal title={dialog.type === "reset" ? "Reset password" : account.is_active ? "Deactivate account" : "Activate account"} onClose={() => open(null)}>
          <p className="mb-4 text-sm">Continue for {account.name} ({account.email})?</p>
          {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
          <button disabled={busy} className={primary} onClick={() => run(
            () => dialog.type === "reset"
              ? api.post(`${URL}/${account.id}/reset-password`)
              : api.patch(`${URL}/${account.id}/status`, { is_active: !account.is_active }),
            dialog.type === "reset" ? "Password reset." : "Status updated.")}>Confirm</button>
        </Modal>
      )}

      {confirmDialog}

      {dialog?.type === "password" && (
        <Modal title="Temporary password" onClose={() => open(null)}>
          <p className="text-sm">Copy this now and give it to the account owner. It is shown only once.</p>
          <p className="mt-3 select-all rounded bg-slate-100 p-3 text-lg">{dialog.password}</p>
        </Modal>
      )}
    </div>
  );
}