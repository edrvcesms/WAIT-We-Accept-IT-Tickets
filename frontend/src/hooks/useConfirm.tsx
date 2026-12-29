import { useState } from "react";

export default function useConfirm() {
  const [request, setRequest] = useState<{ title: string; message: string; resolve: (ok: boolean) => void } | null>(null);

  const confirm = (title: string, message: string) =>
    new Promise<boolean>((resolve) => setRequest({ title, message, resolve }));
  const close = (ok: boolean) => { request?.resolve(ok); setRequest(null); };

  const dialog = request && (
    <div className="confirm-backdrop fixed inset-0 z-[60] grid place-items-center bg-slate-900/60 p-4"
      onClick={(e) => e.target === e.currentTarget && close(false)}
      onKeyDown={(e) => e.key === "Escape" && close(false)}>
      <style>{`
        @keyframes confirm-fade { from { opacity: 0 } }
        @keyframes confirm-pop { from { opacity: 0; transform: translateY(12px) scale(.96) } }
        @media (prefers-reduced-motion: no-preference) {
          .confirm-backdrop { animation: confirm-fade .18s ease-out }
          .confirm-panel { animation: confirm-pop .22s ease-out }
        }
      `}</style>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message"
        className="confirm-panel w-full max-w-sm rounded-xl border-t-4 border-blue-500 bg-white p-6 shadow-xl">
        <h2 id="confirm-title" className="text-lg font-semibold text-emerald-950">{request.title}</h2>
        <p id="confirm-message" className="mt-2 text-sm text-slate-600">{request.message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" autoFocus onClick={() => close(false)}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
          <button type="button" onClick={() => close(true)}
            className="cursor-pointer rounded-lg bg-emerald-950 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">Confirm</button>
        </div>
      </div>
    </div>
  );

  return [confirm, dialog] as const;
}