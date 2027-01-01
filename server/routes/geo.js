import express from "express";
import axios from "axios";
import {
  geocode,
  getDirections,
  searchPlaces,
  searchTransportHubs,
  hasGeoapifyKey,
} from "../services/geoapify.js";
import { getWeather } from "../services/weather.js";

const router = express.Router();

/* Geocode a place name to coordinates */
router.get("/geocode", async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ error: "q is required" });
    const result = await geocode(q);
    if (!result) return res.status(404).json({ error: "Location not found" });
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

/* Get road driving/cycling route between two points */
router.get("/route", async (req, res, next) => {
  try {
    const { olat, olng, dlat, dlng, mode = "drive" } = req.query;
    if (!olat || !olng || !dlat || !dlng) {
      return res.status(400).json({ error: "olat, olng, dlat, dlng are required" });
    }
    const origin = { lat: Number(olat), lng: Number(olng) };
    const destination = { lat: Number(dlat), lng: Number(dlng) };
    const result = await getDirections(origin, destination, mode);
    if (!result) return res.status(404).json({ error: "No route found" });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/* Search places (hotels/restaurants/attractions/hubs) near a location */
router.get("/places", async (req, res, next) => {
  try {
    const { lat, lng, kind = "lodging", radius = 15000, limit = 8 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: "lat and lng are required" });
    const location = { lat: Number(lat), lng: Number(lng) };
    const results = await searchPlaces(location, kind, Number(radius), Number(limit));
    res.json({ ok: true, kind, results, count: results.length });
  } catch (err) {
    next(err);
  }
});

/* Transport hubs near a location */
router.get("/hubs", async (req, res, next) => {
  try {
    const { lat, lng, kind = "railway_station", radius = 30000, limit = 5 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: "lat and lng are required" });
    const location = { lat: Number(lat), lng: Number(lng) };
    const results = await searchTransportHubs(location, kind, Number(radius), Number(limit));
    res.json({ ok: true, kind, results, count: results.length });
  } catch (err) {
    next(err);
  }
});

/* Weather forecast for a location */
router.get("/weather", async (req, res, next) => {
  try {
    const { lat, lng, days = 3 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: "lat and lng are required" });
    const result = await getWeather(Number(lat), Number(lng), Number(days));
    if (!result) return res.status(502).json({ error: "Weather data unavailable" });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/* Capabilities / health */
router.get("/capabilities", (_req, res) => {
  res.json({
    geoapify: hasGeoapifyKey(),
    services: ["geocoding", "routing", "places", "weather"],
    note: "Train, bus, and flight live data depend on provider coverage. Unavailable live data is reported as unavailable, never invented.",
  });
});

export default router;
