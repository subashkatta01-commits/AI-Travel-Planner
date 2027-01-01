import axios from "axios";

const GEOCODE_URL = "https://api.geoapify.com/v1/geocode/search";
const ROUTING_URL = "https://api.geoapify.com/v1/routing";
const PLACES_URL = "https://api.geoapify.com/v2/places";

// Read the key at call time so dotenv (loaded in index.js body, after ESM hoisted
// imports run) has a chance to populate process.env first.
const getGeoapifyKey = () => process.env.GEOAPIFY_API_KEY;

// Free no-key fallbacks (OpenStreetMap)
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";

export const hasGeoapifyKey = () => Boolean(getGeoapifyKey());

const timeoutMs = 15000;

async function get(url, params = {}) {
  const res = await axios.get(url, {
    params,
    timeout: timeoutMs,
    headers: {
      "Accept-Language": "en",
      "User-Agent": "AI-Trip-Planner/1.0",
    },
  });
  return res.data;
}

/* ------------------------------------------------------------------ */
/* Geocoding                                                          */
/* ------------------------------------------------------------------ */

export async function geocode(place) {
  if (!place || !place.trim()) return null;
  if (getGeoapifyKey()) {
    try {
      const data = await get(GEOCODE_URL, {
        text: place.trim(),
        format: "json",
        limit: 1,
        apiKey: getGeoapifyKey(),
      });
      const r = (data.results || [])[0];
      if (r && typeof r.lat === "number" && typeof r.lon === "number") {
        return {
          lat: r.lat,
          lng: r.lon,
          label: r.formatted || [r.address_line1, r.address_line2].filter(Boolean).join(", ") || place.trim(),
          source: "geoapify",
        };
      }
    } catch (err) {
      // fall through to fallback
    }
  }
  // Free fallback: Nominatim
  try {
    const data = await get(NOMINATIM_URL, {
      q: place.trim(),
      format: "json",
      limit: 1,
    });
    if (Array.isArray(data) && data.length) {
      const r = data[0];
      const lat = Number(r.lat);
      const lon = Number(r.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return { lat, lng: lon, label: r.display_name || place.trim(), source: "nominatim" };
      }
    }
  } catch (err) {
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Routing (road / driving)                                           */
/* ------------------------------------------------------------------ */

export async function getDirections(origin, destination, mode = "drive") {
  if (!origin || !destination) return null;

  const waypoints = `${origin.lat},${origin.lng}|${destination.lat},${destination.lng}`;

  if (getGeoapifyKey()) {
    try {
      const data = await get(ROUTING_URL, {
        waypoints,
        mode: mode === "bicycle" ? "bicycle" : "drive",
        format: "json",
        details: "instruction_details",
        apiKey: getGeoapifyKey(),
      });
      const route = (data.results || [])[0];
      if (route && typeof route.distance === "number" && typeof route.time === "number") {
        const steps = ((route.legs || [])[0]?.steps || [])
          .map((s) => {
            const base = typeof s.instruction === "string" ? s.instruction : s.instruction?.text || "";
            const dep = s.departure?.stop?.name || s.departure?.name || s.from?.name || "";
            const arr = s.arrival?.stop?.name || s.arrival?.name || s.to?.name || "";
            const line = s.line?.short_name || s.line?.name || s.transit?.line?.short_name || s.transit?.line?.name || "";
            const vehicle = s.transit?.line?.vehicle?.name || s.line?.vehicle || s.line?.type || s.travel_mode || s.mode || "";
            const parts = [];
            if (vehicle || line) parts.push([vehicle, line].filter(Boolean).join(" "));
            if (dep || arr) parts.push([dep, arr].filter(Boolean).join(" → "));
            const extra = parts.filter(Boolean).join(": ");
            if (base && extra && !base.toLowerCase().includes((dep || "").toLowerCase())) return `${base} (${extra})`;
            return base || extra || s.name || "";
          })
          .filter((i) => Boolean(i && i.trim()))
          .slice(0, 12);

        const distanceKm = route.distance / 1000;
        const durationMin = Math.round(route.time / 60);

        return {
          ok: true,
          mode: mode === "bicycle" ? "bicycling" : "driving",
          summary: `${mode === "bicycle" ? "Cycling" : "Driving"} route`,
          distance: `${distanceKm.toFixed(1)} km`,
          distanceValue: route.distance,
          duration: durationMin >= 60 ? `${Math.floor(durationMin / 60)} hr ${durationMin % 60} min` : `${durationMin} min`,
          durationValue: route.time,
          steps,
          source: "geoapify",
          verified: true,
        };
      }
    } catch (err) {
      // fall through to fallback
    }
  }

  // Free fallback: OSRM (driving only)
  if (mode === "drive") {
    try {
      const url = `${OSRM_URL}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
      const res = await axios.get(url, { timeout: timeoutMs });
      const data = res.data;
      const route = (data.routes || [])[0];
      if (route && typeof route.distance === "number" && typeof route.duration === "number") {
        const steps = ((route.legs || [])[0]?.steps || [])
          .map((s) => (s.instruction || s.name || "").trim())
          .filter(Boolean)
          .slice(0, 12);
        const distanceKm = route.distance / 1000;
        const durationMin = Math.round(route.duration / 60);
        return {
          ok: true,
          mode: "driving",
          summary: "Driving route (estimated via OpenStreetMap)",
          distance: `${distanceKm.toFixed(1)} km`,
          distanceValue: route.distance,
          duration: durationMin >= 60 ? `${Math.floor(durationMin / 60)} hr ${durationMin % 60} min` : `${durationMin} min`,
          durationValue: route.duration,
          steps,
          source: "osrm",
          estimated: true,
          verified: false,
        };
      }
    } catch (err) {
      return { ok: false, mode: "driving", error: "Routing unavailable", source: "none", verified: false };
    }
  }

  return { ok: false, mode, error: "Routing unavailable for this mode", source: "none", verified: false };
}

/* ------------------------------------------------------------------ */
/* Places (hotels / restaurants / attractions / hubs)                 */
/* ------------------------------------------------------------------ */

const CATEGORY_MAP = {
  lodging: "accommodation",
  restaurant: "catering.restaurant",
  tourist_attraction: "tourism.attraction",
  railway_station: "public_transport.train",
  bus_station: "public_transport.bus",
  airport: "airport",
};

export async function searchPlaces(location, kind, radiusMeters = 15000, limit = 8) {
  if (!location || !getGeoapifyKey()) return [];
  try {
    const data = await get(PLACES_URL, {
      categories: CATEGORY_MAP[kind] || kind,
      filter: `circle:${location.lng},${location.lat},${radiusMeters}`,
      limit: String(limit),
      apiKey: getGeoapifyKey(),
    });
    return ((data.features || []).map((f) => {
      const p = f.properties || {};
      if (!p) return null;
      const lat = Number(p.lat);
      const lon = Number(p.lon);
      return {
        name: p.name || p.address_line1 || "Unnamed place",
        address: p.formatted || [p.address_line1, p.address_line2].filter(Boolean).join(", ") || "",
        location: Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lng: lon } : undefined,
        placeId: p.place_id,
        types: p.categories || [],
        rating: p.rating,
        priceLevel: p.price_level,
        source: "geoapify",
        verified: true,
      };
    })).filter(Boolean);
  } catch (err) {
    return [];
  }
}

/* Transport hubs near a location */
export async function searchTransportHubs(location, kind, radiusMeters = 30000, limit = 5) {
  return searchPlaces(location, kind, radiusMeters, limit);
}
