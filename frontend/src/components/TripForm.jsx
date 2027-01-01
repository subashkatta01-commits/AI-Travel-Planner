import { useState } from "react";

const field = "mt-1 w-full rounded-lg border px-3 py-2";

export default function TripForm({ onSubmit, loading }) {
  const [form, setForm] = useState({
    destination: "",
    budget_inr: 20000,
    days: 3,
    travelers: 2,
    style: "balanced",
    interests: "",
  });

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      destination: form.destination.trim(),
      budget_inr: Number(form.budget_inr),
      days: Number(form.days),
      travelers: Number(form.travelers),
      style: form.style,
      interests: form.interests
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="font-semibold">Plan a trip</h2>

      <label className="block text-sm">
        Destination
        <input
          required
          minLength={2}
          placeholder="e.g. Goa, Manali, Jaipur"
          value={form.destination}
          onChange={update("destination")}
          className={field}
        />
      </label>

      <label className="block text-sm">
        Total budget (₹, whole group)
        <input
          type="number"
          required
          min={1000}
          step={500}
          value={form.budget_inr}
          onChange={update("budget_inr")}
          className={field}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          Days
          <input type="number" min={1} max={14} value={form.days} onChange={update("days")} className={field} />
        </label>
        <label className="block text-sm">
          Travellers
          <input
            type="number"
            min={1}
            max={20}
            value={form.travelers}
            onChange={update("travelers")}
            className={field}
          />
        </label>
      </div>

      <label className="block text-sm">
        Travel style
        <select value={form.style} onChange={update("style")} className={field}>
          <option value="budget">Budget</option>
          <option value="balanced">Balanced</option>
          <option value="comfort">Comfort</option>
        </select>
      </label>

      <label className="block text-sm">
        Interests (comma separated)
        <input
          placeholder="beaches, street food, temples"
          value={form.interests}
          onChange={update("interests")}
          className={field}
        />
      </label>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? "Planning…" : "Plan my trip"}
      </button>
    </form>
  );
}
