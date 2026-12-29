const TYPES = [
  { label: "View ", words: ["view", "get", "read", "list", "export"], color: "bg-blue-100 text-blue-800" },
  { label: "Create ", words: ["create", "add", "submit", "post", "generate"], color: "bg-green-100 text-green-800" },
  { label: "Update ", words: ["update", "edit", "put", "assign", "manage", "deactivate"], color: "bg-violet-100 text-violet-800" },
  { label: "Delete", words: ["delete", "remove"], color: "bg-red-100 text-red-800" },
];
const chip = "rounded-full px-2.5 py-1 text-xs font-medium";

// The colour comes from the first word of the permission name
const colorOf = (name: string) =>
  TYPES.find((t) => t.words.includes(name.trim().split(/[\s._-]/)[0].toLowerCase()))?.color ?? "bg-slate-100 text-slate-700";

export function Legend() {
  return (
    <div className="flex flex-wrap gap-2">
      {TYPES.map((t) => <span key={t.label} className={`${chip} ${t.color}`}>{t.label}</span>)}
    </div>
  );
}

export default function PermissionBadges({ items, limit, onMore }: {
  items: { id: number; name: string }[]; limit?: number; onMore?: () => void;
}) {
  if (!items.length) return <span className="text-sm text-slate-400">No permissions</span>;
  const shown = limit ? items.slice(0, limit) : items;

  return (
    <div className={`flex flex-wrap gap-1.5 ${limit ? "" : "max-h-72 overflow-y-auto"}`}>
      {shown.map((p) => <span key={p.id} className={`${chip} ${colorOf(p.name)}`}>{p.name}</span>)}
      {items.length > shown.length && (
        <button type="button" onClick={onMore} className={`${chip} cursor-pointer border border-slate-300 hover:bg-slate-50`}>
          +{items.length - shown.length} more
        </button>
      )}
    </div>
  );
}