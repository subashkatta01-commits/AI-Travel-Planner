# AI Trip Planner (MVP)

A complete, responsive, AI-powered travel planner built per the master development prompt.  
It helps users plan a full trip: origin/destination, dates, travellers, budget, transport, stay, food, preferences → generates transport options, an interactive map, hotel/restaurant/attraction recommendations, a day-by-day itinerary, and estimated expenses.

## Tech stack (MVP)

**Frontend** — Vite + React 18 + Tailwind CSS + React Router + Axios + React Leaflet + Lucide React + Recharts  
**Backend** — Node.js + Express + Axios + dotenv + MongoDB/Mongoose (persistence, optional)  
**AI** — Google Gemini API (primary; rule-based fallback if key not set)  
**Maps/location** — OpenStreetMap tiles, Leaflet, Geoapify (Geocoding, Routing, Places)  
**Weather** — Open-Meteo (no key required)  
**Transport cost** — configurable assumptions, clearly labelled as estimates

## Project layout

```
AI-trip-Planner-main/
├── server/                 # Node.js + Express backend
│   ├── index.js            # app entry, CORS, routes, DB connect
│   ├── config/db.js        # MongoDB/Mongoose connection
│   ├── models/Trip.js      # Mongoose trip schema
│   ├── routes/trips.js     # POST /api/trips/plan, GET /api/trips[:id]
│   ├── routes/geo.js       # /api/geo/geocode, /route, /places, /hubs, /weather
│   ├── services/geoapify.js# Geoapify geocoding/routing/places + OSRM/Nominatim fallbacks
│   ├── services/weather.js # Open-Meteo forecast
│   ├── services/transport.js# transport cost estimates + cheapest-mode comparison
│   ├── services/ai.js      # Gemini planning prompt + generation
│   ├── utils/haversine.js  # great-circle distance
│   ├── .env / .env.example
│   └── package.json
├── frontend/               # Vite + React frontend
│   ├── src/
│   │   ├── App.jsx             # React Router (TravelForm / TripResults)
│   │   ├── api.js              # Axios client
│   │   ├── index.css           # Tailwind + Leaflet + custom styles
│   │   ├── main.jsx
│   │   ├── pages/TravelForm.jsx# 6-step validated trip form
│   │   └── pages/TripResults.jsx# Map, itinerary, expenses, place lists
│   ├── .env / vite.config.js
│   └── package.json
├── .env.example            # root Geoapify key example
├── README.md               # this file
```

> Legacy folders (`backend/` Python FastAPI, root `app/` Next.js) are kept as-is and are **not** part of this MVP build.

## Prerequisites

- Node.js v18+ and npm
- A Geoapify API key (free tier) with Geocoding, Routing, and Places enabled — already present in `server/.env`
- (Optional) MongoDB Atlas URI for trip persistence — the app plans without it
- (Optional) Gemini API key for AI-generated itinerary text — rule-based fallback used otherwise

## Run the app

### 1. Backend
```bash
cd server
npm install
cp .env.example .env   # edit keys if you have them
npm run dev            # http://localhost:4000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:4000`, so no CORS config is needed in development.

### 3. Use
1. Open `http://localhost:5173`
2. Fill the 6-step form (location, dates/travellers, budget, transport & preferences, stay & food, review)
3. Click **Generate My Trip**
4. View: transport options (verified road routes), interactive map with markers, day-by-day itinerary, estimated expenses pie chart, budget check, and hotel/restaurant/attraction lists

## Key design decisions

- **Verified vs estimated**: Routes, distances, durations, place names/addresses come from Geoapify/OpenStreetMap (verified). Hotel nightly prices, food, activity and local-transport costs, and AI itinerary text are clearly marked as estimates. Nothing is invented (no fake train schedules, flight fares, or booking URLs).
- **Unavailable data is reported as unavailable**, never fabricated (per the prompt's critical rule).
- **Flexible mode** compares car/bike/bus/train/flight and picks the cheapest practical alternative.
- **Budget filtering** and "Price unavailable – check with property" for hotels when price isn't verified.
- **Resilient**: runs without MongoDB and without a Gemini key (rule-based fallback).

## Scripts

Backend: `npm run dev` / `npm start`  
Frontend: `npm run dev` / `npm run build` / `npm run preview`
