"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const FLOW = ["listed", "requested", "approved", "picked_up", "recovered"];

type Req = { id: string; status: string; receivers: { name: string } | null };
type Listing = {
  id: string;
  label: string;
  action: string;
  status: string;
  created_at: string;
  requests: Req[];
};

export default function Track() {
  const [rows, setRows] = useState<Listing[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase
      .from("listings")
      .select("id,label,action,status,created_at,requests(id,status,receivers(name))")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return setError(error.message);
    setRows((data as unknown as Listing[]) ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function advance(l: Listing) {
    const next = FLOW[FLOW.indexOf(l.status) + 1];
    if (!next) return;
    await supabase.from("listings").update({ status: next }).eq("id", l.id);
    if (l.requests[0]) {
      await supabase.from("requests").update({ status: next }).eq("id", l.requests[0].id);
    }
    load();
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <nav className="mb-2 flex gap-4 text-sm underline">
        <Link href="/">Home</Link>
        <Link href="/impact">Impact</Link>
        <Link href="/map">Map</Link>
      </nav>
      <h1 className="mb-4 text-3xl font-bold">Recovery tracking</h1>
      {error && <p className="text-red-600">{error}</p>}
      <ul className="space-y-3">
        {rows.map((l) => {
          const idx = FLOW.indexOf(l.status);
          return (
            <li key={l.id} className="rounded border p-3">
              <div className="flex items-center justify-between">
                <span>
                  <b>{l.label}</b> ({l.action})
                  {l.requests[0]?.receivers && (
                    <span className="text-sm text-gray-500"> → {l.requests[0].receivers.name}</span>
                  )}
                </span>
                {idx >= 1 && idx < FLOW.length - 1 ? (
                  <button
                    className="rounded bg-black px-2 py-1 text-sm text-white"
                    onClick={() => advance(l)}
                  >
                    Mark {FLOW[idx + 1].replace("_", " ")}
                  </button>
                ) : (
                  <span className="text-sm text-gray-500">
                    {idx === 0 ? "Waiting for a request" : "Done"}
                  </span>
                )}
              </div>
              <div className="mt-2 flex gap-1">
                {FLOW.map((s, i) => (
                  <div
                    key={s}
                    title={s}
                    className="h-2 flex-1 rounded"
                    style={{ background: i <= idx ? "#22c55e" : "#e5e7eb" }}
                  />
                ))}
              </div>
              <div className="mt-1 text-xs text-gray-500">{l.status.replace("_", " ")}</div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
