# How to Build a New Data Visualizer

This document explains how the county map tools are built so a future instance can create a similar one. `oilgas/` is the simplest example; `farmyields/` shows every option.

---

## Architecture Overview

The map, bars, legend, menus and tooltip all live in `src/county-map.js`. A tool is a page, its data, and one small script that configures the shared engine. There is no build step.

```
mytool/
  index.html        ← page shell; copy from oilgas/ and change the text and data paths
  js/main.js        ← calls startCountyMap() with this tool's data, colours and wording
  data/mydata.csv   ← wide CSV keyed by geoid (5-digit FIPS, zero-padded)

src/county-map.js   ← shared engine; its options are documented at the top of the file
src/county-map.css  ← shared map, bar and tooltip styles
data/counties-10m.json  ← shared us-atlas TopoJSON
```

Each key in `selects` needs a matching menu in the page: `selects: { crop }` fills `<select id="crop-select">`.

Keep the `preload` links in `<head>` in step with the files the tool loads; they let the data download while the scripts are still loading.

Add a `<li>` link to the "Other Materials" list in the root `index.html`.

---

## Key Differences: farmyields vs. oilgas

| | oilgas | farmyields |
|---|---|---|
| State shape | `{ resource, startYear, endYear }` | `{ crop, metric, startYear, endYear }` |
| Bar color | `currentColor` (CSS theme) | per crop, light and dark |
| CSV column | `{column}{year}` e.g. `oil1985` | `{cropId}_{metricId}{year}` e.g. `corn_prod1997` |
| Scale | symlog | square root |
| Extra data | none | `state-totals.csv` for the state share in the tooltip |

---

## CSV Format

`yields.csv` is wide-format, one row per county:

```
geoid,state,county,corn_prod1997,corn_prod1998,...,rice_yield2023
01001,AL,Autauga County,0,0,...,0
```

- `geoid`: 5-digit FIPS, zero-padded (e.g. `06037` for Los Angeles)
- Column naming: `{cropId}_{metricId}{year}` — no spaces, lowercase
- Suppressed NASS values (`(D)`, `(S)`, `(Z)`, etc.) → `0.0`

`state-totals.csv` has the same column names, keyed by 2-letter state alpha code instead of geoid.

---

## Fetch Script (`scripts/fetch_nass.py`)

Stdlib-only (no pip). Uses a JSON resume cache so interrupted runs restart from where they left off.

**Key NASS API quirks discovered — read this before writing a new fetcher:**

### 1. Wheat (and any crop with class subdivisions): ALL CLASSES dedup

NASS publishes both class-specific rows (`WINTER`, `SPRING`, `DURUM`) **and** an `ALL CLASSES` aggregate in the same response. Naively summing all records produces ~2.8× overcount.

**Fix (applied to both county and state fetches):** after collecting records for a geoid/state-year, check if any record has `class_desc == "ALL CLASSES"`. If yes, use only that value. If no, sum the class-specific production values (or take the max for yield).

This also applies at state level for crops like rice (LONG GRAIN / MEDIUM GRAIN / SHORT GRAIN + ALL CLASSES).

### 2. State-level records mix commodity types and units

A single state-level NASS request for `CORN / PRODUCTION` returns grain (BU), silage (TONS), dollar value ($), and traditional corn (LB) records — all with the same `(state, year)` key. If you just keep the last record per key, you'll often land on silage or dollars.

**Fix:** define an expected `unit_desc` per crop×metric and filter records after fetching:

```python
CROPS = [
    {"id": "corn",     "commodity_desc": "CORN",     "units": {"prod": "BU",           "yield": "BU / ACRE"}},
    {"id": "cotton",   "commodity_desc": "COTTON",   "units": {"prod": "480 LB BALES", "yield": "LB / ACRE"}},
    {"id": "rice",     "commodity_desc": "RICE",     "units": {"prod": "CWT",          "yield": "LB / ACRE"}},
    # ...
]

expected_unit = crop["units"][metric["id"]]
records = [r for r in all_records if r.get("unit_desc", "").strip() == expected_unit]
```

Do not add `unit_desc` to the API query params — NASS returns HTTP 400 for some year/filter combinations when unit_desc is specified, even when data exists.

### 3. HTTP 400 from NASS means "no records" (sometimes)

NASS returns HTTP 400 instead of an empty JSON response for some filter combinations. Catch `urllib.error.HTTPError` with `exc.code == 400` and return `[]` immediately (no retry).

### 4. County data: fetch one year at a time

County-level requests with all 27 years would exceed 50,000 records and return HTTP 413. Fetch one year per request. State-level data is small enough (~1,350 records per crop×metric) to fetch all years at once using `year__GE` / `year__LE` params.

---

## Choosing a Bar Scale

Square root is the cartographic standard for proportional symbols. Bar *area* scales linearly with value; bar *height* scales as sqrt. This makes major producers visually dominant without making tiny producers invisible. The symlog scale (used in oilgas) is more aggressive: it compresses the range so much that a 1%-of-max county appears far closer in height to the maximum, making it hard to distinguish major from minor producers. The engine draws any non-zero value at least 2 units tall so it stays visible.

Counties with suppressed data show a 0.0% state share even though they do produce. This is a useful signal to the reader that data is missing.

---

## Map Geometry

`data/counties-10m.json` is us-atlas TopoJSON (pre-projected Albers Equal Area). Use `d3.geoPath()` with no projection argument — the coordinates are already in pixel space. County FIPS codes come from `feature.id`; zero-pad to 5 digits with `String(feature.id).padStart(5, '0')`.

State borders: `topojson.mesh(topology, topology.objects.states, (a, b) => a !== b)` (interior edges).
Nation outline: `topojson.mesh(topology, topology.objects.states, (a, b) => a === b)` (exterior edges).

---

## Local Dev

```bash
python3 -m http.server      # from repo root
# open http://localhost:8000/farmyields/
```

ES modules and CSV loading require HTTP — `file://` won't work.
