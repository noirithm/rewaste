"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { loadReceivers, nearest, type Receiver } from "@/lib/match";
import { actionMeta, niceLabel } from "@/lib/ui";

type Det = {
  label: string;
  confidence: number | null;
  box: number[];
  action: string;
  tip: string;
};

// fixed public demo location, no real GPS is read or stored
const POS = {
  lat: Number(process.env.NEXT_PUBLIC_DEFAULT_LAT),
  lng: Number(process.env.NEXT_PUBLIC_DEFAULT_LNG),
};

// phone photos can be several MB; shrink before upload (the server limit is 4.5 MB)
async function shrink(file: File, max = 1600): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

export default function Home() {
  const [src, setSrc] = useState<string | null>(null);
  const nat = { w: 1000, h: 1000 }; // boxes arrive as fractions of 1000
  const [dets, setDets] = useState<Det[]>([]);
  const [listingIds, setListingIds] = useState<string[]>([]);
  const [receivers, setReceivers] = useState<Receiver[]>([]);
  const [requested, setRequested] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    loadReceivers()
      .then(setReceivers)
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setSrc(URL.createObjectURL(file));
    setDets([]);
    setListingIds([]);
    setRequested({});
    setActive(null);
    setDone(false);
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", await shrink(file), "photo.jpg");
      const res = await fetch("/api/detect", {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(`The detection service answered with error ${res.status}.`);
      const data = await res.json();
      const found: Det[] = data.detections;
      setDets(found);
      setDone(true);

      if (found.length > 0) {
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
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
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
    setRequested((r) => ({ ...r, [listingId]: receiverId }));
  }

  const counts: Record<string, number> = {};
  dets.forEach((d) => {
    counts[d.action] = (counts[d.action] ?? 0) + 1;
  });

  return (
    <main>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
        Sort your waste with one photo.
      </h1>
      <p className="mt-3 max-w-prose text-lg text-ink-soft">
        Add a photo. We find each item, tell you whether to recycle, compost or reuse it, and match what can be
        reused with people nearby who can use it.
      </p>

      <div className="mt-6">
        {!src ? (
          <label className="tray" htmlFor="photo">
            <span className="font-display text-3xl font-bold">Add a photo of your waste</span>
            <span className="text-ink-soft">Take a photo or choose one from your gallery</span>
            <span className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-ink px-5 font-semibold text-paper">
              Choose photo
            </span>
          </label>
        ) : (
          <label
            htmlFor="photo"
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border-2 border-ink px-5 font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-recycle"
          >
            Sort another photo
          </label>
        )}
        <input id="photo" type="file" accept="image/*" className="sr-only" onChange={onFile} />
      </div>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border-2 p-4" style={{ borderColor: "var(--color-hazard)" }}>
          <p className="font-semibold">That didn&apos;t work</p>
          <p className="mt-1">{error}</p>
          <p className="mt-1 text-sm text-ink-soft">Check your connection and that the detection service is running, then try again.</p>
        </div>
      )}

      {src && (
        <section className="mt-6 md:grid md:grid-cols-2 md:items-start md:gap-8">
          <div className="relative overflow-hidden rounded-xl border border-line bg-panel">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt="Your uploaded waste"
              className="block h-auto w-full"
            />
            {loading && (
              <div className="absolute inset-0 bg-paper/40">
                <div className="scanline" />
              </div>
            )}
            {dets.map((d, i) => {
              const [x1, y1, x2, y2] = d.box;
              const m = actionMeta(d.action);
              const on = active === i;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${niceLabel(d.label)}, ${m.label}`}
                  onClick={() => setActive(on ? null : i)}
                  className="absolute block cursor-pointer"
                  style={{
                    left: `${(x1 / nat.w) * 100}%`,
                    top: `${(y1 / nat.h) * 100}%`,
                    width: `${((x2 - x1) / nat.w) * 100}%`,
                    height: `${((y2 - y1) / nat.h) * 100}%`,
                    border: `${on ? 4 : 2}px solid ${m.color}`,
                    background: on ? `color-mix(in srgb, ${m.color} 18%, transparent)` : "transparent",
                    opacity: active !== null && !on ? 0.4 : 1,
                    borderRadius: 4,
                  }}
                >
                  <span
                    className="absolute left-0 top-0 px-1.5 py-0.5 text-[11px] font-semibold leading-none"
                    style={{ background: m.color, color: m.fg }}
                  >
                    {niceLabel(d.label)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 md:mt-0">
            {loading && <p className="font-display text-3xl font-bold">Looking for items...</p>}

            {done && dets.length === 0 && !error && (
              <div>
                <p className="font-display text-3xl font-bold">No items found</p>
                <p className="mt-1 text-ink-soft">Try a closer photo in good light, with the items spread apart.</p>
              </div>
            )}

            {dets.length > 0 && (
              <>
                <p className="font-display text-3xl font-bold">
                  {dets.length} {dets.length === 1 ? "item" : "items"} found
                </p>
                <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                  {Object.entries(counts).map(([a, n]) => (
                    <div key={a} style={{ flex: n, background: actionMeta(a).color }} />
                  ))}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {Object.entries(counts).map(([a, n]) => (
                    <li key={a} className="flex items-center gap-1.5">
                      <span className="inline-block h-3 w-3 rounded-sm" style={{ background: actionMeta(a).color }} />
                      {n} {actionMeta(a).label}
                    </li>
                  ))}
                </ul>

                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {dets.map((d, i) => {
                    const m = actionMeta(d.action);
                    const id = listingIds[i];
                    const chosen = id ? requested[id] : undefined;
                    const matches = nearest(receivers, d.label, POS.lat, POS.lng);
                    return (
                      <li
                        key={i}
                        className={`border-l-4 py-4 pl-4 pr-2 ${active === i ? "bg-panel" : ""}`}
                        style={{ borderLeftColor: m.color }}
                      >
                        <button
                          type="button"
                          onClick={() => setActive(active === i ? null : i)}
                          className="flex w-full items-start justify-between gap-3 text-left"
                        >
                          <span className="font-display text-2xl font-bold leading-tight">{niceLabel(d.label)}</span>
                          <span
                            className="shrink-0 rounded-full px-3 py-1 text-sm font-semibold"
                            style={{ background: m.color, color: m.fg }}
                          >
                            {m.label}
                          </span>
                        </button>
                        <p className="mt-1 max-w-prose text-ink-soft">{d.tip}</p>
                        {d.confidence != null && (
                          <p className="text-sm text-ink-soft">{Math.round(d.confidence * 100)}% sure</p>
                        )}

                        {matches.length > 0 ? (
                          <div className="mt-3">
                            <p className="text-sm font-semibold">Receivers nearby</p>
                            <ul className="divide-y divide-line">
                              {matches.map((r) => (
                                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                                  <div className="min-w-0">
                                    <p className="truncate font-medium">{r.name}</p>
                                    <p className="text-sm text-ink-soft">
                                      {r.type ?? "Receiver"}, {r.km.toFixed(1)} km away
                                      {r.source === "demo" && (
                                        <span className="ml-2 rounded border border-line px-1.5 text-xs">demo data</span>
                                      )}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={!id || !!chosen}
                                    onClick={() => id && request(id, r.id)}
                                    className="min-h-11 shrink-0 rounded-lg bg-ink px-4 font-semibold text-paper disabled:opacity-40"
                                  >
                                    {chosen === r.id ? "Requested" : "Request"}
                                  </button>
                                </li>
                              ))}
                            </ul>
                            {chosen && (
                              <Link href="/track" className="mt-1 inline-block font-semibold underline">
                                Track this request
                              </Link>
                            )}
                          </div>
                        ) : (
                          <p className="mt-2 text-sm text-ink-soft">
                            {d.action === "hazard_disposal"
                              ? "This needs special handling, so it isn't offered to receivers."
                              : "No receivers nearby accept this yet."}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
