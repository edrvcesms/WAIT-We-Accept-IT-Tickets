import { useState, type FormEvent, type ReactNode } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as service from "../../services/superadmin/roleAccessService";
import type { Kind, Permission, Role } from "../../services/superadmin/roleAccessService";
import QueryState, { errorText } from "../../components/QueryState";
import PermissionBadges, { Legend } from "../../components/PermissionBadge";
import { toast } from "../../components/Toast";
import useConfirm from "../../hooks/useConfirm";
import { useAuthStore } from "../../store/authStore";
import { Pencil, Trash2 } from "lucide-react";
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-blue-500";
const primary = "cursor-pointer rounded-lg bg-emerald-950 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60";
const secondary = "cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60";
const link = "cursor-pointer text-sm font-medium text-emerald-800 hover:underline";
const card = "overflow-x-auto rounded-xl border border-slate-200 bg-white";
const head = "border-b-2 border-blue-500 bg-emerald-50 text-emerald-950";

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border-t-4 border-blue-500 bg-white p-6 shadow-xl">
        <div className="mb-4 flex justify-between">
          <h2 className="text-lg font-semibold text-emerald-950">{title}</h2>
          <button type="button" autoFocus onClick={onClose} className={link}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

type Item = Partial<Role & Permission>;
type Dialog = { type: "form" | "delete" | "view"; kind: Kind; item?: Item };

