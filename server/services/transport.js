/* Transportation cost & mode estimation.

All figures are assumptions used ONLY when a live verified fare is not
available from an API. They are clearly labelled as estimates and must never
be presented as actual ticket prices.
*/

// Configurable assumptions (INR, km/litre, ₹/litre)
export const ASSUMPTIONS = {
  fuelPricePerLitre: 105,        // petrol, approximate India average
  carMileageKmPl: 14,            // km per litre
  bikeMileageKmPl: 35,           // km per litre
  perKmRoadEstimate: 12,         // ₹/km fallback for car/taxi
  perKmBusEstimate: 2.5,         // ₹/km per person
  perKmTrainEstimate: 2.5,       // ₹/km per person
  flightBaseFare: 2500,          // ₹ minimum flight estimate
  flightPerKm: 5.5,              // ₹/km estimate
  tollPer100Km: 150,             // approximate toll only when distance known
  stayBudgetPerNight: 2500,      // ₹ per night fallback
  foodPerPersonPerDay: 700,      // ₹ per person per day
  localTransportPerPersonPerDay: 500, // ₹ local per person per day
};

export function fuelCostKm(distanceKm, mode) {
  const km = Math.max(0, Number(distanceKm) || 0);
  if (mode === "bike") {
    const litres = km / ASSUMPTIONS.bikeMileageKmPl;
    return Math.round(litres * ASSUMPTIONS.fuelPricePerLitre);
  }
  // car (default road)
  const litres = km / ASSUMPTIONS.carMileageKmPl;
  return Math.round(litres * ASSUMPTIONS.fuelPricePerLitre);
}

export function roadEstimate(distanceKm, mode = "car") {
  const km = Math.max(0, Number(distanceKm) || 0);
  if (mode === "bike") return fuelCostKm(km, "bike");
  return Math.round(Math.max(200, km * ASSUMPTIONS.perKmRoadEstimate));
}

export function busEstimate(distanceKm, travellers = 1) {
  const km = Math.max(0, Number(distanceKm) || 0);
  return Math.round(Math.max(100, km * ASSUMPTIONS.perKmBusEstimate) * travellers);
}

export function trainEstimate(distanceKm, travellers = 1) {
  const km = Math.max(0, Number(distanceKm) || 0);
  return Math.round(Math.max(100, km * ASSUMPTIONS.perKmTrainEstimate) * travellers);
}

export function flightEstimate(distanceKm, travellers = 1) {
  const km = Math.max(0, Number(distanceKm) || 0);
  return Math.round(Math.max(ASSUMPTIONS.flightBaseFare, km * ASSUMPTIONS.flightPerKm) * travellers);
}

export function estimateToll(distanceKm) {
  const km = Math.max(0, Number(distanceKm) || 0);
  if (km < 50) return 0;
  return Math.round((km / 100) * ASSUMPTIONS.tollPer100Km);
}

/* Compare transport modes and pick the cheapest practical alternative */
export function compareModes(options) {
  // options: array of { mode, distanceKm, travellers, verifiedCost, source }
  const scored = options.map((o) => {
    const cost = o.verifiedCost != null ? o.verifiedCost : estimateByMode(o.mode, o.distanceKm, o.travellers);
    return { ...o, estimatedCost: cost, source: o.verifiedCost != null ? "api" : "estimate" };
  });
  scored.sort((a, b) => a.estimatedCost - b.estimatedCost);
  return scored;
}

function estimateByMode(mode, distanceKm, travellers = 1) {
  switch (mode) {
    case "bike": return fuelCostKm(distanceKm, "bike");
    case "car": return roadEstimate(distanceKm, "car");
    case "bus": return busEstimate(distanceKm, travellers);
    case "train": return trainEstimate(distanceKm, travellers);
    case "flight": return flightEstimate(distanceKm, travellers);
    default: return roadEstimate(distanceKm, "car");
  }
}
