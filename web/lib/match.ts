import { supabase } from "./supabase";

export type Receiver = {
  id: string;
  name: string;
  type: string | null;
  accepts: string[];
  lat: number;
  lng: number;
  source: string;
};

export function distKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = (x: number) => (x * Math.PI) / 180;
  const a =
    Math.sin(r(lat2 - lat1) / 2) ** 2 +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export async function loadReceivers(): Promise<Receiver[]> {
  const { data, error } = await supabase.from("receivers").select("*");
  if (error) throw error;
  return data ?? [];
}

export function nearest(rs: Receiver[], label: string, lat: number, lng: number, n = 3) {
  return rs
    .filter((r) => r.accepts.includes(norm(label)))
    .map((r) => ({ ...r, km: distKm(lat, lng, r.lat, r.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

export function norm(label: string) {
  const s = label.toLowerCase().trim().replace(/[\s_-]+/g, "_");
  return s.startsWith("organic") ? "organic" : s;
}
