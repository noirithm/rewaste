"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { loadReceivers, type Receiver } from "@/lib/match";
import { niceLabel } from "@/lib/ui";

const ReceiverMap = dynamic(() => import("@/components/ReceiverMap"), { ssr: false });

const CENTER: [number, number] = [
  Number(process.env.NEXT_PUBLIC_DEFAULT_LAT),
  Number(process.env.NEXT_PUBLIC_DEFAULT_LNG),
];

function Dot({ color }: { color: string }) {
  return <span className="inline-block h-3 w-3 rounded-full" style={{ background: color }} />;
}

export default function MapPage() {
  const [receivers, setReceivers] = useState<Receiver[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReceivers()
      .then(setReceivers)
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  return (
    <main>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-6xl">Receivers</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-soft">
        People and places that take reusable and recyclable material.
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li className="flex items-center gap-1.5"><Dot color="#1e7f46" /> Demo data</li>
        <li className="flex items-center gap-1.5"><Dot color="#2563c9" /> From OpenStreetMap</li>
        <li className="flex items-center gap-1.5"><Dot color="#c8372d" /> Demo location</li>
      </ul>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border-2 p-4" style={{ borderColor: "var(--color-hazard)" }}>
          <p className="font-semibold">Couldn&apos;t load receivers</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      <div className="isolate mt-4 h-[52dvh] overflow-hidden rounded-2xl border border-line md:h-[62dvh]">
        <ReceiverMap receivers={receivers ?? []} center={CENTER} />
      </div>

      {receivers && receivers.length > 0 && (
        <>
          <h2 className="mt-8 font-display text-3xl font-bold">All receivers ({receivers.length})</h2>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {receivers.map((r) => (
              <li key={r.id} className="py-3">
                <p className="font-medium">{r.name}</p>
                <p className="text-sm text-ink-soft">
                  {r.type ?? "Receiver"}, accepts {r.accepts.map(niceLabel).join(", ").toLowerCase()}
                  {r.source === "demo" && <span className="ml-2 rounded border border-line px-1.5 text-xs">demo data</span>}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
