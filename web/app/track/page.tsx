"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { actionMeta, niceLabel } from "@/lib/ui";

const FLOW = ["listed", "requested", "approved", "picked_up", "recovered"];
const STEP_LABEL: Record<string, string> = {
  listed: "Listed",
  requested: "Requested",
  approved: "Approved",
  picked_up: "Picked up",
  recovered: "Recovered",
};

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
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("listings")
        .select("id,label,action,status,created_at,requests(id,status,receivers(name))")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return setError(error.message);
      setError("");
      setRows((data as unknown as Listing[]) ?? []);
    }
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  return (
    <main>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-6xl">
        Track your requests
      </h1>
      <p className="mt-3 max-w-prose text-lg text-ink-soft">
        Follow each item from listing to recovery. The receiver confirms each step from their own inbox, and this page
        updates by itself.
      </p>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border-2 p-4" style={{ borderColor: "var(--color-hazard)" }}>
          <p className="font-semibold">Couldn&apos;t load your items</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {rows === null && !error && <p className="mt-6 text-ink-soft">Loading...</p>}

      {rows && rows.length === 0 && (
        <div className="mt-6">
          <p className="font-display text-3xl font-bold">Nothing to track yet</p>
          <p className="mt-1 text-ink-soft">Sort a photo, then request a receiver for an item.</p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-5 font-semibold text-paper"
          >
            Sort a photo
          </Link>
        </div>
      )}

      {rows && rows.length > 0 && (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {rows.map((l) => {
            const idx = Math.max(0, FLOW.indexOf(l.status));
            const m = actionMeta(l.action);
            const receiver = l.requests[0]?.receivers?.name;
            return (
              <li key={l.id} className="border-l-4 py-4 pl-4 pr-2" style={{ borderLeftColor: m.color }}>
                <p className="font-display text-2xl font-bold leading-tight">{niceLabel(l.label)}</p>
                <p className="text-sm text-ink-soft">
                  {m.label}
                  {receiver ? `, going to ${receiver}` : ""}
                </p>

                <ol className="mt-3 grid grid-cols-5 gap-1.5" aria-label="Progress">
                  {FLOW.map((s, i) => (
                    <li key={s}>
                      <div
                        className="h-2 rounded-full"
                        style={{ background: i <= idx ? "var(--color-compost)" : "var(--color-line)" }}
                      />
                      <span className={`mt-1 hidden text-xs md:block ${i === idx ? "font-semibold" : "text-ink-soft"}`}>
                        {STEP_LABEL[s]}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-sm font-semibold md:hidden">
                  Step {idx + 1} of {FLOW.length}: {STEP_LABEL[FLOW[idx]]}
                </p>

                {idx === 0 && (
                  <p className="mt-2 text-sm text-ink-soft">Waiting for a request. Request a receiver from the Sort page.</p>
                )}
                {idx >= 1 && idx < FLOW.length - 1 && (
                  <p className="mt-2 text-sm text-ink-soft">
                    Waiting for {receiver ?? "the receiver"} to confirm the next step.{" "}
                    <Link href="/receiver" className="font-semibold underline">
                      Open the receiver inbox
                    </Link>
                  </p>
                )}
                {idx === FLOW.length - 1 && <p className="mt-2 text-sm font-semibold">Recovered. Nothing went to landfill.</p>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
