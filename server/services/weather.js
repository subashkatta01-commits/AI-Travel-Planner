import axios from "axios";

const CODES = {
  0: "Clear",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Snow",
  80: "Rain showers",
  95: "Thunderstorm",
};

export async function getWeather(lat, lng, days) {
  const forecastDays = Math.min(Math.max(Number(days || 3), 1), 16);
  const url = `https://api.open-meteo.com/v1/forecast`;
  try {
    const res = await axios.get(url, {
      params: {
        latitude: lat,
        longitude: lng,
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: forecastDays,
      },
      timeout: 15000,
    });
    const d = res.data.daily || {};
    const out = (d.time || []).map((date, i) => ({
      date,
      summary: CODES[d.weather_code?.[i]] || "Forecast available",
      temp:
        d.temperature_2m_min?.[i] != null && d.temperature_2m_max?.[i] != null
          ? `${Math.round(d.temperature_2m_min[i])}–${Math.round(d.temperature_2m_max[i])}°C`
          : undefined,
      rainChance: d.precipitation_probability_max?.[i] ?? undefined,
    }));
    return { days: out, source: "Open-Meteo" };
  } catch (err) {
    return null;
  }
}
