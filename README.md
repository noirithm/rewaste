# ReWaste

**Take one photo of your waste. See what each item is, how to dispose of it, and who nearby can reuse it.**

Live demo: https://rewaste-alpha.vercel.app

ReWaste is a mobile-friendly web app, installable to a phone's home screen. It finds every item in a photo of mixed waste, tells you whether to recycle, compost or reuse each one, and matches reusable material with nearby receivers such as scrap dealers, schools and farms. Receivers have their own inbox to approve a request and confirm pickup and recovery.

> **Prototype notice.** Receivers, the user location and the impact factors are demo data. See [Limitations](#limitations).

## What problem it solves

Most household and small-business waste goes into one bin. People can't tell what each item is, how it should be handled, or whether someone else could use it. Useful material rarely reaches the people who want it. ReWaste shows people what they have, what to do with each item, and who can take it.

## Demo flow

1. **Sort.** Take or choose a photo. Each item gets a box and a label (cardboard, plastic, metal, glass, paper, organic, e-waste, medical).
2. **Advise.** Each item is tagged recycle, compost, reuse, special disposal or hazardous, with a short tip. Colours match real recycling bins.
3. **Match.** For items someone can take, nearby receivers are listed by distance. Tap **Request**.
4. **Receive.** Open the **Receiver** tab, pick a receiver, then approve the request, mark it picked up, and mark it recovered.
5. **Track.** The **Track** tab shows each item moving from listed to recovered, and refreshes by itself.
6. **Measure.** The **Impact** tab totals recovered items and estimated waste and CO2 avoided. The **Map** tab shows all receivers.

## Architecture

```mermaid
flowchart LR
    subgraph Client["Phone or browser (installable PWA)"]
        direction TB
        Sort["Sort page<br/>upload, boxes, advice"]
        Recv["Receiver inbox<br/>approve, picked up, recovered"]
        Track["Track page"]
        Impact["Impact page"]
        MapP["Map page"]
    end

    subgraph Vercel["Vercel (Next.js)"]
        Route["POST /api/detect<br/>shrunk photo in, boxes and classes out"]
        Rules["Advice rules<br/>class to action and tip"]
    end

    Gemini[("Google Gemini<br/>vision API")]
    DB[("Supabase Postgres<br/>receivers, listings, requests")]
    OSM["OpenStreetMap<br/>map tiles"]

    Sort -->|"1. photo, max 1600 px"| Route
    Route -->|"2. photo + prompt"| Gemini
    Gemini -->|"3. box and class per item"| Route
    Route --- Rules
    Route -->|"4. detections with action and tip"| Sort
    Sort -->|"5. save items, create requests"| DB
    DB -->|"receivers ranked by distance"| Sort
    Recv <-->|"read and update status"| DB
    Track -->|"read progress, refresh every 8 s"| DB
    Impact -->|"read totals"| DB
    MapP -->|"read receivers"| DB
    MapP -->|"tiles"| OSM
```

### One item, start to finish

```mermaid
sequenceDiagram
    actor S as Sender
    participant W as Web app (browser)
    participant R as /api/detect (Vercel)
    participant G as Gemini API
    participant D as Supabase
    actor C as Receiver

    S->>W: Take or choose a photo
    W->>W: Shrink to at most 1600 px JPEG
    W->>R: POST photo
    R->>G: Photo + prompt (find every item)
    G-->>R: Box and class per item
    R->>R: Validate boxes, add action and tip
    R-->>W: Detections
    W->>D: Insert items (listings)
    D-->>W: Receivers that accept each class
    W->>W: Rank receivers by distance
    S->>W: Tap Request
    W->>D: Insert request, status requested
    C->>D: Open inbox
    D-->>C: Requests for this receiver
    C->>D: Approve
    C->>D: Mark picked up
    C->>D: Mark recovered
    W->>D: Poll every 8 seconds
    D-->>W: Updated status for Track and Impact
```

### Item lifecycle

```mermaid
stateDiagram-v2
    [*] --> listed: photo sorted
    listed --> requested: sender taps Request
    requested --> approved: receiver approves
    approved --> picked_up: receiver marks picked up
    picked_up --> recovered: receiver marks recovered
    recovered --> [*]
```

## How it works

- **Detection.** The browser shrinks the photo (the server accepts at most 4 MB) and sends it to `/api/detect`. That route asks Google's Gemini vision model for a bounding box and one of 8 classes per item. The server validates every box and converts it to a 0 to 1000 scale, so the page can draw it at any screen size.
- **Advice.** A fixed rule table (`web/lib/waste.ts`) maps each class to an action and a tip.
- **Matching.** Receivers that accept an item's class are ranked by great-circle (haversine) distance from a fixed demo location.
- **Requests.** The browser talks to Supabase directly with the publishable key. A request moves through `requested`, `approved`, `picked_up` and `recovered`. Only the receiver can advance it.
- **Impact.** Totals are computed from recovered items using per-class estimates (kg of material and kg CO2 avoided per item). These are illustrative placeholders, not measured or cited values.
- **Privacy.** The app does not save photos. Supabase stores only the label, action, tip and the demo location. The photo itself is sent to Google's Gemini API for analysis, so check Google's terms before using real photos.

## Tech stack

Next.js 16 (App Router), React, TypeScript, Tailwind CSS 4, Supabase (Postgres), Google Gemini API (`@google/genai`), Leaflet with OpenStreetMap tiles, Vercel. Fonts: Big Shoulders and Public Sans.

## Project structure

```
web/                        The app (this is what is deployed)
  app/
    page.tsx                Sort page: upload, boxes, receivers, request
    receiver/page.tsx       Receiver inbox
    track/page.tsx          Sender progress
    impact/page.tsx         Impact totals
    map/page.tsx            Receiver map
    api/detect/route.ts     Gemini detection route
    manifest.ts             PWA manifest
    layout.tsx              Layout, fonts, metadata
    globals.css             Colour tokens and styles
  components/               Nav.tsx, ReceiverMap.tsx
  lib/                      supabase.ts, match.ts, ui.ts, waste.ts
  public/                   App icons
ml-api/                     Early self-hosted detection prototype (not used by the live app)
```

## Run it locally

You need Node.js 20 or newer, a free [Supabase](https://supabase.com) project, and a Gemini API key from [Google AI Studio](https://aistudio.google.com).

### 1. Database

In the Supabase SQL Editor, run:

```sql
create table receivers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text,
  accepts text[] not null,
  lat double precision not null,
  lng double precision not null,
  source text not null default 'demo' check (source in ('osm','demo'))
);

create table listings (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  action text not null,
  tip text,
  lat double precision,
  lng double precision,
  status text not null default 'listed'
    check (status in ('listed','requested','approved','picked_up','recovered')),
  created_at timestamptz default now()
);

create table requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references listings(id) on delete cascade,
  receiver_id uuid references receivers(id),
  status text not null default 'requested',
  created_at timestamptz default now()
);

alter table receivers enable row level security;
alter table listings  enable row level security;
alter table requests  enable row level security;

create policy "read receivers" on receivers for select using (true);
create policy "read listings"   on listings for select using (true);
create policy "insert listings" on listings for insert with check (true);
create policy "update listings" on listings for update using (true);
create policy "read requests"   on requests for select using (true);
create policy "insert requests" on requests for insert with check (true);
create policy "update requests" on requests for update using (true);
```

Then add demo receivers around any public landmark. The coordinates below are an example, so use the same numbers for `NEXT_PUBLIC_DEFAULT_LAT` and `NEXT_PUBLIC_DEFAULT_LNG`:

```sql
with c as (select 12.9716::float8 as lat, 77.5946::float8 as lng)
insert into receivers (name, type, accepts, lat, lng, source)
select v.name, v.type, v.accepts, c.lat + v.dlat, c.lng + v.dlng, 'demo'
from c, (values
  ('Green Loop Scrap Traders', 'scrap dealer', array['plastic','metal','glass','cardboard','paper'], 0.010, 0.012),
  ('Community Art Studio', 'art studio', array['plastic','metal','glass','cardboard','paper'], -0.015, 0.008),
  ('Eco Club, City School', 'school', array['plastic','cardboard','paper'], 0.022, -0.010),
  ('Hope Foundation', 'NGO', array['plastic','metal'], -0.008, -0.020),
  ('Urban Farm Collective', 'farm', array['organic'], 0.030, 0.015),
  ('Neighbourhood Compost Co-op', 'compost', array['organic'], -0.025, -0.012),
  ('Glass Works Recyclers', 'recycler', array['glass','metal'], 0.005, 0.030),
  ('E-Waste Drop-off Point', 'recycler', array['e_waste'], 0.014, 0.006)
) as v(name, type, accepts, dlat, dlng);
```

### 2. Environment variables

Create `web/.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_DEFAULT_LAT=12.9716
NEXT_PUBLIC_DEFAULT_LNG=77.5946
GEMINI_API_KEY=your-gemini-key
# optional, model names change over time:
# GEMINI_MODEL=gemini-3.5-flash-lite
```

| Variable | Used by | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser | Project URL from Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser | Publishable key only. Never use the secret key here |
| `NEXT_PUBLIC_DEFAULT_LAT`, `NEXT_PUBLIC_DEFAULT_LNG` | browser | The fixed demo location. No real GPS is read |
| `GEMINI_API_KEY` | server only | Never prefix it with `NEXT_PUBLIC_` |
| `GEMINI_MODEL` | server only | Optional. Default is `gemini-3.5-flash-lite` |

### 3. Run

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. For a production check, run `npm run build`.

## Deploy to Vercel

```bash
cd web
npx vercel link
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel env add NEXT_PUBLIC_DEFAULT_LAT production
npx vercel env add NEXT_PUBLIC_DEFAULT_LNG production
npx vercel env add GEMINI_API_KEY production
npx vercel --prod
```

`NEXT_PUBLIC_` values are baked in at build time, so redeploy after changing any of them. Vercel rejects request bodies over 4.5 MB by default, which is why the browser shrinks photos before upload.

## Limitations

This is a hackathon prototype. Be aware of what is real and what is not:

- **Receivers are seeded demo data** (labelled "demo data" in the app). No real organisation has signed up.
- **Location is a fixed demo point.** No GPS is read, and there are no user accounts.
- **Access rules are wide open.** Anyone with the site can read and write the tables, and anyone can act as any receiver. Real sign-in and row-level rules are the first thing a production version needs.
- **Impact numbers are illustrative placeholders,** not measured or sourced emission factors.
- **Detection depends on one external API.** If Gemini is down, rate-limited or the key runs out, detection fails and there is no fallback. Photos are sent to Google.
- **Quality is informal.** Boxes looked accurate on our test photos, but we have not measured accuracy on a labelled dataset.
- **No decline, cancel, expiry or notifications.** The Track and Receiver pages refresh every 8 seconds.

## What's next

- Receiver sign-in, row-level security, decline and request expiry, pickup contact details.
- Cited weight and emission factors, and a measured accuracy table on a labelled photo set.
- Contamination awareness (clean versus soiled) so advice can change, for example greasy cardboard goes to compost.
- A small detector of our own, trained on box-labelled data, so detection runs without a per-photo cost and photos can stay on the device.
- Real receiver onboarding, starting with scrap dealers who already buy recyclables.

## History and credits

- **Team:** [@noirithm](https://github.com/noirithm) and [@amaci0017](https://github.com/amaci0017).
- **Early prototype (`ml-api/`).** We first built a self-hosted detector. A pretrained open-source classifier, [HrutikAdsare/waste-detection-yolov8](https://huggingface.co/HrutikAdsare/waste-detection-yolov8) (MIT license), returned one whole-image box per photo, because it was trained on one-object photos. We tried a two-stage pipeline (an open-vocabulary YOLO-World detector finding boxes, then the classifier labelling each crop). It was hard to host and less accurate, so the deployed app uses Gemini for detection. The class-to-advice rules in the app originate from this prototype.
- **Detection in the live app:** Google Gemini vision API.
- **Map data:** OpenStreetMap contributors.