export default function RoleAccess() {
  const [tab, setTab] = useState<"Roles" | "Permissions" | "Assign Permissions">("Roles");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [roleId, setRoleId] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const client = useQueryClient();

  const roles = useQuery({ queryKey: ["roles", search, page], queryFn: () => service.getRoles({ search, page }), enabled: tab === "Roles", placeholderData: keepPreviousData });
  const permissions = useQuery({ queryKey: ["permissions"], queryFn: service.getPermissions, enabled: tab !== "Roles" });
  const detail = useQuery({ queryKey: ["role", dialog?.item?.id], queryFn: () => service.getRole(dialog!.item!.id!), enabled: dialog?.type === "view" });

  const done = (message: string) => { toast.success(message); client.invalidateQueries(); };
  const save = useMutation({
    mutationFn: (body: object) => service.saveItem(dialog!.kind, body, dialog!.item?.id),
    onSuccess: () => { setDialog(null); done(`${dialog!.kind === "roles" ? "Role" : "Permission"} ${dialog!.item ? "updated" : "created"}.`); },
    onError: (error) => toast.error(errorText(error)),
  });
  const remove = useMutation({
    mutationFn: () => service.deleteItem(dialog!.kind, dialog!.item!.id!),
    onSuccess: () => { setDialog(null); setPage(1); setRoleId(null); done(`${dialog!.kind === "roles" ? "Role" : "Permission"} deleted.`); },
    onError: (error) => toast.error(errorText(error)),
  });
  const open = (next: Dialog | null) => { save.reset(); remove.reset(); setDialog(next); };
  const leave = async () => !dirty || (await confirm("Discard changes?", "Your unsaved permission changes will be lost."));
  const goTo = async (next: typeof tab) => { if (await leave()) { setDirty(false); setSearch(""); setPage(1); setTab(next); } };
  const fieldError = (name: string) => (save.error as any)?.response?.data?.errors?.[name]?.[0] as string | undefined;

  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); };
  const shown = (permissions.data ?? []).filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 text-slate-700">
      <header>
        <h1 className="text-2xl font-semibold text-emerald-950">Role & access management</h1>
        <p className="text-sm text-slate-500">Roles and permissions for the FPRDI job order system</p>
      </header>

      <div role="tablist" className="flex flex-wrap gap-2 border-b border-slate-200">
        {(["Roles", "Permissions", "Assign Permissions"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => t !== tab && goTo(t)}
            className={`cursor-pointer border-b-2 px-4 py-2 text-sm font-medium ${tab === t ? "border-blue-500 text-emerald-950" : "border-transparent text-slate-500"}`}>{t}</button>
        ))}
      </div>

      {tab !== "Assign Permissions" && (
        <div className="flex flex-wrap gap-3">
          <input type="search" aria-label="Search" placeholder={`Search ${tab.toLowerCase()}`} className={`${input} max-w-xs`} value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <button className={`${primary} ml-auto`} onClick={() => open({ type: "form", kind: tab === "Roles" ? "roles" : "permissions" })}>
            Create {tab === "Roles" ? "role" : "permission"}
          </button>
        </div>
      )}

      {tab === "Roles" && <Legend />}
      {tab === "Roles" && (
        <div className={card}>
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className={head}><tr>{["Role", "Users", "Permissions", "Created", "Actions"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200">
              {roles.data?.data.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="p-3"><p className="font-medium capitalize">{r.name}</p><p className="text-slate-500">{r.description}</p></td>
                  <td className="p-3">{r.users_count}</td>
                  <td className="max-w-md p-3"><PermissionBadges items={r.permissions ?? []} limit={4} onMore={() => open({ type: "view", kind: "roles", item: r })} /></td>
                  <td className="p-3">{r.created_at ? new Date(r.created_at).toLocaleDateString("en-PH") : "–"}</td>
                  <td className="p-3">
                    <select aria-label={`Actions for ${r.name}`} className={`${input} cursor-pointer`} value="" onChange={(e) => {
                      const action = e.target.value as "view" | "form" | "delete" | "manage";
                      if (action === "manage") { setRoleId(r.id); goTo("Assign Permissions"); }
                      else open({ type: action, kind: "roles", item: r });
                    }}>
                      <option value="" disabled>Actions</option>
                      <option value="view">View details</option>
                      <option value="form">Edit role</option>
                      <option value="manage">Manage permissions</option>
                      <option value="delete" disabled={r.users_count > 0 || ["user", "staff", "admin", "manager", "superadmin"].includes(r.name)}>Delete role</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <QueryState query={roles} empty={!roles.data?.data.length} emptyText={search ? "No roles match your search." : "No roles yet. Create one to get started."} />
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-3 text-sm">
            <button className={secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            Page {page} of {roles.data?.last_page ?? 1}
            <button className={secondary} disabled={page >= (roles.data?.last_page ?? 1)} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}

      {tab === "Permissions" && (
        <div className={card}>
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className={head}><tr>{["Permission", "Roles", "Actions"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200">
              {shown.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="p-3"><p className="font-medium">{p.name}</p><p className="text-slate-500">{p.description}</p></td>
                  <td className="p-3 capitalize">{p.roles?.map((r) => r.name).join(", ") || "None"}</td>
              <td className="whitespace-nowrap p-2">
  <button type="button" title="Edit permission" aria-label={`Edit ${p.name}`}
    className="cursor-pointer rounded-md p-2 text-slate-600 hover:bg-emerald-50 hover:text-emerald-900"
    onClick={() => open({ type: "form", kind: "permissions", item: p })}>
    <Pencil className="size-4" aria-hidden="true" />
  </button>
  <button type="button" aria-label={`Delete ${p.name}`}
    title={p.roles_count > 0 ? "Remove it from all roles before deleting" : "Delete permission"}
    className="cursor-pointer rounded-md p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
    disabled={p.roles_count > 0}
    onClick={() => open({ type: "delete", kind: "permissions", item: p })}>
    <Trash2 className="size-4" aria-hidden="true" />
  </button>
</td>
                </tr>
              ))}
            </tbody>
          </table>
          <QueryState query={permissions} empty={!shown.length} emptyText={search ? "No permissions match your search." : "No permissions yet. Create one to get started."} />
        </div>
      )}

      {tab === "Assign Permissions" && (
        <Assign key={roleId} roleId={roleId} permissions={permissions} dirty={dirty} setDirty={setDirty}
          select={async (id) => { if (id !== roleId && (await leave())) { setDirty(false); setRoleId(id); } }} />
      )}

      {confirmDialog}
      {dialog?.type === "form" && (
        <Modal title={`${dialog.item ? "Edit" : "Create"} ${dialog.kind === "roles" ? "role" : "permission"}`} onClose={() => open(null)}>
          <form onSubmit={submit} className="space-y-3 text-sm font-medium">
            <label className="block">Name
              <input name="name" required maxLength={dialog.kind === "roles" ? 50 : 100} defaultValue={dialog.item?.name} className={input} />
              <span className="text-red-700">{fieldError("name")}</span>
            </label>
            <label className="block">Description
              <textarea name="description" maxLength={255} defaultValue={dialog.item?.description ?? ""} className={input} />
              <span className="text-red-700">{fieldError("description")}</span>
            </label>
            {save.isError && <p role="alert" className="text-red-700">{errorText(save.error)}</p>}
            <button className={primary} disabled={save.isPending}>{save.isPending ? "Saving..." : "Save"}</button>
          </form>
        </Modal>
      )}
      {dialog?.type === "delete" && (
        <Modal title="Confirm deletion" onClose={() => open(null)}>
          <p className="mb-3 text-sm">Delete “{dialog.item?.name}”? This cannot be undone.</p>
          {remove.isError && <p role="alert" className="mb-3 text-sm text-red-700">{errorText(remove.error)}</p>}
          <button className={primary} disabled={remove.isPending} onClick={() => remove.mutate()}>{remove.isPending ? "Deleting..." : "Delete"}</button>
        </Modal>
      )}
      {dialog?.type === "view" && (
        <Modal title={dialog.item?.name ?? "Role"} onClose={() => open(null)}>
          <QueryState query={detail} />
          {detail.data && (
            <div className="space-y-2 text-sm">
              <p>{detail.data.description || "No description."}</p>
              <p>{detail.data.users_count} users, {detail.data.permissions_count} permissions</p>
              <PermissionBadges items={detail.data.permissions ?? []} />
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

// Same words as the badge colours, so filters and colours agree
const ACTIONS = {
  view: ["view", "get", "read", "list", "show", "export"],
  create: ["create", "add", "store", "submit", "post", "generate"],
  update: ["update", "edit", "put", "assign", "manage", "deactivate"],
  delete: ["delete", "remove", "destroy"],
};
type Action = "all" | keyof typeof ACTIONS | "other";

function actionOf(name: string): Action {
  const words = name.toLowerCase().split(/[^a-z]+/);
  const match = Object.entries(ACTIONS).find(([, keys]) => keys.some((k) => words.includes(k)));
  return (match?.[0] as Action) ?? "other";
}

function Check({ label, ids, selected, onToggle }: { label: ReactNode; ids: number[]; selected: number[]; onToggle: (ids: number[], on: boolean) => void }) {
  const count = ids.filter((id) => selected.includes(id)).length;
  const all = ids.length > 0 && count === ids.length;
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" className="size-4 cursor-pointer accent-emerald-800" checked={all}
        onChange={() => onToggle(ids, !all)} />
      {label}
    </label>
  );
}

function Assign({ roleId, select, permissions, dirty, setDirty }: {
  roleId: number | null; select: (id: number) => void; dirty: boolean; setDirty: (value: boolean) => void;
  permissions: ReturnType<typeof useQuery<Permission[]>>;
}) {
  const [roleSearch, setRoleSearch] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<Action>("all");
  const [draft, setDraft] = useState<number[] | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const client = useQueryClient();
  const myRole = useAuthStore((state) => state.userRole);
  const roles = useQuery({ queryKey: ["roles", "all"], queryFn: () => service.getRoles() });
  const saved = useQuery({ queryKey: ["rolePermissions", roleId], queryFn: () => service.getRolePermissions(roleId!), enabled: roleId !== null });
  const selected = draft ?? saved.data ?? [];
  const role = roles.data?.data.find((r) => r.id === roleId);
  const all = permissions.data ?? [];

  const change = (next: number[] | null) => {
    setDraft(next);
    setDirty(next !== null && [...next].sort().join() !== [...(saved.data ?? [])].sort().join());
  };
  const toggle = (ids: number[], on: boolean) => change(on ? [...new Set([...selected, ...ids])] : selected.filter((id) => !ids.includes(id)));
  const sync = useMutation({
    mutationFn: () => service.syncRolePermissions(roleId!, selected),
    onSuccess: async () => { await client.invalidateQueries(); setDraft(null); setDirty(false); toast.success("Permissions saved."); },
    onError: (error) => toast.error(errorText(error)),
  });
  const term = search.trim().toLowerCase();
  const visible = all.filter((p) => (action === "all" || actionOf(p.name) === action) && p.name.toLowerCase().includes(term));
  const ready = role && saved.data && permissions.data;

  return (
    <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
      <aside className={`${card} space-y-2 p-3`}>
        <input type="search" aria-label="Search roles" placeholder="Search roles" className={input} value={roleSearch} onChange={(e) => setRoleSearch(e.target.value)} />
        <QueryState query={roles} empty={!roles.data?.data.some((r) => r.name.includes(roleSearch.toLowerCase()))} emptyText="No roles found." />
        {roles.data?.data.filter((r) => r.name.includes(roleSearch.toLowerCase())).map((r) => (
          <button key={r.id} aria-pressed={r.id === roleId} disabled={sync.isPending} onClick={() => select(r.id)}
            className={`flex w-full cursor-pointer justify-between rounded-lg px-3 py-2 text-sm capitalize ${r.id === roleId ? "bg-emerald-950 text-white" : "hover:bg-emerald-50"}`}>
            <span>{r.name}</span><span>{r.users_count} users</span>
          </button>
        ))}
      </aside>
      <section className={`${card} space-y-4 p-4`}>
        {roleId === null ? <p className="text-sm">Select a role to manage its permissions.</p> : <QueryState query={saved} />}
        <QueryState query={permissions} empty={!all.length} emptyText="No permissions yet. Create them in the Permissions tab." />
        {ready && (
          <>
            <h2 className="text-lg font-semibold capitalize text-emerald-950">{role.name}</h2>
            <input type="search" aria-label="Search permissions" placeholder="Search permissions" className={input} value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {(["all", "view", "create", "update", "delete", "other"] as const).map((a) => (
                <button key={a} type="button" aria-pressed={action === a} onClick={() => setAction(a)}
                  className={`${action === a ? primary : secondary} capitalize`}>
                  {a} ({a === "all" ? all.length : all.filter((p) => actionOf(p.name) === a).length})
                </button>
              ))}
            </div>
            <Legend />
            <fieldset disabled={sync.isPending} className="space-y-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <Check label="Select all shown" ids={visible.map((p) => p.id)} selected={selected} onToggle={toggle} />
                <span>{selected.length} of {all.length} selected</span>
              </div>
              <div className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
                {visible.map((p) => <Check key={p.id} label={<PermissionBadges items={[p]} />} ids={[p.id]} selected={selected} onToggle={toggle} />)}
              </div>
              {!visible.length && <p className="text-slate-500">No permissions match your filters.</p>}
            </fieldset>
            {dirty && <p className="text-sm text-blue-700">You have unsaved changes.</p>}
            {sync.isError && <p role="alert" className="text-sm text-red-700">{errorText(sync.error)} Your selections are kept.</p>}
            <div className="flex justify-end gap-3">
              <button className={secondary} disabled={!dirty || sync.isPending} onClick={() => { change(null); sync.reset(); }}>Cancel changes</button>
              <button className={primary} disabled={!dirty || sync.isPending}
                onClick={async () => { if (await confirm("Save permissions?", `This updates the permissions for ${role.name}${role.name === myRole ? ", which is your own role" : ""}.`)) sync.mutate(); }}>
                {sync.isPending ? "Saving..." : "Save changes"}
              </button>
            </div>
          </>
        )}
      </section>
      {confirmDialog}
    </div>
  );
}