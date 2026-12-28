import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../config/axiosInstance";
import { useAuthStore } from "../../store/authStore";

interface Ticket {
  id: number;
  job_order_no: string;
  types: string[];
  other_type: string | null;
  description: string;
  status: "pending" | "assigned" | "completed";
  created_at: string;
}

interface Paginated {
  data: Ticket[];
  current_page: number;
  last_page: number;
  total: number;
}

const TYPES: Record<string, string> = {
  network: "Network", software: "Software", hardware: "Hardware",
  information_system: "Information system", website: "Website",
  govmail: "GovMail", others: "Others",
};

const STATUS = {
  pending: { label: "Pending", style: "bg-amber-100 text-amber-900" },
  assigned: { label: "Assigned", style: "bg-sky-100 text-sky-900" },
  completed: { label: "Completed", style: "bg-emerald-100 text-emerald-900" },
};

const controlClass =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-800/20";
const buttonClass = "rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40";

export default function MyTickets() {
  const userId = useAuthStore((state) => state.user?.id);
  const [input, setInput] = useState("");
  const [filters, setFilters] = useState({ search: "", status: "", type: "", page: 1 });

  // Changing a filter goes back to page 1
  const setFilter = (name: string, value: string) =>
    setFilters((f) => ({ ...f, [name]: value, page: 1 }));

  const goTo = (page: number) => setFilters((f) => ({ ...f, page }));

  // Wait until the person stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => (f.search === input ? f : { ...f, search: input, page: 1 }));
    }, 400);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["tickets", userId, filters], // userId keeps accounts' caches apart
    queryFn: async () => {
      const res = await api.get<Paginated>("/api/tickets", { params: filters });
      if (!Array.isArray(res.data?.data)) throw new Error("Unexpected response");
      return res.data;
    },
    placeholderData: keepPreviousData,
    retry: 1,
  });

  const isLoading = !data && isFetching;
  const hasFilters = Boolean(filters.search || filters.status || filters.type);

  return (
    <div className="mx-auto max-w-5xl text-slate-700">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">My Tickets</h1>
        <Link to="/my-dashboard/new" className="rounded-md bg-sky-800 px-4 py-2 text-sm font-medium text-white">
          New request
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <input type="search" aria-label="Search tickets" placeholder="Search job order no. or description"
            className={`${controlClass} min-w-56 flex-1`} value={input}
            onChange={(e) => setInput(e.target.value)} />
          <select aria-label="Status" className={controlClass} value={filters.status}
            onChange={(e) => setFilter("status", e.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(STATUS).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select aria-label="Type" className={controlClass} value={filters.type}
            onChange={(e) => setFilter("type", e.target.value)}>
            <option value="">All types</option>
            {Object.entries(TYPES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div role="status" className="flex flex-col items-center gap-3 p-12 text-sm">
            <div className="size-10 animate-spin rounded-full border-4 border-slate-200 border-t-sky-800" />
            Loading tickets...
          </div>
        ) : !data ? (
          <p role="alert" className="p-12 text-center text-sm text-red-700">
            {isError ? "Tickets could not be loaded." : "No connection."}{" "}
            <button type="button" className="underline" onClick={() => refetch()}>Try again</button>
          </p>
        ) : data.data.length === 0 ? (
          <div className="p-12 text-center text-sm">
            <p className="text-base font-semibold text-slate-900">
              {hasFilters ? "No matching tickets" : "No tickets yet"}
            </p>
            <p className="mt-1">
              {hasFilters ? "Try a different search or filter." : "Your submitted requests will appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Job Order No.", "Date requested", "Type", "Description", "Status"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 ${isFetching ? "opacity-60" : ""}`}>
                {data.data.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{t.job_order_no}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {new Date(t.created_at).toLocaleDateString("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" })}
                    </td>
                    <td className="px-4 py-3">{t.other_type ?? t.types.map((v) => TYPES[v]).join(", ")}</td>
                    <td className="max-w-xs truncate px-4 py-3">{t.description}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS[t.status].style}`}>
                        {STATUS[t.status].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <p>Page {data.current_page} of {data.last_page} ({data.total} tickets)</p>
            <div className="flex gap-2">
              <button type="button" className={buttonClass} disabled={filters.page <= 1}
                onClick={() => goTo(filters.page - 1)}>Previous</button>
              <button type="button" className={buttonClass} disabled={filters.page >= data.last_page || isFetching}
                onClick={() => goTo(filters.page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}