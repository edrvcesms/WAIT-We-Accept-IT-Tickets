export function errorText(error: any) {
  const status = error?.response?.status;
  if (!status) return "Cannot reach the server. Check your connection and try again.";
  if (status === 401 || status === 419) return "Your session expired. Log in again.";
  if (status === 403) return "You do not have permission to do this.";
  if (status === 404) return "That record no longer exists. Refresh the page.";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status >= 500) return "The server had a problem. Try again later.";
  return error.response.data?.message ?? "The request failed.";
}

interface Props {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  empty?: boolean;
  emptyText?: string;
}

export default function QueryState({ query, empty, emptyText = "Nothing to show." }: Props) {
  if (query.isError) {
    return (
      <div role="alert" className="p-6 text-center text-sm text-red-700">
        <p>{errorText(query.error)}</p>
        <button type="button" onClick={() => query.refetch()} className="mt-2 cursor-pointer font-medium underline">Retry</button>
      </div>
    );
  }
  if (query.isPending) {
    return (
      <div role="status" className="flex items-center justify-center gap-3 p-6 text-sm text-slate-500">
        <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-900" />
        Loading...
      </div>
    );
  }
  return empty ? <p className="p-6 text-center text-sm text-slate-500">{emptyText}</p> : null;
}