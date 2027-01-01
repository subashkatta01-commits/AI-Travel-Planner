import { GoogleGenerativeAI } from "@google/generative-ai";

let genAI = null;
let model = null;
let initializedKey = null;

function init() {
  const API_KEY = process.env.GEMINI_API_KEY;
  const MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash-latest";
  if (initializedKey === API_KEY) return;
  initializedKey = API_KEY;
  genAI = null;
  model = null;
  if (genAI) return;
  if (!API_KEY) {
    model = null;
    return;
  }
  genAI = new GoogleGenerativeAI(API_KEY);
  model = genAI.getGenerativeModel({ model: MODEL });
}

export function isAiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

/* Build the structured prompt given user inputs + verified API data. */
export function buildPlanningPrompt(inputs, apiData) {
  const { origin, destination, intermediateDestinations = [], departureDate, returnDate, days, travellers,
    adults, children, totalBudget, budgetPerPerson, accommodationBudget, foodBudget, transportationBudget,
    activitiesBudget, transportationPreference, preferences = [], accommodation, foodPreference } = inputs;

  const {
    originCoords,
    destinationCoords,
    routes,
    journeyGuide,
    transportHubs,
    hotels,
    restaurants,
    attractions,
    weather,
    transportComparison,
  } = apiData || {};

  const routeList = (routes || [])
    .map((r) => {
      const label = r.verified ? "VERIFIED (Geoapify)" : "ESTIMATED";
      return `- ${r.summary} | ${r.distance} | ${r.duration} | approx ₹${r.estimatedCost} for ${travellers} traveller(s) | ${label}`;
    })
    .join("\n") || "No route data available.";

  const hotelList = (hotels || [])
    .map((h) => {
      const price = h.priceVerified ? `₹${h.priceHint || "price available"}/night` : "Price unavailable – check with property";
      return `- ${h.name} | ${h.address || "location not specified"} | ${h.rating ? `★ ${h.rating}` : "rating not available"} | ${price} | ${h.source || "api"}`;
    })
    .join("\n") || "No hotel data available.";

  const restaurantList = (restaurants || [])
    .map((r) => {
      return `- ${r.name} | ${r.address || ""} | ${r.cuisine || "cuisine not specified"} | ${r.rating ? `★ ${r.rating}` : ""} | ${r.priceHint || "price not specified"}`;
    })
    .join("\n") || "No restaurant data available.";

  const attractionList = (attractions || [])
    .map((a) => `- ${a.name} | ${a.address || ""} | ${a.source || "api"}`)
    .join("\n") || "No attraction data available.";

  const transportHint = transportComparison
    ? `Cheapest practical option: ${transportComparison.bestMode} (~₹${transportComparison.bestCost}).\n` +
      `All options:\n${transportComparison.options.map((o) => `- ${o.mode}: approx ₹${o.estimatedCost} (${o.source})`).join("\n")}`
    : "Transport comparison unavailable.";

  const weatherSummary = (weather && weather.days && weather.days.length)
    ? weather.days.map((d) => `${d.date}: ${d.summary}${d.temp ? `, ${d.temp}` : ""}${d.rainChance != null ? `, rain ${d.rainChance}%` : ""}`).join("\n")
    : "Weather data unavailable.";

  return `You are an expert AI travel assistant planning a trip in India. All amounts are in Indian Rupees (₹).

USER TRIP REQUEST
- From: ${origin} ${originCoords ? `(${originCoords.label}, ${originCoords.lat.toFixed(4)}, ${originCoords.lng.toFixed(4)})` : "(location could not be resolved)"}
- To: ${destination} ${destinationCoords ? `(${destinationCoords.label}, ${destinationCoords.lat.toFixed(4)}, ${destinationCoords.lng.toFixed(4)})` : "(location could not be resolved)"}
${intermediateDestinations.length ? "- Intermediate stops: " + intermediateDestinations.join(", ") + "\n" : ""}
- Departure date: ${departureDate || "not specified"}
- Return date: ${returnDate || "not specified"}
- Duration: ${days} day(s)
- Travellers: ${travellers} total (Adults: ${adults}, Children: ${children})
- Total budget: ₹${totalBudget || "not specified"} | per person: ₹${budgetPerPerson || "not specified"}
- Budget breakdown: accommodation ₹${accommodationBudget || "n/a"}, food ₹${foodBudget || "n/a"}, transport ₹${transportationBudget || "n/a"}, activities ₹${activitiesBudget || "n/a"}
- Transport preference: ${transportationPreference || "flexible"}
- Personal preferences: ${preferences.length ? preferences.join(", ") : "none specified"}
- Accommodation type: ${accommodation || "not specified"}
- Food preference: ${foodPreference || "no preference"}

VERIFIED API DATA (source of truth for facts - do not contradict or invent)
Routes:
${routeList}

Hotels/accommodation near destination:
${hotelList}

Restaurants near destination:
${restaurantList}

Tourist attractions & activities near destination:
${attractionList}

Transport hubs (railway/bus/airport): ${JSON.stringify(transportHubs || {})}

Weather forecast:
${weatherSummary}

Transport comparison (cheapest practical):
${transportHint}

TASK
Generate a complete trip plan. You MUST clearly separate each section using these labels:

[VERIFIED API DATA] - only facts returned by the APIs above (routes, distances, durations, hotel names/addresses, restaurant names, attraction names, weather). Do not invent anything here.

[AI RECOMMENDATIONS] - your suggestions for transportation, route, hotels, restaurants, attractions, activities. Base these on the verified data above. Do not invent hotel names, restaurant names, train schedules, flight fares, ticket availability, or booking URLs. If the verified data does not cover something, say "not available from live data".

[DAY-BY-DAY ITINERARY] - for each day: Morning / Afternoon / Evening / Night. Each activity: place name, description, suggested duration, estimated expense (clearly marked ESTIMATED), location, travel distance from previous place, recommended transport, opening hours (only if known from verified data, else "not available").

[ESTIMATED EXPENSES] - a per-category breakdown (transport, stay, food, activities, local transport, total) in ₹. Every figure here is an ESTIMATE unless marked verified. Show whether total fits within the user's ₹${totalBudget || "unspecified"} budget.

[BUDGET OPTIMIZATION] - if the estimated total exceeds budget, suggest concrete ways to stay within budget (cheaper transport mode, budget accommodation, fewer paid activities). If within budget, confirm.

[AVAILABILITY & CAVEATS] - clearly state what information is unavailable (live train schedules, real-time flight fares, live hotel availability, real-time booking URLs) and that the user must verify before booking.

IMPORTANT RULES:
1. Never present an estimate as a verified price.
2. Never invent a hotel, restaurant, train time, flight number, fare, or booking URL.
3. If a price is not verified, write "Price unavailable – check with property" or mark it ESTIMATED.
4. Distinguish verified API data from AI-generated recommendations and estimated expenses in every section.
5. Keep tone helpful, practical, and budget-conscious.
6. Output in plain text with clear section headings.
`;
}

export async function generatePlan(inputs, apiData) {
  init();
  if (!model) {
    throw new Error("GEMINI_API_KEY is not configured. Set it in .env and restart the server.");
  }
  const prompt = buildPlanningPrompt(inputs, apiData);
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return { text, model: process.env.GEMINI_MODEL || "gemini-1.5-flash-latest", source: "gemini" };
}
