"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { norm } from "@/lib/match";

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

export default function Impact() {
  const [rows, setRows] = useState<Row[]>([]);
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

  const recovered = rows.filter((r) => r.status === "recovered");
  const all = sum(rows);
  const done = sum(recovered);

  const Card = ({ title, value, sub }: { title: string; value: string; sub: string }) => (
    <div className="rounded border p-4">
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-xs text-gray-500">{sub}</div>
    </div>
  );

  return (
    <main className="mx-auto max-w-3xl p-6">
      <nav className="mb-2 flex gap-4 text-sm underline">
        <Link href="/">Home</Link>
        <Link href="/track">Track</Link>
        <Link href="/map">Map</Link>
      </nav>
      <h1 className="mb-4 text-3xl font-bold">Impact</h1>
      {error && <p className="text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Card title="Items detected" value={String(rows.length)} sub="all uploads" />
        <Card title="Items recovered" value={String(recovered.length)} sub="reached a receiver" />
        <Card title="Waste diverted" value={`${done.kg.toFixed(2)} kg`} sub={`of ${all.kg.toFixed(2)} kg detected`} />
        <Card title="CO2 avoided" value={`${done.co2.toFixed(2)} kg`} sub={`up to ${all.co2.toFixed(2)} kg if all recovered`} />
      </div>
      <p className="mt-4 text-xs text-gray-500">
        Illustrative estimates based on assumed per-item weights and emission factors, not measured data.
      </p>
    </main>
  );
}
