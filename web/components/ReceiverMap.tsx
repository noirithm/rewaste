"use client";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import type { Receiver } from "@/lib/match";

export default function ReceiverMap({
  receivers,
  center,
}: {
  receivers: Receiver[];
  center: [number, number];
}) {
  return (
    <MapContainer center={center} zoom={12} style={{ height: "70vh", width: "100%" }}>
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={center} radius={8} pathOptions={{ color: "#dc2626" }}>
        <Popup>Demo location</Popup>
      </CircleMarker>
      {receivers.map((r) => (
        <CircleMarker
          key={r.id}
          center={[r.lat, r.lng]}
          radius={9}
          pathOptions={{ color: r.source === "osm" ? "#2563eb" : "#16a34a", fillOpacity: 0.7 }}
        >
          <Popup>
            <b>{r.name}</b>
            <br />
            {r.type}
            <br />
            Accepts: {r.accepts.join(", ")}
            <br />
            {r.source === "demo" ? "demo data" : "OpenStreetMap"}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
