import { create } from "zustand";

interface Item { id: number; message: string; type: "success" | "error" }

const useToasts = create<{ items: Item[] }>(() => ({ items: [] }));
const remove = (id: number) => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));

let nextId = 0;
function show(message: string, type: Item["type"]) {
  const id = ++nextId;
  useToasts.setState((s) => ({ items: [...s.items, { id, message, type }].slice(-3) }));
  setTimeout(() => remove(id), type === "error" ? 6000 : 3500);
}

// Use anywhere: toast.success("Permission created.")
export const toast = {
  success: (message: string) => show(message, "success"),
  error: (message: string) => show(message, "error"),
};

const CSS = `
.toast-mark circle, .toast-mark path { stroke-dasharray: 1; }
@keyframes toast-in { from { opacity: 0; transform: translateX(110%) } }
@keyframes toast-draw { from { stroke-dashoffset: 1 } }
@keyframes toast-pop { 50% { transform: scale(1.18) } }
@media (prefers-reduced-motion: no-preference) {
  .toast { animation: toast-in .35s cubic-bezier(.2,.9,.3,1.2) }
  .toast-mark { animation: toast-pop .35s ease-out .65s }
  .toast-mark circle { animation: toast-draw .45s ease-out both }
  .toast-mark path { animation: toast-draw .3s ease-out .4s both }
}`;

// Add <Toaster /> once, in App.tsx
export default function Toaster() {
  const items = useToasts((s) => s.items);

  return (
    <div aria-live="polite" className="fixed right-4 top-4 z-[70] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3">
      <style>{CSS}</style>
      {items.map(({ id, message, type }) => (
        <div key={id} className={`toast flex items-center gap-3 rounded-xl border-l-4 bg-white p-4 text-sm text-slate-800 shadow-xl ${type === "success" ? "border-green-600" : "border-red-600"}`}>
          <svg viewBox="0 0 36 36" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            className={`toast-mark size-9 shrink-0 ${type === "success" ? "stroke-green-600" : "stroke-red-600"}`}>
            <circle cx="18" cy="18" r="16" pathLength="1" />
            <path pathLength="1" d={type === "success" ? "M10 18.5l5.5 5.5L26 13" : "M12 12l12 12M24 12L12 24"} />
          </svg>
          <p className="flex-1 font-medium">{message}</p>
          <button type="button" onClick={() => remove(id)} aria-label="Dismiss" className="cursor-pointer text-lg text-slate-400 hover:text-slate-700">×</button>
        </div>
      ))}
    </div>
  );
}