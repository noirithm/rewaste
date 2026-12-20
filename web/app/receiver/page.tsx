"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { loadReceivers, type Receiver } from "@/lib/match";
import { actionMeta, niceLabel } from "@/lib/ui";

type Item = { id: string; label: string; action: string; tip: string | null };
type Req = { id: string; status: string; created_at: string; listings: Item | null };

const NEXT: Record<string, { to: string; button: string }> = {
  requested: { to: "approved", button: "Approve request" },
  approved: { to: "picked_up", button: "Mark as picked up" },
  picked_up: { to: "recovered", button: "Mark as recovered" },
};

const STATUS_TEXT: Record<string, string> = {
  requested: "Waiting for your answer",
  approved: "Approved, waiting for pickup",
  picked_up: "Picked up, not yet confirmed as recovered",
  recovered: "Recovered",
};

function Row({ r, onAdvance }: { r: Req; onAdvance: (r: Req) => void }) {
  const it = r.listings;
  if (!it) return null;
  const m = actionMeta(it.action);
  const step = NEXT[r.status];
  return (
    <li className="border-l-4 py-4 pl-4 pr-2" style={{ borderLeftColor: m.color }}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-2xl font-bold leading-tight">{niceLabel(it.label)}</p>
        <span
          className="shrink-0 rounded-full px-3 py-1 text-sm font-semibold"
          style={{ background: m.color, color: m.fg }}
        >
          {m.label}
        </span>
      </div>
      {it.tip && <p className="mt-1 max-w-prose text-ink-soft">{it.tip}</p>}
      <p className="mt-1 text-sm font-semibold">{STATUS_TEXT[r.status] ?? r.status}</p>
      <p className="text-sm text-ink-soft">
        Requested {new Date(r.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
      </p>
      {step && (
        <button
          type="button"
          onClick={() => onAdvance(r)}
          className="mt-3 min-h-11 w-full rounded-lg bg-ink px-4 font-semibold text-paper md:w-auto"
        >
          {step.button}
        </button>
      )}
    </li>
  );
}

function Section({ title, rows, onAdvance }: { title: string; rows: Req[]; onAdvance: (r: Req) => void }) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="font-display text-3xl font-bold">
        {title} ({rows.length})
      </h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <Row key={r.id} r={r} onAdvance={onAdvance} />
        ))}
      </ul>
    </section>
  );
}

export default function ReceiverPage() {
  const [receivers, setReceivers] = useState<Receiver[] | null>(null);
  const [rid, setRid] = useState("");
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReceivers()
      .then((r) => {
        setReceivers(r);
        if (r.length > 0) setRid(r[0].id);
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const load = useCallback(async () => {
    if (!rid) return;
    const { data, error } = await supabase
      .from("requests")
      .select("id,status,created_at,listings(id,label,action,tip)")
      .eq("receiver_id", rid)
      .order("created_at", { ascending: false });
    if (error) return setError(error.message);
    setError("");
    setReqs((data as unknown as Req[]) ?? []);
  }, [rid]);

  useEffect(() => {
    setReqs(null);
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  async function advance(r: Req) {
    const step = NEXT[r.status];
    if (!step || !r.listings) return;
    const a = await supabase.from("requests").update({ status: step.to }).eq("id", r.id);
    if (a.error) return setError(a.error.message);
    const b = await supabase.from("listings").update({ status: step.to }).eq("id", r.listings.id);
    if (b.error) return setError(b.error.message);
    load();
  }

  const me = receivers?.find((r) => r.id === rid);
  const waiting = (reqs ?? []).filter((r) => r.status === "requested");
  const inProgress = (reqs ?? []).filter((r) => r.status === "approved" || r.status === "picked_up");
  const done = (reqs ?? []).filter((r) => r.status === "recovered");

  return (
    <main>
      <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-6xl">
        Receiver inbox
      </h1>
      <p className="mt-3 max-w-prose text-lg text-ink-soft">
        Requests that people have sent to you. Approve them, then confirm pickup and recovery.
      </p>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border-2 p-4" style={{ borderColor: "var(--color-hazard)" }}>
          <p className="font-semibold">That didn&apos;t work</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {receivers && receivers.length > 0 && (
        <div className="mt-6">
          <label htmlFor="who" className="block text-sm font-semibold">
            You are viewing as
          </label>
          <select
            id="who"
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            className="mt-1 min-h-11 w-full max-w-md rounded-lg border-2 border-ink bg-panel px-3 font-medium"
          >
            {receivers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-ink-soft">
            Demo only: pick which receiver you are. In a real version, receivers would sign in.
          </p>
          {me && (
            <p className="mt-2 text-sm">
              <span className="font-semibold">Takes:</span> {me.accepts.map(niceLabel).join(", ")}
            </p>
          )}
        </div>
      )}

      {receivers === null && !error && <p className="mt-6 text-ink-soft">Loading...</p>}

      {reqs && reqs.length === 0 && (
        <div className="mt-8">
          <p className="font-display text-3xl font-bold">No requests yet</p>
          <p className="mt-1 max-w-prose text-ink-soft">
            Requests show up here when someone taps Request next to {me?.name ?? "this receiver"} on the Sort page.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-5 font-semibold text-paper"
          >
            Go to Sort
          </Link>
        </div>
      )}

      <Section title="Waiting for your answer" rows={waiting} onAdvance={advance} />
      <Section title="In progress" rows={inProgress} onAdvance={advance} />
      <Section title="Completed" rows={done} onAdvance={advance} />
    </main>
  );
}
