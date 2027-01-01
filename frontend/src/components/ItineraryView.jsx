import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const inr = (n) => "₹" + new Intl.NumberFormat("en-IN").format(n);
const ICON = { attraction: "🏛️", restaurant: "🍽️", hotel: "🛏️" };

function SortableStop({ stop, index }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.uid,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-start gap-3 rounded-lg border bg-white p-3 ${
        isDragging ? "opacity-60 shadow-lg" : ""
      }`}
    >
      <button
        type="button"
        aria-label={`Drag to reorder ${stop.name}`}
        className="cursor-grab touch-none select-none text-slate-400"
        {...attributes}
        {...listeners}
      >
        ⠿
      </button>
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {ICON[stop.kind]} {stop.name}
        </p>
        <p className="text-xs text-slate-500">
          {stop.start_time} · {stop.duration_min} min
          {stop.travel_from_previous_min ? ` · ${stop.travel_from_previous_min} min travel` : ""}
        </p>
        {stop.notes && <p className="mt-1 text-sm text-slate-600">{stop.notes}</p>}
      </div>
      <span className="shrink-0 text-sm font-medium">{inr(stop.est_cost_inr)}</span>
    </li>
  );
}

function DayList({ day, onReorder }) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = day.stops.map((s) => s.uid);

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    onReorder(day.day, arrayMove(day.stops, ids.indexOf(active.id), ids.indexOf(over.id)));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {day.stops.map((stop, i) => (
            <SortableStop key={stop.uid} stop={stop} index={i} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function RefineBox({ onRefine, refining }) {
  const [text, setText] = useState("");

  const submit = (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    onRefine(text.trim());
    setText("");
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='Refine it, e.g. "make day 2 more relaxed" or "swap the hotel for a cheaper one"'
        className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={refining}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {refining ? "Updating…" : "Update plan"}
      </button>
    </form>
  );
}

export default function ItineraryView({ trip, activeDay, onSelectDay, onReorder, onRefine, refining }) {
  const { itinerary, warnings } = trip;
  const used = itinerary.budget_inr ? (itinerary.total_cost_inr / itinerary.budget_inr) * 100 : 0;
  const visibleDays = itinerary.days.filter((d) => activeDay == null || d.day === activeDay);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <h2 className="text-xl font-semibold">{itinerary.destination}</h2>
        <p className="mt-1 text-sm text-slate-600">{itinerary.summary}</p>

        <div className="mt-4">
          <div className="flex justify-between text-sm">
            <span>
              Estimated cost <strong>{inr(itinerary.total_cost_inr)}</strong>
            </span>
            <span className="text-slate-500">Budget {inr(itinerary.budget_inr)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full ${itinerary.within_budget ? "bg-emerald-500" : "bg-red-500"}`}
              style={{ width: `${Math.min(100, used)}%` }}
            />
          </div>
        </div>

        {warnings.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {warnings.map((w) => (
              <li key={w}>⚠️ {w}</li>
            ))}
          </ul>
        )}

        {itinerary.hotel && (
          <p className="mt-3 text-sm">
            🛏️ <strong>{itinerary.hotel.name}</strong> · {inr(itinerary.hotel.est_cost_inr)} for the stay
            {itinerary.hotel.notes ? ` · ${itinerary.hotel.notes}` : ""}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSelectDay(null)}
          className={`rounded-full border px-3 py-1 text-sm ${
            activeDay == null ? "bg-slate-900 text-white" : "bg-white"
          }`}
        >
          All days
        </button>
        {itinerary.days.map((d) => (
          <button
            key={d.day}
            type="button"
            onClick={() => onSelectDay(d.day)}
            className={`rounded-full border px-3 py-1 text-sm ${
              activeDay === d.day ? "bg-slate-900 text-white" : "bg-white"
            }`}
          >
            Day {d.day}
          </button>
        ))}
      </div>

      {visibleDays.map((day) => (
        <section key={day.day} className="space-y-2">
          <h3 className="font-semibold">
            Day {day.day}: {day.title}
          </h3>
          <DayList day={day} onReorder={onReorder} />
        </section>
      ))}
      <p className="text-xs text-slate-400">
        Drag the ⠿ handle to reorder stops. The map updates, but costs and times are not recalculated.
      </p>

      {itinerary.tips.length > 0 && (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <h3 className="mb-1 font-semibold">Tips</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            {itinerary.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      <RefineBox onRefine={onRefine} refining={refining} />
    </div>
  );
}
