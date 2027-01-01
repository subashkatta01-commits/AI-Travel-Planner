import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapPin, Calendar, Users, Bus, Car, Train, Building, ShieldAlert, ArrowRight
} from "lucide-react";
import { planTrip } from "../api";

const TRANSPORT_OPTIONS = [
  { value: "flexible", label: "Flexible / cheapest option", icon: Bus },
  { value: "bike", label: "Bike", icon: null },
  { value: "car", label: "Car", icon: Car },
  { value: "train", label: "Train", icon: Train },
  { value: "bus", label: "Bus", icon: Bus },
  { value: "flight", label: "Flight", icon: null },
];

const PREFERENCES = [
  "Adventure", "Nature", "Historical places", "Beaches", "Mountains",
  "Shopping", "Religious tourism", "Food exploration", "Luxury",
  "Budget travel", "Family trip", "Solo travel", "Couple trip",
];

const ACCOMMODATION_OPTIONS = [
  "Hostel", "Budget hotel", "Standard hotel", "Premium hotel", "Homestay",
];

const FOOD_OPTIONS = [
  "Vegetarian", "Non-vegetarian", "Vegan", "Local cuisine", "No preference",
];

const STEPS = [
  { id: "location", label: "Trip details", icon: MapPin },
  { id: "travel", label: "Travel info", icon: Calendar },
  { id: "budget", label: "Budget", icon: null },
  { id: "prefs", label: "Transport & interests", icon: ShieldAlert },
  { id: "stayfood", label: "Stay & food", icon: Building },
  { id: "review", label: "Review & generate", icon: ArrowRight },
];

const emptyForm = {
  origin: "",
  destination: "",
  intermediateDestinations: "",
  departureDate: "",
  returnDate: "",
  days: 3,
  travellers: 2,
  adults: 2,
  children: 0,
  totalBudget: 25000,
  budgetPerPerson: "",
  accommodationBudget: "",
  foodBudget: "",
  transportationBudget: "",
  activitiesBudget: "",
  transportationPreference: "flexible",
  preferences: [],
  accommodation: "",
  foodPreference: "",
};

