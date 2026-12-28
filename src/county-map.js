// county-map.js — shared engine for the US county maps in oilgas/, coal/ and
// farmyields/. Each tool's js/main.js calls startCountyMap() with its own data,
// colours and wording. Expects d3 and topojson as globals.
//
// config:
//   state      initial selection, e.g. { resource: 'oil', startYear, endYear }
//   years      years offered in the start/end menus
//   selects    { stateKey: [{ id, label }] }, one per #<stateKey>-select menu
//   load       async () => rows, one per county, keyed by a 5-digit `geoid`
//   series     state => { column, label, legendLabel?, unit, color?, darkColor? };
//              values are read from the columns named `${column}${year}`
//   barScale   max => d3 scale from value to bar height in map units
//   scaleLabel how the legend describes that scale
//   unitWidth  width the unit is padded to in the tooltip
//   darkOutline       outline the bars in dark mode
//   tooltipExtra      (row, series, state, endValue) => extra tooltip lines

const BAR_WIDTH = 2.5;
const BAR_GAP = 0.8;
const MIN_BAR = 2; // any non-zero producer stays visible

const fmt = d3.format('.3~s');
const path = d3.geoPath(); // us-atlas is pre-projected (Albers), so no projection
const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
const byId = id => document.getElementById(id);
const geoidOf = feature => String(feature.id).padStart(5, '0');
const valueOf = (row, series, year) => +row[`${series.column}${year}`] || 0;

export async function startCountyMap(config) {
  try {
    const [rows, topology] = await Promise.all([
      config.load(),
      d3.json(new URL('../data/counties-10m.json', import.meta.url)),
    ]);
    run(config, rows, topology);
  } catch (err) {
    console.error('Failed to initialize map:', err);
    byId('map-container').innerHTML = `<p style="color:red">Error loading map: ${err.message}. Serve this page from a local HTTP server (e.g. <code>npx serve .</code>).</p>`;
  }
}

function run(config, rows, topology) {
  const state = { ...config.state };
  const counties = new Map(rows.map(row => [row.geoid.padStart(5, '0'), row]));

  // Alaska (02) and Hawaii (15) are left off the map
  const features = topojson.feature(topology, topology.objects.counties).features
    .filter(f => !['02', '15'].includes(geoidOf(f).slice(0, 2)));

  const maxValues = new Map();
  function maxOf(series) {
    if (!maxValues.has(series.column)) {
      maxValues.set(series.column, d3.max(counties.values(), row => d3.max(config.years, y => valueOf(row, series, y))));
    }
    return maxValues.get(series.column);
  }

  const tooltip = createTooltip(config, state, counties);
  drawBase(topology, features, tooltip);

  function update() {
    const series = config.series(state);
    drawBars(config, state, series, maxOf(series), features, counties, tooltip);
    drawLegend(config, state, series, maxOf(series));
  }
  update();

  initControls(config, state, update);
  darkMode.addEventListener('change', update);
}

// ---- Map ----

function drawBase(topology, features, tooltip) {
  const svg = d3.select('#map-svg');

  const paths = d3.select('#counties-layer').selectAll('path.county-path')
    .data(features)
    .join('path')
    .attr('class', 'county-path')
    .attr('d', path);
  tooltip.attach(paths, geoidOf);

  // State borders are the edges two states share; the nation outline is the rest
  const { states } = topology.objects;
  const borders = topojson.mesh(topology, states,
    (a, b) => a !== b && a.id !== '02' && b.id !== '02' && a.id !== '15' && b.id !== '15');
  const outline = topojson.mesh(topology, states,
    (a, b) => a === b && a.id !== '02' && a.id !== '15');
  const layer = d3.select('#states-layer');
  layer.append('path').attr('class', 'state-border').attr('d', path(borders));
  layer.append('path').attr('class', 'nation-border').attr('d', path(outline));

  const zoom = d3.zoom()
    .scaleExtent([1, 12])
    .translateExtent([[0, 0], [975, 610]])
    .on('zoom', e => d3.select('#zoom-group').attr('transform', e.transform));
  svg.call(zoom);
  svg.on('click', tooltip.hide); // tap empty map area to dismiss on mobile
  svg.on('dblclick.zoom', null);
  svg.on('dblclick', () => svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity));
}

