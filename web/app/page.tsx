"use client";
import { useState } from "react";

type Det = {
  label: string;
  confidence: number;
  box: number[];
  action: "reuse" | "recycle" | "compost";
  tip: string;
};

const COLORS = { reuse: "#22c55e", recycle: "#3b82f6", compost: "#f59e0b" };

export default function Home() {
  const [src, setSrc] = useState<string | null>(null);
  const [nat, setNat] = useState({ w: 1, h: 1 });
  const [dets, setDets] = useState<Det[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSrc(URL.createObjectURL(file));
    setDets([]);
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
      setDets(data.detections);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Detection failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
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
              setNat({
                w: e.currentTarget.naturalWidth,
                h: e.currentTarget.naturalHeight,
              })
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
                  borderColor: COLORS[d.action],
                }}
              >
                <span
                  className="absolute -top-6 left-0 whitespace-nowrap px-1 text-xs text-white"
                  style={{ background: COLORS[d.action] }}
                >
                  {d.label} {Math.round(d.confidence * 100)}%
                </span>
              </div>
            );
          })}
        </div>
      )}

      <ul className="mt-6 space-y-2">
        {dets.map((d, i) => (
          <li key={i} className="rounded border p-3">
            <b>{d.label}</b> → <span style={{ color: COLORS[d.action] }}>{d.action}</span>
            <div className="text-sm text-gray-500">{d.tip}</div>
          </li>
        ))}
      </ul>
    </main>
  );
}