export default function TravelForm() {
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const currentStep = STEPS[stepIndex];

  const setField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const togglePreference = (value) =>
    setForm((prev) => ({
      ...prev,
      preferences: prev.preferences.includes(value)
        ? prev.preferences.filter((p) => p !== value)
        : [...prev.preferences, value],
    }));

  const goNext = () => {
    setError(null);
    if (stepIndex < STEPS.length - 1) setStepIndex((i) => i + 1);
  };

  const goPrev = () => {
    setError(null);
    if (stepIndex > 0) setStepIndex((i) => i - 1);
  };

  const required = {
    location: ["origin", "destination"],
    travel: ["departureDate", "days"],
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const validation = validateStep(stepIndex);
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        preferences: form.preferences,
        intermediateDestinations: form.intermediateDestinations
          ? form.intermediateDestinations.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
      };
      const res = await planTrip(payload);
      const data = res.data;
      navigate(data.tripId ? `/trip/${data.tripId}` : "/trip/unsaved", {
        state: { trip: { ...data, request: payload } },
      });
    } catch (err) {
      setError(err?.message || "Failed to generate trip. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const validateStep = (idx) => {
    const keys = required[STEPS[idx].id] || [];
    for (const k of keys) {
      if (form[k] === "" || form[k] == null) {
        return { ok: false, message: `Please fill in "${k.replace(/([A-Z])/g, " $1").trim()}" before continuing.` };
      }
    }
    if (Number(form.adults) + Number(form.children) > Number(form.travellers)) {
      return { ok: false, message: "Adults + children cannot exceed total travellers." };
    }
    return { ok: true };
  };

  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div className="min-h-screen bg-wander-bg text-wander-ink">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur border-b border-wander-border sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-wander-primary flex items-center justify-center text-white shadow-sm">
                <MapPin size={20} strokeWidth={2} />
              </div>
              <div>
                <span className="font-bold text-wander-ink tracking-tight text-lg">AI Trip Planner</span>
                <p className="text-[11px] text-wander-muted uppercase tracking-wider font-semibold">Plan your trip in 6 steps</p>
              </div>
            </div>
            <span className="hidden sm:inline text-wander-muted text-sm font-medium">Plan your trip in 6 steps</span>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Error banner */}
        {error && (
          <div className="mb-6 rounded-xl bg-wander-error/5 border border-wander-error/20 p-4 animate-in fade-in slide-in-from-top-4 duration-200">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-wander-error shrink-0 mt-0.5" />
              <p className="text-sm text-wander-error">{error}</p>
            </div>
          </div>
        )}

        {/* Stepper */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-wander-ink">Step {stepIndex + 1} of {STEPS.length}</span>
            <span className="text-xs font-medium text-wander-muted uppercase tracking-wider">
              {currentStep.label}
            </span>
          </div>
          <div className="relative flex items-center gap-1">
            {/* Connector line */}
            <div className="relative z-0 flex-1 h-px bg-wander-border" />
            {STEPS.map((step, i) => (
              <div
                key={step.id}
                className="relative z-10 flex flex-col items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setStepIndex(i)}
                  disabled={i > stepIndex}
                  className="p-0"
                >
                  <div className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                    i === stepIndex
                      ? "bg-wander-primary border-wander-primary text-white"
                      : i < stepIndex
                        ? "bg-wander-success border-wander-success text-wander-success"
                        : "bg-white border-wander-border text-wander-muted"
                  } ${
                    i === stepIndex ? "shadow-md ring-4 ring-wander-primary/20" : ""
                  }`}>
                    {i < stepIndex ? (
                      <span className="font-bold text-xs">✓</span>
                    ) : (
                      <>
                        {step.icon ? (
                          <StepIcon Cmp={step.icon} />
                        ) : (
                          <span className="text-xs font-bold">{i + 1}</span>
                        )}
                      </>
                    )}
                  </div>
                </button>
                <span className={`text-[11px] leading-tight text-center max-w-[72px] ${
                  i === stepIndex
                    ? "font-semibold text-wander-ink"
                    : i < stepIndex
                      ? "text-wander-success"
                      : "text-wander-muted"
                }`}>
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Form card */}
        <div className="rounded-3xl bg-white border border-wander-border shadow-sm p-8 sm:p-12 animate-in fade-in zoom-in duration-300">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-wander-ink tracking-tight">{currentStep.label}</h2>
            <p className="text-wander-muted text-sm mt-2">{stepSubtitle(currentStep.id)}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {stepIndex === 0 && (
              <>
                <div className="grid sm:grid-cols-2 gap-6">
                  <Field
                    label="Starting location *"
                    placeholder="e.g. Mumbai"
                    value={form.origin}
                    onChange={(e) => setField("origin", e.target.value)}
                    icon={<MapPin size={18} />}
                  />
                  <Field
                    label="Destination *"
                    placeholder="e.g. Goa"
                    value={form.destination}
                    onChange={(e) => setField("destination", e.target.value)}
                    icon={<MapPin size={18} fill="currentColor" className="text-wander-accent" />}
                  />
                </div>
                <Field
                  label="Intermediate destinations (optional)"
                  placeholder="e.g. Pune, Lonavala"
                  value={form.intermediateDestinations}
                  onChange={(e) => setField("intermediateDestinations", e.target.value)}
                  helpText="Comma-separated cities you want to pass through."
                />
              </>
            )}
            {stepIndex === 1 && (
              <>
                <div className="grid sm:grid-cols-2 gap-6">
                  <Field
                    label="Departure date *"
                    type="date"
                    value={form.departureDate}
                    onChange={(e) => setField("departureDate", e.target.value)}
                    icon={<Calendar size={18} />}
                  />
                  <Field
                    label="Return date (optional)"
                    type="date"
                    value={form.returnDate}
                    onChange={(e) => setField("returnDate", e.target.value)}
                    icon={<Calendar size={18} />}
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-6">
                  <Field
                    label="Number of days *"
                    type="number"
                    min="1"
                    max="30"
                    value={form.days}
                    onChange={(e) => setField("days", Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                    icon={<Calendar size={18} />}
                  />
                  <Field
                    label="Total travellers *"
                    type="number"
                    min="1"
                    max="30"
                    value={form.travellers}
                    onChange={(e) => setField("travellers", Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                    icon={<Users size={18} />}
                  />
                  <div className="flex flex-col">
                    <label className="text-sm font-semibold text-wander-ink mb-1">Adults</label>
                    <InputGroup>
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-wander-muted font-medium">₹</span>
                      <input
                        type="number"
                        min="0"
                        max={form.travellers}
                        value={form.adults}
                        onChange={(e) =>
                          setField("adults", Math.max(0, Math.min(Number(form.travellers), Number(e.target.value) || 0)))}
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-wander-border bg-white text-wander-ink focus:ring-2 focus:ring-wander-primary focus:border-wander-primary outline-none transition"
                      />
                    </InputGroup>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col">
                    <label className="text-sm font-semibold text-wander-ink mb-1">Children</label>
                    <InputGroup>
                      <input
                        type="number"
                        min="0"
                        max={form.travellers - form.adults}
                        value={form.children}
                        onChange={(e) =>
                          setField("children", Math.max(0, Math.min(Number(form.travellers) - Number(form.adults), Number(e.target.value) || 0)))}
                        className="w-full rounded-xl border border-wander-border bg-white text-wander-ink focus:ring-2 focus:ring-wander-primary focus:border-wander-primary outline-none transition"
                      />
                    </InputGroup>
                  </div>
                </div>
              </>
            )}
            {stepIndex === 2 && (
              <>
                <p className="text-wander-muted text-sm mb-6">All amounts in Indian Rupees (₹). Fill what applies; leave others blank.</p>
                <div className="grid sm:grid-cols-3 gap-6">
                  <BudgetField
                    label="Total budget *"
                    key="totalBudget"
                    placeholder="e.g. 25000"
                    form={form}
                    setField={setField}
                  />
                  <BudgetField
                    label="Budget per person"
                    key="budgetPerPerson"
                    placeholder="e.g. 12000"
                    form={form}
                    setField={setField}
                  />
                  <BudgetField
                    label="Accommodation budget"
                    key="accommodationBudget"
                    placeholder="e.g. 8000"
                    form={form}
                    setField={setField}
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-6 mt-6">
                  <BudgetField
                    label="Food budget"
                    key="foodBudget"
                    placeholder="e.g. 4000"
                    form={form}
                    setField={setField}
                  />
                  <BudgetField
                    label="Transportation budget"
                    key="transportationBudget"
                    placeholder="e.g. 6000"
                    form={form}
                    setField={setField}
                  />
                  <BudgetField
                    label="Activities budget"
                    key="activitiesBudget"
                    placeholder="e.g. 3000"
                    form={form}
                    setField={setField}
                  />
                </div>
              </>
            )}
            {stepIndex === 3 && (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
                  {TRANSPORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setField("transportationPreference", opt.value)}
                      className={`flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-sm font-medium transition-all duration-200 ${
                        form.transportationPreference === opt.value
                          ? "border-wander-primary bg-wander-primary/5 text-wander-primary shadow-sm"
                          : "border-wander-border bg-white text-wander-muted hover:border-wander-accent hover:bg-amber-50"
                      }`}
                    >
                      {opt.icon ? <opt.icon size={20} strokeWidth={2} /> : <Bus size={20} strokeWidth={2} className="opacity-50" />}
                      <span className={opt.label.length > 18 ? "text-xs leading-tight" : "text-sm"}>{opt.label}</span>
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-wander-ink mb-2">Personal preferences (select all that apply)</p>
                  <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {PREFERENCES.map((pref) => (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => togglePreference(pref)}
                        className={`rounded-2xl border px-4 py-3 text-sm font-medium capitalize transition-all duration-200 ${
                          form.preferences.includes(pref)
                            ? "border-wander-primary bg-wander-primary/5 text-wander-primary shadow-sm"
                            : "border-wander-border bg-white text-wander-muted hover:border-wander-accent hover:bg-amber-50"
                        }`}
                      >
                        {pref}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            {stepIndex === 4 && (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                  <p className="text-sm font-semibold text-wander-ink col-span-full">Accommodation type</p>
                  {ACCOMMODATION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setField("accommodation", opt)}
                      className={`rounded-2xl border px-4 py-3 text-sm font-medium capitalize transition-all duration-200 ${
                        form.accommodation === opt
                          ? "border-wander-primary bg-wander-primary/5 text-wander-primary shadow-sm"
                          : "border-wander-border bg-white text-wander-muted hover:border-wander-accent hover:bg-amber-50"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <p className="text-sm font-semibold text-wander-ink col-span-full">Food preference</p>
                  {FOOD_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setField("foodPreference", opt)}
                      className={`rounded-2xl border px-4 py-3 text-sm font-medium capitalize transition-all duration-200 ${
                        form.foodPreference === opt
                          ? "border-wander-primary bg-wander-primary/5 text-wander-primary shadow-sm"
                          : "border-wander-border bg-white text-wander-muted hover:border-wander-accent hover:bg-amber-50"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            )}
            {stepIndex === 5 && (
              <div className="rounded-2xl border border-wander-border bg-wander-bg/50 p-8">
                <h3 className="text-base font-semibold text-wander-ink mb-4">Review your trip</h3>
                <div className="space-y-4 text-sm text-wander-muted">
                  <ReviewRow label="From" value={form.origin} />
                  <ReviewRow label="To" value={form.destination} />
                  {form.intermediateDestinations && <ReviewRow label="Via" value={form.intermediateDestinations} />}
                  <ReviewRow label="Dates" value={`${form.departureDate} ${form.returnDate ? "→ " + form.returnDate : ""}`} />
                  <ReviewRow label="Duration" value={`${form.days} day(s)`} />
                  <ReviewRow label="Travellers" value={`${form.travellers} ({form.adults} adults, ${form.children} children)`} />
                  <ReviewRow label="Total budget" value={`₹${form.totalBudget.toLocaleString()}`} />
                  <ReviewRow label="Transport" value={form.transportationPreference.charAt(0).toUpperCase() + form.transportationPreference.slice(1)} />
                  {form.preferences.length && <ReviewRow label="Preferences" value={form.preferences.join(", ")} />}
                  <ReviewRow label="Stay type" value={form.accommodation || "not specified"} />
                  <ReviewRow label="Food" value={form.foodPreference || "no preference"} />
                </div>
                <p className="mt-6 text-xs text-wander-muted">
                  Prices shown in results are estimates unless verified by a live API. Always verify fares and availability before booking.
                </p>
              </div>
            )}

            <div className="mt-10 flex items-center justify-between gap-4">
              {!isLast && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    disabled={stepIndex === 0}
                    className="px-8 py-3.5 rounded-2xl border border-wander-border bg-white text-wander-ink font-medium hover:bg-wander-bg disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="px-10 py-3.5 rounded-2xl bg-wander-primary text-white font-medium hover:bg-wander-primary-hover shadow-lg hover:shadow-xl transition-all duration-200 active:scale-[0.98]"
                  >
                    Next <ArrowRight size={18} />
                  </button>
                </>
              )}
              {isLast && (
                <button
                  type="submit"
                  disabled={loading}
                  className="px-12 py-3.5 rounded-2xl bg-wander-success text-white font-bold text-lg hover:bg-wander-success-hover shadow-lg hover:shadow-xl transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? "Generating your trip…" : "Generate My Trip"}
                </button>
              )}
            </div>
          </form>
        </div>

        <p className="mt-10 text-xs text-wander-muted text-center">
          AI travel assistant · Transport routes via Geoapify/OpenStreetMap · Weather via Open-Meteo · Places via Geoapify
        </p>
      </div>
    </div>
  );
}

function InputGroup({ children }) {
  return <div className="relative">{children}</div>;
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-wander-muted">{label}</span>
      <span className="font-medium text-wander-ink">{value}</span>
    </div>
  );
}

function stepSubtitle(id) {
  const subs = {
    location: "Where are you travelling from and to?",
    travel: "When are you travelling and how many people?",
    budget: "Set your total and category-wise budget in ₹.",
    prefs: "Choose your transport mode and interests.",
    stayfood: "Preferred stay type and food preference.",
    review: "Confirm details before generating the plan.",
  };
  return subs[id] || "";
}

function Field({ label, placeholder, value, onChange, type = "text", icon, helpText, min, max }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-sm font-semibold text-wander-ink">
        {icon}
        {label}
      </label>
      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-wander-muted pointer-events-none">
            {icon}
          </div>
        )}
        <input
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          className="pl-9 pr-4 py-3 rounded-xl border border-wander-border bg-white text-wander-ink focus:ring-2 focus:ring-wander-primary focus:border-wander-primary outline-none transition-all duration-200"
        />
      </div>
      {helpText && <p className="text-xs text-wander-muted">{helpText}</p>}
    </div>
  );
}

function BudgetField({ label, key, placeholder, form, setField }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-wander-ink">{label}</label>
      <div className="relative group">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-wander-muted font-medium">₹</span>
        <input
          type="number"
          min="0"
          placeholder={placeholder}
          value={form[key] ?? ""}
          onChange={(e) => setField(key, e.target.value)}
          className="pl-7 pr-4 py-3 rounded-xl border border-wander-border bg-white text-wander-ink focus:ring-2 focus:ring-wander-primary focus:border-wander-primary outline-none transition-all duration-200"
        />
      </div>
    </div>
  );
}

function StepIcon({ Cmp }) {
  return <Cmp size={16} strokeWidth={2.5} />;
}
