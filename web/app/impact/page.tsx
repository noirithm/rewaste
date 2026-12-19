"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { norm } from "@/lib/match";
import { niceLabel } from "@/lib/ui";

// PLACEHOLDER estimates (kg of material, kg CO2e avoided per item). Not sourced.
// Replace with cited values before submission, or keep the "illustrative" label.
const FACTORS: Record<string, { kg: number; co2: number }> = {
  plastic: { kg: 0.03, co2: 0.08 },
  metal: { kg: 0.015, co2: 0.13 },
  glass: { kg: 0.3, co2: 0.1 },
  cardboard: { kg: 0.1, co2: 0.09 },
  paper: { kg: 0.05, co2: 0.05 },
  organic: { kg: 0.2, co2: 0.14 },
  e_waste: { kg: 0.3, co2: 0.3 },
  medical: { kg: 0, co2: 0 },
};

type Row = { label: string; status: string };

function sum(rows: Row[]) {
  return rows.reduce(
    (a, r) => {
      const f = FACTORS[norm(r.label)] ?? { kg: 0, co2: 0 };
      return { kg: a.kg + f.kg, co2: a.co2 + f.co2 };
    },
    { kg: 0, co2: 0 }
  );
}

function Stat({ value, label, note }: { value: string; label: string; note: string }) {
  return (
    <div className="border-l-4 py-1 pl-4" style={{ borderLeftColor: "var(--color-ink)" }}>
      <p className="font-display text-5xl font-extrabold leading-none">{value}</p>
      <p className="mt-1 font-semibold">{label}</p>
      <p className="text-sm text-ink-soft">{note}</p>
    </div>
  );
}

export default function Impact() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("listings")
      .select("label,status")
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows(data ?? []);
      });
  }, []);

  const all = rows ?? [];
  const recovered = all.filter((r) => r.status === "recovered");
  const done = sum(recovered);

  const byMaterial: Record<string, number> = {};
  all.forEach((r) => {
    const k = norm(r.label);
    byMaterial[k] = (byMaterial[k] ?? 0) + 1;
  });
  const materials = Object.entries(byMaterial).sort((a, b) => b[1] - a[1]);
  const max = materials.length ? materials[0][1] : 1;

  return (
    <main>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-6xl">Impact</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-soft">What has been sorted and what has actually been recovered.</p>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border-2 p-4" style={{ borderColor: "var(--color-hazard)" }}>
          <p className="font-semibold">Couldn&apos;t load the numbers</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {rows === null && !error && <p className="mt-6 text-ink-soft">Loading...</p>}

      {rows && rows.length === 0 && (
        <div className="mt-6">
          <p className="font-display text-3xl font-bold">No items yet</p>
          <p className="mt-1 text-ink-soft">Numbers appear here after you sort a photo.</p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-5 font-semibold text-paper"
          >
            Sort a photo
          </Link>
        </div>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            <Stat value={String(rows.length)} label="Items sorted" note="found in uploaded photos" />
            <Stat value={String(recovered.length)} label="Items recovered" note="reached a receiver" />
            <Stat value={`${done.kg.toFixed(2)} kg`} label="Waste diverted" note="estimate, recovered items only" />
            <Stat value={`${done.co2.toFixed(2)} kg`} label="CO2 avoided" note="estimate, recovered items only" />
          </div>

          <h2 className="mt-10 font-display text-3xl font-bold">By material</h2>
          <ul className="mt-3 space-y-3">
            {materials.map(([k, n]) => (
              <li key={k}>
                <div className="flex justify-between font-medium">
                  <span>{niceLabel(k)}</span>
                  <span>{n}</span>
                </div>
                <div className="mt-1 h-2.5 rounded-full bg-line">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(n / max) * 100}%`, background: "var(--color-ink)" }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-8 max-w-prose text-sm text-ink-soft">
            Illustrative estimates based on assumed per-item weights and emission factors, not measured data.
          </p>
        </>
      )}
    </main>
  );
}
