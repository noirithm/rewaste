"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { loadReceivers, nearest, type Receiver } from "@/lib/match";

type Det = {
  label: string;
  confidence: number | null;
  box: number[];
  action: string;
  tip: string;
};

const COLORS: Record<string, string> = { reuse: "#22c55e", recycle: "#3b82f6", compost: "#f59e0b", special_disposal: "#a855f7", hazard_disposal: "#dc2626" };
// fixed public demo location, no real GPS is read or stored
const POS = {
  lat: Number(process.env.NEXT_PUBLIC_DEFAULT_LAT),
  lng: Number(process.env.NEXT_PUBLIC_DEFAULT_LNG),
};

export default function Home() {
  const [src, setSrc] = useState<string | null>(null);
  const [nat, setNat] = useState({ w: 1, h: 1 });
  const [dets, setDets] = useState<Det[]>([]);
  const [listingIds, setListingIds] = useState<string[]>([]);
  const [receivers, setReceivers] = useState<Receiver[]>([]);
  const [requested, setRequested] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReceivers().then(setReceivers).catch((e) => setError(String(e.message ?? e)));
  }, []);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSrc(URL.createObjectURL(file));
    setDets([]);
    setListingIds([]);
    setRequested([]);
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/detect`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      const data = await res.json();
      const found: Det[] = data.detections;
      setDets(found);

      const { data: rows, error: dbErr } = await supabase
        .from("listings")
        .insert(
          found.map((d) => ({
            label: d.label,
            action: d.action,
            tip: d.tip,
            lat: POS.lat,
            lng: POS.lng,
          }))
        )
        .select();
      if (dbErr) throw dbErr;
      setListingIds((rows ?? []).map((r) => r.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something failed");
    } finally {
      setLoading(false);
    }
  }

  async function request(listingId: string, receiverId: string) {
    const { error: e1 } = await supabase
      .from("requests")
      .insert({ listing_id: listingId, receiver_id: receiverId });
    if (e1) return setError(e1.message);
    await supabase.from("listings").update({ status: "requested" }).eq("id", listingId);
    setRequested((r) => [...r, listingId]);
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <nav className="mb-2 flex gap-4 text-sm underline"><Link href="/track">Track</Link><Link href="/impact">Impact</Link><Link href="/map">Map</Link></nav>
      <h1 className="mb-1 text-3xl font-bold">ReWaste</h1>
      <p className="mb-4 text-gray-500">Upload a photo of mixed waste.</p>
      <input type="file" accept="image/*" onChange={onFile} />
      {loading && <p className="mt-4">Detecting...</p>}
      {error && <p className="mt-4 text-red-600">{error}</p>}

      {src && (
        <div className="relative mt-4 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="upload"
            className="max-w-full"
            onLoad={(e) =>
              setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
            }
          />
          {dets.map((d, i) => {
            const [x1, y1, x2, y2] = d.box;
            return (
              <div
                key={i}
                className="absolute border-2"
                style={{
                  left: `${(x1 / nat.w) * 100}%`,
                  top: `${(y1 / nat.h) * 100}%`,
                  width: `${((x2 - x1) / nat.w) * 100}%`,
                  height: `${((y2 - y1) / nat.h) * 100}%`,
                  borderColor: (COLORS[d.action] ?? "#6b7280"),
                }}
              >
                <span
                  className="absolute -top-6 left-0 whitespace-nowrap px-1 text-xs text-white"
                  style={{ background: (COLORS[d.action] ?? "#6b7280") }}
                >
                  {d.label}{d.confidence != null ? " " + Math.round(d.confidence * 100) + "%" : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <ul className="mt-6 space-y-3">
        {dets.map((d, i) => {
          const id = listingIds[i];
          const matches = nearest(receivers, d.label, POS.lat, POS.lng);
          return (
            <li key={i} className="rounded border p-3">
              <b>{d.label}</b> → <span style={{ color: (COLORS[d.action] ?? "#6b7280") }}>{d.action}</span>
              <div className="text-sm text-gray-500">{d.tip}</div>
              {matches.length > 0 && (
                <div className="mt-2 space-y-1 text-sm">
                  <div className="font-medium">Nearby receivers</div>
                  {matches.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2">
                      <span>
                        {m.name} · {m.km.toFixed(1)} km
                        {m.source === "demo" && (
                          <span className="ml-1 rounded bg-gray-200 px-1 text-xs">demo</span>
                        )}
                      </span>
                      <button
                        className="rounded bg-black px-2 py-1 text-white disabled:opacity-40"
                        disabled={!id || requested.includes(id)}
                        onClick={() => request(id, m.id)}
                      >
                        {id && requested.includes(id) ? "Requested" : "Request"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
