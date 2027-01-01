import express from "express";
import mongoose from "mongoose";
import { Trip } from "../models/Trip.js";
import {
  geocode,
  getDirections,
  searchPlaces,
  searchTransportHubs,
} from "../services/geoapify.js";
import { getWeather } from "../services/weather.js";
import { compareModes, roadEstimate, busEstimate, trainEstimate, flightEstimate } from "../services/transport.js";
import { generatePlan, isAiConfigured } from "../services/ai.js";
import { haversineKm } from "../utils/haversine.js";

const router = express.Router();

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const toKm = (meters) => Math.max(0, Number(meters) || 0) / 1000;

/* POST /api/trips/plan - generate and save a trip plan */
router.post("/plan", async (req, res, next) => {
  try {
    const {
      origin,
      destination,
      intermediateDestinations = [],
      departureDate,
      returnDate,
      days = 3,
      travellers = 1,
      adults = 1,
      children = 0,
      totalBudget,
      budgetPerPerson,
      accommodationBudget,
      foodBudget,
      transportationBudget,
      activitiesBudget,
      transportationPreference = "flexible",
      preferences = [],
      accommodation,
      foodPreference,
    } = req.body;

    const userId = req.body.userId || "anonymous";

    if (!origin || !destination) {
      return res.status(400).json({ error: "origin and destination are required" });
    }
    const d = clamp(Number(days) || 3, 1, 14);
    const t = clamp(Number(travellers) || 1, 1, 30);
    const a = clamp(Number(adults) || 1, 1, t);
    const c = clamp(Number(children) || 0, 0, t - a);

    const warnings = [];

    /* --- 1. Geocode origin & destination --- */
    let originLoc = null;
    let destLoc = null;
    try {
      [originLoc, destLoc] = await Promise.all([geocode(origin), geocode(destination)]);
    } catch (err) {
      warnings.push(`Geocoding partially failed: ${err.message}`);
    }
    if (!originLoc) warnings.push(`Could not resolve origin: "${origin}"`);
    if (!destLoc) warnings.push(`Could not resolve destination: "${destination}"`);

    /* --- 2. Routes (road driving + cycling) --- */
    const routes = [];
    let driving = null;
    let cycling = null;
    if (originLoc && destLoc) {
      [driving, cycling] = await Promise.all([
        getDirections(originLoc, destLoc, "drive").catch(() => null),
        getDirections(originLoc, destLoc, "bicycle").catch(() => null),
      ]);
      if (driving) routes.push({ ...driving, mode: "car", verified: true });
      if (cycling) routes.push({ ...cycling, mode: "bike", verified: true });
      if (!driving) warnings.push("Road driving route unavailable (Geoapify/OSRM).");
    }

    const distanceKm = driving ? toKm(driving.distanceValue) : (originLoc && destLoc ? haversineKm(originLoc, destLoc) : 0);

    /* --- 3. Transport comparison (cheapest practical) --- */
    const transportOptions = [];
    if (distanceKm > 0) {
      transportOptions.push({ mode: "car", distanceKm, travellers: t, verifiedCost: driving ? driving.estimatedCost : null });
      transportOptions.push({ mode: "bike", distanceKm, travellers: t, verifiedCost: cycling ? cycling.estimatedCost : null });
      transportOptions.push({ mode: "bus", distanceKm, travellers: t, verifiedCost: null });
      transportOptions.push({ mode: "train", distanceKm, travellers: t, verifiedCost: null });
      transportOptions.push({ mode: "flight", distanceKm, travellers: t, verifiedCost: null });
    }
    const comparison = compareModes(transportOptions);
    const best = comparison[0] || null;

    /* --- 4. Places near destination (hotels, restaurants, attractions) + hubs --- */
    const [hotels, restaurants, attractions, originHubs, destHubs, weather] = await Promise.all([
      destLoc ? searchPlaces(destLoc, "lodging", 15000, 8).catch(() => []) : [],
      destLoc ? searchPlaces(destLoc, "restaurant", 15000, 10).catch(() => []) : [],
      destLoc ? searchPlaces(destLoc, "tourist_attraction", 15000, 12).catch(() => []) : [],
      originLoc ? searchTransportHubs(originLoc, "railway_station", 30000, 4).catch(() => []) : [],
      destLoc ? searchTransportHubs(destLoc, "railway_station", 30000, 4).catch(() => []) : [],
      destLoc ? getWeather(destLoc.lat, destLoc.lng, d).catch(() => null) : null,
    ]);

    /* Mark hotel price verification - Geoapify doesn't give reliable nightly price, so mark unverified */
    hotels.forEach((h) => { h.priceVerified = false; });

    /* --- 5. Journey guide (text) --- */
    const modeLabel = transportationPreference === "flight" ? "air" : transportationPreference === "train" ? "train" : "road";
    const journeyGuide = {
      mode: transportationPreference,
      outbound: [
        `Start from ${originLoc ? originLoc.label : origin}.`,
        driving ? `Road route: ${driving.summary} — ${driving.distance}, ${driving.duration}.` : "Road route not available.",
        destHubs.length ? `Nearest destination railway station: ${destHubs[0].name}` : "Destination station info unavailable.",
      ],
      local: [
        "Use local bus/taxi to reach hotels, restaurants, and attractions.",
        "Confirm local schedules and last-mile transport in advance.",
      ],
      return: [
        `Begin return journey from ${destLoc ? destLoc.label : destination} toward ${originLoc ? originLoc.label : origin}.`,
        "Keep buffer time for traffic and transfers.",
      ],
    };

    /* --- 6. AI plan (Gemini) --- */
    let aiText = null;
    let aiUsed = false;
    let aiModel = null;
    if (isAiConfigured()) {
      try {
        const aiResult = await generatePlan(
          {
            origin, destination, intermediateDestinations, departureDate, returnDate, days: d,
            travellers: t, adults: a, children: c, totalBudget, budgetPerPerson,
            accommodationBudget, foodBudget, transportationBudget, activitiesBudget,
            transportationPreference, preferences, accommodation, foodPreference,
          },
          {
            originCoords: originLoc ? { lat: originLoc.lat, lng: originLoc.lng, label: originLoc.label } : null,
            destinationCoords: destLoc ? { lat: destLoc.lat, lng: destLoc.lng, label: destLoc.label } : null,
            routes,
            journeyGuide,
            transportHubs: { origin: originHubs, destination: destHubs },
            hotels, restaurants, attractions,
            weather,
            transportComparison: comparison.length ? { bestMode: best.mode, bestCost: best.estimatedCost, options: comparison } : null,
          }
        );
        aiText = aiResult.text;
        aiUsed = true;
        aiModel = aiResult.model;
      } catch (err) {
        warnings.push(`AI planning skipped: ${err.message}`);
      }
    } else {
      warnings.push("GEMINI_API_KEY not configured. AI itinerary text unavailable; using rule-based plan below.");
    }

    /* --- 7. Rule-based fallback itinerary & estimate (always available) --- */
    const stayPerNight = 2500;
    const stayCost = stayPerNight * Math.max(d - 1, 1);
    const foodCost = 700 * t * d;
    const localCost = 500 * t * d;
    const activitiesCost = 300 * t * d;
    const travelCost = best ? best.estimatedCost : 0;
    const totalEstimate = travelCost + stayCost + foodCost + activitiesCost + localCost;

    const estimate = {
      travel: travelCost,
      stay: stayCost,
      food: foodCost,
      activities: activitiesCost,
      local: localCost,
      total: totalEstimate,
      currency: "INR",
      notes: "All figures are ESTIMATES unless a route cost came from a verified API. Hotel prices are not verified by Geoapify — check with the property.",
    };

    if (totalBudget && totalEstimate > totalBudget) {
      warnings.push(`Estimated total (₹${totalEstimate}) exceeds your budget (₹${totalBudget}). Consider ${best ? best.mode : "cheaper"} transport and budget accommodation.`);
    }

    const ruleBasedItinerary = Array.from({ length: d }, (_, i) => {
      const dayNum = i + 1;
      const acts = [];
      if (dayNum === 1) {
        acts.push(`Travel from ${origin} to ${destination} (${modeLabel}).`);
        acts.push(`Check into accommodation near ${destination}${hotels[0] ? ` — suggested: ${hotels[0].name}` : ""}.`);
        if (attractions[0]) acts.push(`Evening: visit ${attractions[0].name}.`);
        acts.push(`Dinner: ${restaurants[0] ? restaurants[0].name : "a local restaurant"}.`);
      } else if (dayNum === d) {
        acts.push("Morning: check-out and pack.");
        acts.push(`Begin return journey to ${origin} by ${modeLabel}.`);
      } else {
        const a = attractions[i % attractions.length] || { name: "a local attraction" };
        const r = restaurants[i % restaurants.length] || { name: "a local restaurant" };
        acts.push(`Morning: visit ${a.name}.`);
        acts.push(`Lunch: ${r.name}.`);
        acts.push(`Afternoon: explore nearby attractions or local markets.`);
        acts.push(`Evening: dinner at ${restaurants[(i + 1) % restaurants.length]?.name || "a local restaurant"}.`);
      }
      return { day: dayNum, title: dayNum === 1 ? "Arrival & settling in" : dayNum === d ? "Wrap-up & return" : "Sightseeing & experiences", activities: acts, estimatedCost: Math.round((foodCost + localCost) / d) };
    });

    /* --- 8. Save to MongoDB (non-fatal if DB unavailable) --- */
    let saved = null;
    try {
      saved = await Trip.create({
        userId,
        request: {
          origin, destination, intermediateDestinations,
          departureDate: departureDate ? new Date(departureDate) : null,
          returnDate: returnDate ? new Date(returnDate) : null,
          days: d, travellers: t, adults: a, children: c,
          totalBudget, budgetPerPerson, accommodationBudget, foodBudget, transportationBudget, activitiesBudget,
          transportationPreference, preferences, accommodation, foodPreference,
        },
        originCoords: originLoc ? { lat: originLoc.lat, lng: originLoc.lng, label: originLoc.label } : null,
        destinationCoords: destLoc ? { lat: destLoc.lat, lng: destLoc.lng, label: destLoc.label } : null,
        summary: `Planned a ${d}-day trip for ${t} traveller(s) from ${origin} to ${destination} by ${transportationPreference}.`,
        routes,
        journeyGuide,
        transportHubs: { origin: originHubs, destination: destHubs },
        hotels: hotels.map((h) => ({ ...h, source: "api" })),
        restaurants: restaurants.map((r) => ({ ...r, source: "api" })),
        attractions: attractions.map((a) => ({ ...a, source: "api" })),
        itinerary: ruleBasedItinerary,
        estimate,
        weather,
        warnings,
        aiUsed,
        aiModel,
      });
    } catch (err) {
      warnings.push(`Trip not saved to database: ${err.message}`);
    }

    return res.status(200).json({
      ok: true,
      tripId: saved ? saved._id : null,
      aiUsed,
      aiModel,
      aiText,
      summary: `Planned a ${d}-day trip for ${t} traveller(s) from ${origin} to ${destination} by ${transportationPreference}.`,
      origin: originLoc ? { lat: originLoc.lat, lng: originLoc.lng, label: originLoc.label } : null,
      destination: destLoc ? { lat: destLoc.lat, lng: destLoc.lng, label: destLoc.label } : null,
      routes,
      journeyGuide,
      transportHubs: { origin: originHubs, destination: destHubs },
      hotels,
      restaurants,
      attractions,
      itinerary: ruleBasedItinerary,
      estimate,
      weather,
      warnings,
      transportComparison: comparison,
      bestTransport: best,
      sourceOfTruth: {
        verified: "Routes, distances, durations, place names/addresses from Geoapify/OpenStreetMap; weather from Open-Meteo.",
        estimated: "Hotel nightly prices, food, activity, local transport costs, and the AI-generated itinerary text are estimates unless verified by an API.",
      },
    });
  } catch (err) {
    next(err);
  }
});

/* GET /api/trips - list saved trips */
router.get("/", async (_req, res) => {
  try {
    const trips = await Trip.find({ userId: "anonymous" }).sort({ updatedAt: -1 }).limit(50).select("-request -itinerary -routes -hotels -restaurants -attractions -weather");
    res.json({ ok: true, trips, count: trips.length });
  } catch (err) {
    res.json({ ok: true, trips: [], count: 0, note: "Database unavailable" });
  }
});

/* GET /api/trips/:id - get a saved trip by id */
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: "Invalid trip id" });
  }
  try {
    const trip = await Trip.findById(id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    res.json({ ok: true, trip });
  } catch (err) {
    res.status(503).json({ error: "Database unavailable" });
  }
});

export default router;
