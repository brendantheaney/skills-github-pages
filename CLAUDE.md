# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a static GitHub Pages personal portfolio site (`brendanheaney.com`) built on [The Monospace Web](https://github.com/owickstrom/the-monospace-web) CSS framework. It hosts statistics education content, interactive economic models, and data visualization tools.

## Development

There is no build step: edit the files and push to `main` to publish.

**Local dev server** (must be served over HTTP — ES modules and CSV loading won't work from `file://`):
```
python3 -m http.server      # from repo root, then open http://localhost:8000/oilgas/
```

## Architecture

### Site Structure

- `index.html` — homepage
- `reading.html` — books, shows and films, listed as "author – title"
- `Normal.html`, `NegHyperGeo.html` — statistics explainers
- `solowswan.html`, `FeldmanMahalanobis.html` — economic model simulators (Chart.js)
- `oilgas/`, `coal/`, `farmyields/` — US county map tools (D3)
- `christmas/` — shared Christmas list (Firebase)
- `src/` — styles and scripts shared by the pages above
- `data/counties-10m.json` — map geometry shared by the county map tools

### Shared Styles and Scripts (`src/`)

| File | Used by | Responsibility |
|------|---------|----------------|
| `index.css` | every page except `solowswan.html` | CSS reset plus the Monospace Web framework |
| `nouveau.css` | every page | Art Nouveau header table, gold bullets and the side stems |
| `index.js` | the two statistics pages | Pads images so they stay on the text grid |
| `tooltip.css`, `tooltip.js` | homepage, `reading.html` | Tooltips on terms in running text, with an optional link or photo |
| `county-map.css`, `county-map.js` | county map tools | The map engine (see below) |

`solowswan.html` carries its own inline copy of the framework styles.

The side stems are CSS backgrounds on `body::before` and `body::after`, so a page only needs to link `nouveau.css` to get them. The header curls are inline SVG in each page's header table.

Fonts are linked from each page's `<head>`, not with `@import`, so they download in parallel with the stylesheets.

### Monospace Web Framework

Key CSS variables, defined in `src/index.css`: `--text-color`, `--background-color`, `--font-family`, `--line-height`, `--border-thickness`. The framework provides the `.header` table layout, `.grid` form layout, and monospace typography.

### County Map Tools

`src/county-map.js` draws the map, bars, legend, menus and tooltip. Each tool's `js/main.js` calls `startCountyMap()` with its own data, colours, bar scale and wording; the options are documented at the top of `county-map.js`. See `VISUALIZER_HOWTO.md` for how to add a tool.

### Data Format (CSV)

Each tool's CSV has one row per county, keyed by `geoid` (5-digit FIPS, zero-padded), with `state` and `county` columns. Value columns follow the pattern `{column}{year}` (e.g., `oil1985`, `corn_prod2010`), where `column` comes from the tool's `series`.

### Map Geometry

`data/counties-10m.json` is us-atlas TopoJSON (pre-projected Albers Equal Area). No D3 projection is needed — use `d3.geoPath()` with no projection argument. County FIPS codes come from `feature.id` (zero-pad to 5 digits).

### Bar Color Convention

`oilgas/` sets no colour, so its bars use `currentColor` (the theme's text colour). `coal/` and `farmyields/` set a `color` and a `darkColor` for each series.
