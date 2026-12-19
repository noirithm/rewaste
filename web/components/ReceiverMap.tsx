"use client";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import type { Receiver } from "@/lib/match";
import { niceLabel } from "@/lib/ui";

export default function ReceiverMap({
  receivers,
  center,
}: {
  receivers: Receiver[];
  center: [number, number];
}) {
  return (
    <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={center} radius={8} pathOptions={{ color: "#c8372d", fillOpacity: 0.8 }}>
        <Popup>Demo location</Popup>
      </CircleMarker>
      {receivers.map((r) => (
        <CircleMarker
          key={r.id}
          center={[r.lat, r.lng]}
          radius={9}
          pathOptions={{ color: r.source === "osm" ? "#2563c9" : "#1e7f46", fillOpacity: 0.75 }}
        >
          <Popup>
            <b>{r.name}</b>
            <br />
            {r.type}
            <br />
            Accepts: {r.accepts.map(niceLabel).join(", ")}
            <br />
            {r.source === "demo" ? "Demo data" : "From OpenStreetMap"}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
