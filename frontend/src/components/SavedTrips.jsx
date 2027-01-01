import { useQuery } from "@tanstack/react-query";
import { listTrips } from "../api";

const inr = (n) => "₹" + new Intl.NumberFormat("en-IN").format(n);

export default function SavedTrips({ onOpen, activeId }) {
  const { data: trips = [], isLoading, error } = useQuery({ queryKey: ["trips"], queryFn: listTrips });

  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-2 font-semibold">Saved trips</h2>
      {isLoading && <p className="text-sm text-slate-500">Loading…</p>}
      {error && <p className="text-sm text-red-600">Could not load trips.</p>}
      {!isLoading && !error && trips.length === 0 && (
        <p className="text-sm text-slate-500">Nothing saved yet.</p>
      )}
      <ul className="space-y-1">
        {trips.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onOpen(t.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                t.id === activeId ? "bg-blue-50 font-medium" : ""
              }`}
            >
              {t.destination}
              <span className="block text-xs text-slate-500">
                {inr(t.budget_inr)} · {new Date(t.created_at).toLocaleDateString()}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
