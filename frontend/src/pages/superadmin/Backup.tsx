import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Download, Trash2 } from "lucide-react";
import { api } from "../../config/axiosInstance";
import QueryState, { errorText } from "../../components/QueryState";
import { toast } from "../../components/Toast";
import useConfirm from "../../hooks/useConfirm";

const URL = "/api/admin/backups";
const input = "cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const primary = "cursor-pointer rounded-lg bg-emerald-950 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60";
const card = "rounded-xl border border-slate-200 bg-white p-5";
const pad = (n: number) => String(n).padStart(2, "0");
// Saved as "17:05", shown as "5:05 PM"
const to12 = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
};

function TimeModal({ value, onClose, onPick }: { value: string; onClose: () => void; onPick: (time: string) => void }) {
  const [h, m] = value.split(":").map(Number);
  const [hour, setHour] = useState(h % 12 || 12);
  const [minute, setMinute] = useState(m);
  const [period, setPeriod] = useState(h < 12 ? "AM" : "PM");
  const time = `${pad((hour % 12) + (period === "PM" ? 12 : 0))}:${pad(minute)}`;

  return (
    <div className="time-backdrop fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <style>{`
        @keyframes time-in { from { opacity: 0; transform: translateY(12px) scale(.96) } }
        @media (prefers-reduced-motion: no-preference) { .time-panel { animation: time-in .22s ease-out } }
      `}</style>
      <div role="dialog" aria-modal="true" aria-label="Pick backup time" className="time-panel w-full max-w-xs rounded-xl border-t-4 border-blue-500 bg-white p-6 text-center shadow-xl">
        <h2 className="text-lg font-semibold text-emerald-950">Backup time</h2>
        <p aria-live="polite" className="my-3 text-3xl font-semibold text-emerald-900">{to12(time)}</p>
        <div className="flex items-center justify-center gap-2">
          <select autoFocus aria-label="Hour" className={input} value={hour} onChange={(e) => setHour(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          :
          <select aria-label="Minute" className={input} value={minute} onChange={(e) => setMinute(Number(e.target.value))}>
            {Array.from({ length: 60 }, (_, i) => <option key={i} value={i}>{pad(i)}</option>)}
          </select>
          <select aria-label="AM or PM" className={input} value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option>AM</option><option>PM</option>
          </select>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2">Cancel</button>
          <button type="button" onClick={() => onPick(time)} className={primary}>Set time</button>
        </div>
      </div>
    </div>
  );
}

interface Backups { data: { name: string; size: number }[]; schedule: { frequency: string; time: string } }

export default function BackupTab() {
  const [draft, setDraft] = useState<Backups["schedule"] | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["backups"], queryFn: async () => (await api.get<Backups>(URL)).data });
  const action = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; message: string }) => run(),
    onSuccess: async (_, v) => { toast.success(v.message); await client.invalidateQueries({ queryKey: ["backups"] }); setDraft(null); },
    onError: (e) => toast.error(errorText(e)),
  });

  async function download(name: string) {
    try {
      const { data } = await api.get(`${URL}/${name}`, { responseType: "blob" });
      const link = document.createElement("a");
      link.href = window.URL.createObjectURL(data);
      link.download = name;
      link.click();
      window.URL.revokeObjectURL(link.href);
    } catch (e) {
      toast.error(errorText(e));
    }
  }

  if (!query.data) return <QueryState query={query} />;
  const schedule = draft ?? query.data.schedule;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 text-sm">
      <section className={`${card} flex flex-wrap items-end gap-4`}>
        <label className="font-medium">Schedule<br />
          <select className={input} value={schedule.frequency} onChange={(e) => setDraft({ ...schedule, frequency: e.target.value })}>
            <option value="off">Off</option><option value="daily">Daily</option><option value="weekly">Weekly (Monday)</option>
          </select>
        </label>
        <div className="font-medium">Time (Philippines)<br />
          <button type="button" className={`${input} flex min-w-32 items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={schedule.frequency === "off"} onClick={() => setPicking(true)}>
            <Clock className="size-4" aria-hidden="true" />{to12(schedule.time)}
          </button>
        </div>
        <button className={primary} disabled={!draft || action.isPending}
          onClick={() => action.mutate({ run: () => api.put(`${URL}/schedule`, schedule), message: "Backup schedule saved." })}>Save schedule</button>
      </section>

      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-emerald-950">Backups</h2>
          <button className={primary} disabled={action.isPending}
            onClick={() => action.mutate({ run: () => api.post(URL), message: "Backup created." })}>
            {action.isPending ? "Working..." : "Back up now"}
          </button>
        </div>
        {!query.data.data.length && <p className="p-4 text-center text-slate-500">No backups yet.</p>}
        <ul className="divide-y divide-slate-200">
          {query.data.data.map((f) => (
            <li key={f.name} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 break-all">{f.name}</span>
              <span className="text-slate-500">{(f.size / 1024).toFixed(0)} KB</span>
              <button title="Download" aria-label={`Download ${f.name}`} className="cursor-pointer rounded-md p-2 hover:bg-emerald-50" onClick={() => download(f.name)}><Download className="size-4" /></button>
              <button title="Delete" aria-label={`Delete ${f.name}`} disabled={action.isPending} className="cursor-pointer rounded-md p-2 text-red-600 hover:bg-red-50"
                onClick={async () => { if (await confirm("Delete backup", `Delete ${f.name}? This cannot be undone.`)) action.mutate({ run: () => api.delete(`${URL}/${f.name}`), message: "Backup deleted." }); }}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {picking && <TimeModal value={schedule.time} onClose={() => setPicking(false)}
        onPick={(time) => { setDraft({ ...schedule, time }); setPicking(false); }} />}
      {confirmDialog}
    </div>
  );
}