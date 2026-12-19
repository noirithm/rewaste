"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadReceivers, type Receiver } from "@/lib/match";

const ReceiverMap = dynamic(() => import("@/components/ReceiverMap"), { ssr: false });

const CENTER: [number, number] = [
  Number(process.env.NEXT_PUBLIC_DEFAULT_LAT),
  Number(process.env.NEXT_PUBLIC_DEFAULT_LNG),
];

export default function MapPage() {
  const [receivers, setReceivers] = useState<Receiver[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReceivers().then(setReceivers).catch((e) => setError(String(e.message ?? e)));
  }, []);

  return (
    <main className="mx-auto max-w-4xl p-6">
      <nav className="mb-2 flex gap-4 text-sm underline">
        <Link href="/">Home</Link>
        <Link href="/track">Track</Link>
        <Link href="/impact">Impact</Link>
      </nav>
      <h1 className="mb-1 text-3xl font-bold">Receivers</h1>
      <p className="mb-3 text-sm text-gray-500">
        Green = demo data, blue = OpenStreetMap. Red = demo location.
      </p>
      {error && <p className="text-red-600">{error}</p>}
      <ReceiverMap receivers={receivers} center={CENTER} />
    </main>
  );
}
