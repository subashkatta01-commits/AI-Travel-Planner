import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "",
  timeout: 180000, // trip planning can take a while (external APIs + AI)
  headers: { "Content-Type": "application/json" },
});

export const planTrip = (body) => API.post("/api/trips/plan", body);

export const listTrips = (userId = "anonymous") =>
  API.get("/api/trips", { params: { userId } });

export const getTrip = (id) => API.get(`/api/trips/${id}`);

export const geocodePlace = (q) => API.get("/api/geo/geocode", { params: { q } });

export const getRoute = (params) => API.get("/api/geo/route", { params });

export const getPlaces = (params) => API.get("/api/geo/places", { params });

export const getWeather = (params) => API.get("/api/geo/weather", { params });

export default API;
