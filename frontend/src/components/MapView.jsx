import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const KIND_COLOR = { attraction: "#2563eb", restaurant: "#ea580c", hotel: "#7c3aed" };

function pin(label, kind) {
  return L.divIcon({
    className: "",
    html: `<div class="trip-pin" style="background:${KIND_COLOR[kind] ?? "#475569"}">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function addMarker(layer, stop, label) {
  // Build the popup as a DOM node (textContent) so place names can never inject HTML.
  const popup = document.createElement("div");
  popup.textContent = stop.name;
  L.marker([stop.lat, stop.lng], { icon: pin(label, stop.kind) }).bindPopup(popup).addTo(layer);
}

export default function MapView({ days, hotel, activeDay }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  // Create the map once.
  useEffect(() => {
    const map = L.map(containerRef.current).setView([20.59, 78.96], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Redraw pins and routes whenever the plan or selected day changes.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const points = [];

    days
      .filter((d) => activeDay == null || d.day === activeDay)
      .forEach((d) => {
        const path = d.stops.map((s) => [s.lat, s.lng]);
        if (path.length > 1) {
          L.polyline(path, { color: "#64748b", weight: 3, dashArray: "6 6" }).addTo(layer);
        }
        d.stops.forEach((stop, i) => {
          addMarker(layer, stop, i + 1);
          points.push([stop.lat, stop.lng]);
        });
      });

    if (hotel) {
      addMarker(layer, hotel, "H");
      points.push([hotel.lat, hotel.lng]);
    }

    if (points.length) map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
  }, [days, hotel, activeDay]);

  return <div ref={containerRef} className="h-96 w-full rounded-xl border" />;
}
