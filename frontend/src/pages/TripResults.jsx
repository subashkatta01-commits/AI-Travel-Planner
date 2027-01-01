import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import {
  MapContainer, TileLayer, Marker, Popup, Polyline,
} from "react-leaflet";
import {
  MapPin, Bed, Utensils, Landmark, AlertTriangle, Info, Clock, CheckCircle2, ShieldAlert, ArrowLeft, Users
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from "recharts";
import { getTrip } from "../api";

const COLORS = {
  travel: "#1e3a8a",
  stay: "#059669",
  food: "#d97706",
  activities: "#7c3aed",
  local: "#64748b",
};

const PIN_COLORS = {
  origin: "#1e3a8a",
  dest: "#dc2626",
  hotel: "#059669",
  food: "#d97706",
  attraction: "#7c3aed",
  waypoint: "#64748b",
};

export default function TripResults() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const initialTrip = location.state?.trip || null;
  const [trip, setTrip] = useState(initialTrip);
  const [loading, setLoading] = useState(!initialTrip);
  const [activeDay, setActiveDay] = useState(1);
  const [mapCenter, setMapCenter] = useState([20.5937, 78.9629]);
  const [markers, setMarkers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    if (location.state?.trip) {
      setTrip(location.state.trip);
      setLoading(false);
      return () => { cancelled = true; };
    }

    (async () => {
      try {
        setLoading(true);
        const res = await getTrip(id);
        if (!cancelled) setTrip(res.data.trip || res.data);
      } catch (err) {
        if (!cancelled) {
          const isUnsavedId = id === "unsaved" || !/^[0-9a-fA-F]{24}$/.test(id || "");
          setTrip({
            error: isUnsavedId
              ? "This trip wasn't saved to a database. Please generate your trip again."
              : err.message || "Failed to load trip",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, location.state]);

  const {
    summary, routes, itinerary, hotels, restaurants, attractions,
    estimate, warnings, origin, destination, bestTransport,
    transportComparison, sourceOfTruth, aiUsed, aiText,
  } = trip || {};

  const days = itinerary || [];
  const total = estimate?.total || 0;
  const budget = trip?.request?.totalBudget || 0;
  const overBudget = budget > 0 && total > budget;

  useEffect(() => {
    const pts = [];
    if (origin?.lat) pts.push({ ...origin, kind: "origin", label: origin.label || "Origin" });
    if (destination?.lat) pts.push({ ...destination, kind: "dest", label: destination.label || "Destination" });
    (hotels || []).slice(0, 6).forEach((h, i) => {
      if (h.location) pts.push({ ...h.location, kind: "hotel", label: h.name || `Hotel ${i + 1}`, title: h.address });
    });
    (restaurants || []).slice(0, 6).forEach((r, i) => {
      if (r.location) pts.push({ ...r.location, kind: "food", label: r.name || `Restaurant ${i + 1}`, title: r.address });
    });
    (attractions || []).slice(0, 8).forEach((a, i) => {
      if (a.location) pts.push({ ...a.location, kind: "attraction", label: a.name || `Attraction ${i + 1}`, title: a.address });
    });
    setMarkers(pts);
    const first = pts.find((p) => p.kind === "dest") || pts[0];
    if (first) setMapCenter([first.lat, first.lng]);
  }, [hotels, restaurants, attractions, origin, destination]);

  if (loading) {
    return (
      <div className="min-h-screen bg-wander-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-wander-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-wander-muted">Loading your trip plan&hellip;</p>
        </div>
      </div>
    );
  }

  if (trip?.error) {
    return (
      <div className="min-h-screen bg-wander-bg flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-sm w-full text-center rounded-3xl bg-white p-8 border border-wander-border shadow-sm animate-in fade-in zoom-in duration-300">
          <AlertTriangle className="w-12 h-12 text-wander-error mx-auto mb-4" />
          <h2 className="text-xl font-bold text-wander-ink mb-2">Couldn&rsquo;t load trip</h2>
          <p className="text-wander-muted text-sm mb-6">{trip.error}</p>
          <button onClick={() => navigate("/")} className="w-full px-6 py-3 rounded-2xl bg-wander-primary text-white font-medium hover:bg-wander-primary-hover transition-all duration-200">
            Back to planner
          </button>
        </div>
      </div>
    );
  }

  const activeDayData = days.length > 0 ? (days.find((d) => d.day === activeDay) || days[0]) : null;
  const routeLine = routes?.find((r) => r.selected) || routes?.[0] || null;

  return (
    <div className="min-h-screen bg-wander-bg text-wander-ink">
      <header className="bg-white/80 backdrop-blur border-b border-wander-border sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-3 text-wander-muted hover:text-wander-primary transition-colors">
              <ArrowLeft size={18} />
              <span className="font-semibold tracking-tight">Back to planner</span>
            </Link>
            <div className="flex items-center gap-3">
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${overBudget ? "bg-wander-error/10 text-wander-error" : "bg-wander-success/10 text-wander-success"}`}>
                {overBudget ? "Over budget" : "Within budget"}
              </span>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${aiUsed ? "bg-wander-primary/10 text-wander-primary" : "bg-wander-border text-wander-muted"}`}>
                {aiUsed ? "AI-generated" : "Rule-based plan"}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Trip header card */}
        <div className="rounded-3xl bg-white border border-wander-border shadow-sm p-6 sm:p-8 mb-8 animate-in fade-in zoom-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3 text-wander-muted text-sm mb-3">
                <MapPin size={16} /> <span>{origin?.label}</span>
                <span className="w-1 h-1 bg-wander-border rounded-full mx-1"></span>
                <MapPin size={16} fill="currentColor" className="text-wander-accent" /> <span>{destination?.label}</span>
              </div>
              <h1 className="text-3xl font-bold text-wander-ink tracking-tight">{trip.request?.origin} &rarr; {trip.request?.destination}</h1>
              <p className="text-wander-muted text-sm">{summary}</p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-bold text-wander-primary">₹{total.toLocaleString()}</div>
              <div className="text-wander-muted text-xs">Estimated total</div>
              {budget > 0 && (
                <div className={`mt-2 text-xs font-semibold ${overBudget ? "text-wander-error" : "text-wander-success"}`}>
                  {overBudget ? `₹${(total - budget).toLocaleString()} over budget` : `₹${(budget - total).toLocaleString()} remaining`}
                </div>
              )}
            </div>
          </div>
          <div className="grid sm:grid-cols-4 gap-3 pt-6 border-t border-wander-border">
            <Stat label="Days" value={trip.request?.days} icon={<Clock size={16} />} />
            <Stat label="Travellers" value={trip.request?.travellers} icon={<Users size={16} />} />
            <Stat label="Transport" value={(trip.request?.transportationPreference || "flexible").charAt(0).toUpperCase() + (trip.request?.transportationPreference || "flexible").slice(1)} icon={<span className="text-wander-muted">&#128662;</span>} />
            <Stat label="Stay" value={trip.request?.accommodation || "&mdash;"} icon={<Bed size={16} />} />
          </div>
        </div>

        {(warnings?.length || sourceOfTruth) && (
          <div className="mb-8 rounded-xl border border-wander-accent/20 bg-amber-50 p-6 animate-in fade-in duration-300">
            <div className="flex items-start gap-3 mb-3">
              <ShieldAlert className="w-5 h-5 text-wander-accent shrink-0 mt-0.5" />
              <span className="text-sm font-semibold text-wander-accent">Important notices</span>
            </div>
            <ul className="text-sm text-wander-muted space-y-2 list-disc pl-6">
              {warnings?.slice(0, 6).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
              {sourceOfTruth && (
                <li className="mt-3"><strong className="text-wander-ink">Source of truth:</strong> {sourceOfTruth.verified}</li>
              )}
              {sourceOfTruth && (
                <li><strong className="text-wander-ink">Estimates:</strong> {sourceOfTruth.estimated}</li>
              )}
            </ul>
          </div>
        )}

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Left column: Map + Transport */}
          <div className="lg:col-span-2">
            <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden mb-8 animate-in fade-in duration-300">
              <div className="px-6 py-4 border-b border-wander-border bg-wander-bg/50">
                <h3 className="font-bold text-wander-ink">Interactive map</h3>
                <p className="text-[11px] text-wander-muted mt-1">Hotels &middot; Restaurants &middot; Attractions</p>
              </div>
              <div style={{ height: 420 }} className="relative">
                <MapContainer center={mapCenter} zoom={12} scrollWheelZoom={true}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {markers.map((m, i) => (
                    <Marker key={i} position={[m.lat, m.lng]}>
                      <Popup>
                        <div className="min-w-[200px]">
                          <div className="flex items-start gap-3 mb-2">
                            <div className={`trip-pin ${PIN_COLORS[m.kind] || "#64748b"} mt-0.5`}>
                              {m.kind === "origin" ? "O" : m.kind === "dest" ? "D" : m.kind === "hotel" ? "🏨" : m.kind === "food" ? "🍽️" : "★"}
                            </div>
                            <div>
                              <div className="font-semibold text-wander-ink">{m.label}</div>
                              {m.title && <div className="text-[11px] text-wander-muted">{m.title}</div>}
                            </div>
                          </div>
                          <div className="text-[10px] text-wander-muted uppercase tracking-wider">{m.kind.charAt(0).toUpperCase() + m.kind.slice(1)}</div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                  {routeLine && routeLine.verified && origin && destination && (
                    <Polyline positions={[[origin.lat, origin.lng], [destination.lat, destination.lng]]} color="#1e3a8a" weight={3} opacity={0.8} />
                  )}
                </MapContainer>
              </div>
              <div className="px-6 py-4 border-t border-wander-border bg-wander-bg/50 text-[11px] text-wander-muted">
                Road route shown when available (Geoapify/OpenStreetMap). Markers show verified places from Geoapify.
              </div>
            </section>

            <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden animate-in fade-in duration-300">
              <div className="px-6 py-4 border-b border-wander-border bg-wander-bg/50 flex justify-between items-center">
                <h3 className="font-bold text-wander-ink">Transport options</h3>
                <span className="text-[10px] font-bold bg-wander-primary/10 text-wander-primary px-2 py-0.5 rounded">Road routes verified</span>
              </div>
              <div className="divide-y divide-wander-border">
                {(routes || []).map((r, i) => (
                  <div key={i} className="px-6 py-5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-2.5 rounded-full ${r.selected ? "bg-wander-primary" : "bg-wander-border"}`}></div>
                        <span className={`font-semibold ${r.selected ? "text-wander-primary" : "text-wander-ink"} capitalize`}>{r.mode}</span>
                        {r.selected && <span className="text-[10px] font-bold bg-wander-primary/10 text-wander-primary px-2 py-0.5 rounded">Selected</span>}
                        {r.verified && <span className="badge badge-verified ml-2">verified</span>}
                        {!r.verified && <span className="badge badge-estimate ml-2">estimated</span>}
                      </div>
                      <span className="text-sm font-semibold text-wander-ink">{r.distance}</span>
                    </div>
                    <div className="text-wander-muted text-sm mb-1">{r.duration}</div>
                    <div className="text-sm text-wander-ink">Approx cost: <span className="font-bold text-wander-primary">₹{r.estimatedCost?.toLocaleString()}</span> for {trip.request?.travellers} traveller(s)</div>
                    {r.steps?.length && (
                      <div className="mt-2 text-xs text-wander-muted">{r.steps.slice(0, 4).join(" &rarr; ")}</div>
                    )}
                  </div>
                ))}
                {routes?.length === 0 && (
                  <div className="px-6 py-10 text-center text-wander-muted text-sm">No road routes available for these locations.</div>
                )}
                {bestTransport && (
                  <div className="px-6 py-4 border-t border-wander-border bg-green-50 text-xs text-green-700 font-medium">
                    <strong>Cheapest practical:</strong> {bestTransport.mode} (~₹{bestTransport.estimatedCost?.toLocaleString()})
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right column: Itinerary + Expenses */}
          <div className="lg:col-span-2">
            <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden mb-8 animate-in fade-in duration-300">
              <div className="px-6 py-4 border-b border-wander-border bg-wander-bg/50 flex items-center justify-between">
                <h3 className="font-bold text-wander-ink">Day-by-day itinerary</h3>
                <div className="flex gap-1">
                  {days.map((d) => (
                    <button
                      key={d.day}
                      onClick={() => setActiveDay(d.day)}
                      className={`w-9 h-9 rounded-xl text-xs font-medium flex items-center justify-center transition-all duration-200 ${
                        activeDay === d.day ? "bg-wander-primary text-white shadow-md" : "bg-white border border-wander-border text-wander-muted hover:bg-wander-bg hover:text-wander-primary"
                      }`}
                    >
                      {d.day}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-6 sm:p-8 space-y-4">
                {activeDayData ? (
                  <div className="border-l-4 border-wander-primary bg-wander-primary/5 p-4 rounded-r-xl">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-bold text-wander-ink">Day {activeDayData.day} &mdash; {activeDayData.title}</div>
                        <div className="text-[11px] text-wander-muted">{days.length} day trip</div>
                      </div>
                      <span className="text-[10px] font-bold bg-wander-primary/10 text-wander-primary px-2 py-0.5 rounded">Active day</span>
                    </div>
                    <ul className="space-y-3 text-sm text-wander-ink">
                      {activeDayData.activities.map((act, i) => (
                        <li key={i} className="flex gap-3">
                          <span className="w-6 h-6 shrink-0 rounded-full bg-wander-primary/10 text-wander-primary text-xs font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-4 text-[11px] text-wander-muted italic">Estimated day cost: ₹{activeDayData.estimatedCost?.toLocaleString()}</p>
                  </div>
                ) : (
                  <div className="text-center text-wander-muted text-sm py-4">No itinerary data available for this trip.</div>
                )}
                {days.length > 1 && (
                  <div className="text-center text-wander-muted text-sm py-2">Select a day above to view its schedule.</div>
                )}
              </div>
            </section>

            <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden animate-in fade-in duration-300">
              <div className="px-6 py-4 border-b border-wander-border bg-wander-bg/50 flex justify-between items-center">
                <h3 className="font-bold text-wander-ink">Estimated expenses</h3>
                <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded">All estimates unless verified</span>
              </div>
              <div className="p-6 sm:p-8 grid sm:grid-cols-2 gap-6">
                <div>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: "Transport", value: estimate?.travel || 0, color: COLORS.travel },
                          { name: "Stay", value: estimate?.stay || 0, color: COLORS.stay },
                          { name: "Food", value: estimate?.food || 0, color: COLORS.food },
                          { name: "Activities", value: estimate?.activities || 0, color: COLORS.activities },
                          { name: "Local travel", value: estimate?.local || 0, color: COLORS.local },
                        ].filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                      >
                        {[COLORS.travel, COLORS.stay, COLORS.food, COLORS.activities, COLORS.local].map((c, i) => (
                          <Cell key={i} fill={c} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-4 space-y-2 text-sm">
                    {[
                      { label: "Transport", key: "travel", color: COLORS.travel },
                      { label: "Stay", key: "stay", color: COLORS.stay },
                      { label: "Food", key: "food", color: COLORS.food },
                      { label: "Activities", key: "activities", color: COLORS.activities },
                      { label: "Local travel", key: "local", color: COLORS.local },
                    ].map((item) => (
                      <div key={item.key} className="flex justify-between items-center">
                        <span className="text-wander-muted">{item.label}</span>
                        <span className="font-medium" style={{ color: item.color }}>₹{(estimate?.[item.key] || 0).toLocaleString()}</span>
                      </div>
                    ))}
                    <div className="mt-3 pt-3 border-t border-wander-border flex justify-between text-sm font-bold text-wander-ink">
                      <span>Total</span>
                      <span>₹{total.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
                <div className="bg-wander-bg rounded-2xl border border-wander-border p-6">
                  <div className="text-sm font-semibold text-wander-ink mb-3">Budget check</div>
                  <div className="w-full bg-wander-border rounded-full h-3 mb-4 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: budget > 0 ? Math.min(100, (total / budget) * 100) : 0,
                        backgroundColor: overBudget ? "#dc2626" : "#22c55e",
                      }}
                    ></div>
                  </div>
                  <div className="text-[11px] text-wander-muted mb-4">
                    Total ₹{total.toLocaleString()} {budget > 0 ? `of ₹${budget.toLocaleString()}` : ""}
                  </div>
                  <div className="space-y-2 text-sm">
                    {[
                      { label: "Transport", key: "travel" },
                      { label: "Stay", key: "stay" },
                      { label: "Food", key: "food" },
                      { label: "Activities", key: "activities" },
                      { label: "Local travel", key: "local" },
                    ].map((item) => (
                      <div key={item.key} className="flex justify-between">
                        <span className="text-wander-muted">{item.label}</span>
                        <span className="font-medium text-wander-ink">₹{(estimate?.[item.key] || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                  {overBudget ? (
                    <div className="mt-6 p-4 rounded-xl bg-wander-error/5 border border-wander-error/20">
                      <div className="flex items-start gap-2 mb-1">
                        <AlertTriangle className="w-4 h-4 text-wander-error shrink-0 mt-0.5" />
                        <span className="text-sm text-wander-error font-medium">Over budget by ₹{(total - budget).toLocaleString()}</span>
                      </div>
                      <ul className="text-xs text-wander-error list-disc pl-4 mt-2">
                        <li>Choose cheaper transport (e.g. bus/train over flight)</li>
                        <li>Pick budget accommodation (hostel/budget hotel)</li>
                        <li>Reduce paid activities; prefer free attractions</li>
                      </ul>
                    </div>
                  ) : (
                    <div className="mt-6 p-4 rounded-xl bg-wander-success/5 border border-wander-success/20">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-wander-success shrink-0 mt-0.5" />
                        <span className="text-sm text-wander-success font-medium">Within budget</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {aiText && (
              <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden animate-in fade-in duration-300">
                <div className="px-6 py-4 border-b border-wander-border bg-wander-bg/50 flex items-center gap-3">
                  <Info size={18} className="text-wander-primary" />
                  <h3 className="font-bold text-wander-ink">AI travel assistant notes</h3>
                  <span className="badge badge-verified ml-auto">AI-generated</span>
                </div>
                <div className="p-6 sm:p-8 text-sm text-wander-ink whitespace-pre-line">{aiText}</div>
              </section>
            )}
          </div>
        </div>

        {/* Places section */}
        <section className="mt-8 grid sm:grid-cols-3 gap-6">
          <PlaceList title="Hotels & stays" items={hotels || []} icon={<Bed size={18} />} kind="hotel" color="bg-green-100 text-green-600" />
          <PlaceList title="Restaurants & food" items={restaurants || []} icon={<Utensils size={18} />} kind="food" color="bg-amber-100 text-amber-600" />
          <PlaceList title="Attractions & activities" items={attractions || []} icon={<Landmark size={18} />} kind="attraction" color="bg-purple-100 text-purple-600" />
        </section>

        <footer className="mt-12 px-6 py-6 border-t border-wander-border text-[11px] text-wander-muted text-center sm:text-left">
          AI Trip Planner &middot; Transport: Geoapify/OpenStreetMap &middot; Places: Geoapify &middot; Weather: Open-Meteo &middot;
          AI: Google Gemini &middot; Always verify fares, schedules, and availability before booking.
        </footer>
      </main>
    </div>
  );
}

function Stat({ label, value, icon }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-wander-bg border border-wander-border">
      {icon}
      <div>
        <div className="text-[11px] text-wander-muted uppercase tracking-wider font-semibold">{label}</div>
        <div className="text-sm font-semibold text-wander-ink">{value}</div>
      </div>
    </div>
  );
}

function PlaceList({ title, items, icon, kind, color, text }) {
  return (
    <section className="rounded-3xl bg-white border border-wander-border shadow-sm overflow-hidden flex flex-col animate-in fade-in duration-300">
      <div className={`px-6 py-4 border-b border-wander-border bg-wander-bg/50 flex items-center gap-3`}>
        <div className={`w-8 h-8 rounded-xl ${color} flex items-center justify-center`}>
          {icon}
        </div>
        <h3 className="font-bold text-wander-ink">{title}</h3>
        <span className="ml-auto text-[10px] font-bold bg-wander-border text-wander-muted px-2 py-0.5 rounded">{items.length}</span>
      </div>
      <div className="p-4 overflow-y-auto" style={{ maxHeight: 300 }}>
        {items.length ? (
          items.map((item, i) => (
            <div key={i} className="flex items-start gap-3 p-4 border-b border-wander-border/50 last:border-0 hover:bg-wander-bg transition-colors duration-200 cursor-pointer group">
              <div className={`trip-pin ${PIN_COLORS[kind]} shrink-0 mt-1`}>
                {kind === "hotel" ? "🏨" : kind === "food" ? "🍽️" : "★"}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-wander-ink text-sm group-hover:text-wander-primary transition-colors">{item.name || "Unnamed place"}</div>
                <div className="text-[11px] text-wander-muted truncate">{item.address || "Address not available"}</div>
                <div className="mt-2 flex items-center gap-2 text-[11px]">
                  {item.rating && <span className="text-amber-600">★ {item.rating}</span>}
                  <span className="text-wander-muted">&middot;</span>
                  <span className="text-[10px] font-bold text-wander-muted">Price unavailable &ndash; check with property</span>
                  <span className="text-wander-muted">&middot;</span>
                  <span className="text-[10px] font-bold text-wander-primary">API verified</span>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="p-6 text-center text-xs text-wander-muted">No {title.toLowerCase()} found.</div>
        )}
      </div>
    </section>
  );
}