function drawBars(config, state, series, max, features, counties, tooltip) {
  const scale = config.barScale(max);
  const barHeight = value => (value > 0 ? Math.max(MIN_BAR, scale(value)) : 0);
  const color = (darkMode.matches ? series.darkColor : series.color) ?? 'currentColor';

  const layer = d3.select('#bars-layer');
  layer.selectAll('*').remove();

  for (const feature of features) {
    const geoid = geoidOf(feature);
    const row = counties.get(geoid);
    if (!row) continue;

    const start = barHeight(valueOf(row, series, state.startYear));
    const end = barHeight(valueOf(row, series, state.endYear));
    if (!start && !end) continue;

    feature.centroid ??= path.centroid(feature);
    const [cx, cy] = feature.centroid;
    if (isNaN(cx) || isNaN(cy)) continue;

    const group = layer.append('g').attr('class', 'county-bar-group');
    const bar = (name, x, height, opacity) => {
      if (!height) return;
      const rect = group.append('rect')
        .attr('class', name)
        .attr('x', x)
        .attr('y', cy - height)
        .attr('width', BAR_WIDTH)
        .attr('height', height)
        .attr('fill', color)
        .attr('opacity', opacity);
      if (config.darkOutline && darkMode.matches) {
        rect.attr('stroke', '#ffffff').attr('stroke-opacity', 0.3).attr('stroke-width', 0.8);
      }
    };
    bar('bar-start', cx - BAR_WIDTH - BAR_GAP / 2, start, 0.55);
    bar('bar-end', cx + BAR_GAP / 2, end, 1);

    tooltip.attach(group, () => geoid);
  }
}

function drawLegend(config, state, series, max) {
  byId('legend-text').textContent = [
    `  ░  = START YEAR (${state.startYear})    [lighter]`,
    `  █  = END YEAR   (${state.endYear})    [solid]`,
    ``,
    `  Max bar = ${fmt(max)} ${series.unit}  (${series.legendLabel ?? series.label})`,
    `  Scale: ${config.scaleLabel}. Each bar = one county.`,
  ].join('\n');
}

// ---- Menus ----

function initControls(config, state, onChange) {
  function fill(select, key, options) {
    select.replaceChildren(...options.map(o => new Option(o.label, o.id, false, o.id === state[key])));
    select.addEventListener('change', () => {
      state[key] = options[select.selectedIndex].id;
      onChange();
    });
  }

  for (const [key, options] of Object.entries(config.selects)) {
    fill(byId(`${key}-select`), key, options);
  }
  const years = config.years.map(year => ({ id: year, label: year }));
  fill(byId('start-year-select'), 'startYear', years);
  fill(byId('end-year-select'), 'endYear', years);
}

// ---- Tooltip ----

function createTooltip(config, state, counties) {
  const el = byId('tooltip');
  const MARGIN = 12;
  const BAR_LENGTH = 16;

  function text(row) {
    const series = config.series(state);
    const start = valueOf(row, series, state.startYear);
    const end = valueOf(row, series, state.endYear);
    const max = Math.max(start, end);
    const line = (year, value) => {
      const bar = max === 0 ? '' : '█'.repeat(Math.round((value / max) * BAR_LENGTH));
      return `  ${year}: ${fmt(value).padStart(8)} ${series.unit.padEnd(config.unitWidth)} ${bar}`;
    };
    return [
      `${row.county}, ${row.state}`,
      '─'.repeat(36),
      series.label,
      line(state.startYear, start),
      line(state.endYear, end),
      ...(config.tooltipExtra?.(row, series, state, end) ?? []),
    ].join('\n');
  }

  function show(event, geoid) {
    const row = counties.get(geoid);
    if (!row) return;
    el.textContent = text(row);
    el.style.display = 'block';
    move(event);
  }

  // Follow the cursor, flipping sides near the right and bottom edges
  function move(event) {
    if (el.style.display === 'none') return;
    const { width, height } = el.getBoundingClientRect();
    let x = event.clientX + MARGIN;
    let y = event.clientY + MARGIN;
    if (x + width > window.innerWidth - MARGIN) x = event.clientX - width - MARGIN;
    if (y + height > window.innerHeight - MARGIN) y = event.clientY - height - MARGIN;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }

  function hide() {
    el.style.display = 'none';
  }

  function attach(selection, geoid) {
    selection
      .on('mouseover', (event, d) => show(event, geoid(d)))
      .on('mousemove', move)
      .on('mouseout', hide)
      .on('click', (event, d) => {
        event.stopPropagation();
        show(event, geoid(d));
      });
  }

  return { attach, hide };
}
