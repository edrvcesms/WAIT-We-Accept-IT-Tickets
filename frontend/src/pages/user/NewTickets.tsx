import { useState, type FormEvent } from "react";
import { api } from "../../config/axiosInstance";
import { useAuthStore } from "../../store/authStore";

const REQUEST_TYPES = [
  { value: "network", label: "Network troubleshooting" },
  { value: "software", label: "Software installation/troubleshooting" },
  { value: "hardware", label: "Hardware installation/troubleshooting" },
  { value: "information_system", label: "Information system troubleshooting" },
  { value: "website", label: "Website assistance" },
  { value: "govmail", label: "GovMail assistance" },
  { value: "others", label: "Others" },
];

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-800/20";
const headingClass = "mb-4 text-base font-semibold text-slate-900";
const emptyForm = { section: "", type: "", other_type: "", description: "" };

export default function NewTicket() {
  const user = useAuthStore((state) => state.user);
  const [form, setForm] = useState(emptyForm);
  const [submitted, setSubmitted] = useState<{ job_order_no: string; created_at: string } | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.type) return setError("Select a type of request.");

    setError("");
    setIsSubmitting(true);
    try {
      const { type, ...rest } = form;
      const { data } = await api.post("/api/tickets", { ...rest, types: [type] });
      setSubmitted(data);
      setForm(emptyForm);
    } catch (err: any) {
      setError(err.response?.data?.message ?? "The request could not be submitted.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}
      className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm">
      <header className="border-t-4 border-sky-800 border-b border-b-slate-200 px-6 py-5">
        <h1 className="text-xl font-semibold text-slate-900">Job Order Request</h1>
        <p className="mt-1 text-sm">The job order number and date are recorded when you submit.</p>
      </header>

      <div className="divide-y divide-slate-200">
        <section className="p-6">
          <h2 className={headingClass}>Requester information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium">Requested by</p>
              <p className="mt-1.5 rounded-md bg-slate-100 px-3 py-2.5 text-sm text-slate-900">{user?.name}</p>
            </div>
            <label className="text-sm font-medium">Section/Division
              <input className={inputClass} required maxLength={150} value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value })} />
            </label>
          </div>
        </section>

        <fieldset className="p-6">
          <legend className={`${headingClass} float-left w-full`}>Type of request</legend>
          <div className="clear-both grid gap-3 sm:grid-cols-2">
            {REQUEST_TYPES.map(({ value, label }) => (
              <label key={value}
                className="flex cursor-pointer items-center gap-3 rounded-md border border-slate-300 px-3 py-3 text-sm hover:bg-slate-50 has-[:checked]:border-sky-800 has-[:checked]:bg-sky-50">
                <input type="radio" name="type" className="size-4 accent-sky-800" required
                  checked={form.type === value}
                  onChange={() => setForm({ ...form, type: value, other_type: "" })} />
                {label}
              </label>
            ))}
          </div>
          {form.type === "others" && (
            <label className="mt-4 block text-sm font-medium">Please specify
              <input className={inputClass} required maxLength={150} value={form.other_type}
                onChange={(e) => setForm({ ...form, other_type: e.target.value })} />
            </label>
          )}
        </fieldset>

        <section className="p-6">
          <label className={`${headingClass} block`}>Request description
            <textarea className={inputClass} rows={6} required maxLength={2000}
              placeholder="Describe the problem, the equipment or system affected, and when it started."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <p className="-mt-2 text-right text-xs text-slate-500">{form.description.length}/2000</p>
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
        {error && <p role="alert" className="mr-auto text-sm text-red-700">{error}</p>}
        <button type="button" onClick={() => { setForm(emptyForm); setError(""); }}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium">
          Clear
        </button>
        <button type="submit" disabled={isSubmitting}
          className="rounded-md cursor-pointer bg-sky-800 px-5 py-2 text-sm font-medium text-white hover:bg-sky-900 disabled:opacity-60">
          {isSubmitting ? "Submitting..." : "Submit request"}
        </button>
      </footer>

      {submitted && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="success-title"
            className="w-full max-w-md rounded-lg bg-white p-8 text-center shadow-xl">
            <h2 id="success-title" className="text-xl font-semibold">Request submitted</h2>
            <p className="mt-2 text-slate-600">Job Order No.</p>
            <p className="my-3 text-3xl font-semibold text-sky-900">{submitted.job_order_no}</p>
            <p className="text-sm text-slate-600">
              {new Date(submitted.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}
            </p>
            <button type="button"  autoFocus onClick={() => setSubmitted(null)}
              className="mt-6 rounded-md cursor-pointer bg-sky-800 px-6 py-2 text-white">OK</button>
          </div>
        </div>
      )}
    </form>
  );
}