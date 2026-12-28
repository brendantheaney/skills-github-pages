// US staple crop production and yields by county. The map itself lives in
// src/county-map.js.

import { startCountyMap } from '../../src/county-map.js';

const bushels = { prod: 'BU', yield: 'BU/ACRE' };
const crops = [
  { id: 'corn',     label: 'CORN',     color: '#B89030', darkColor: '#D4AA40', units: bushels },
  { id: 'soybeans', label: 'SOYBEANS', color: '#5A7E45', darkColor: '#7AB85E', units: bushels },
  { id: 'wheat',    label: 'WHEAT',    color: '#A8844A', darkColor: '#C8A860', units: bushels },
  { id: 'cotton',   label: 'COTTON',   color: '#6090A0', darkColor: '#80B4C8', units: { prod: '480-LB BALES', yield: 'LB/ACRE' } },
  { id: 'sorghum',  label: 'SORGHUM',  color: '#904035', darkColor: '#C05A4A', units: bushels },
  { id: 'barley',   label: 'BARLEY',   color: '#887048', darkColor: '#A88E60', units: bushels },
  { id: 'oats',     label: 'OATS',     color: '#706020', darkColor: '#988035', units: bushels },
  { id: 'rice',     label: 'RICE',     color: '#3A7855', darkColor: '#4EA876', units: { prod: 'CWT', yield: 'LB/ACRE' } },
];
const metrics = [
  { id: 'prod',  label: 'PRODUCTION' },
  { id: 'yield', label: 'YIELD' },
];

let stateTotals; // state code -> row, with the same columns as the county data

startCountyMap({
  state: { crop: 'corn', metric: 'prod', startYear: 1997, endYear: 2023 },
  years: d3.range(1997, 2024),
  selects: { crop: crops, metric: metrics },

  async load() {
    const [counties, states] = await Promise.all([
      d3.csv('data/yields.csv'),
      d3.csv('data/state-totals.csv'),
    ]);
    stateTotals = new Map(states.map(row => [row.state, row]));
    return counties;
  },

  series(state) {
    const crop = crops.find(c => c.id === state.crop);
    const metric = metrics.find(m => m.id === state.metric);
    return {
      column: `${crop.id}_${metric.id}`,
      label: `${crop.label}  —  ${metric.label}`,
      legendLabel: `${crop.label} ${metric.label}`,
      unit: crop.units[metric.id],
      color: crop.color,
      darkColor: crop.darkColor,
    };
  },

  // Square root is the standard for proportional symbols: major producers
  // tower over minor ones without hiding them.
  barScale: max => d3.scaleSqrt().domain([0, max]).range([0, 22]),
  scaleLabel: 'square root',
  unitWidth: 10,

  // For production, show the state total and this county's share of it, which
  // makes gaps from suppressed county data visible.
  tooltipExtra(row, series, state, endValue) {
    if (state.metric !== 'prod') return [];
    const total = +stateTotals.get(row.state)?.[`${series.column}${state.endYear}`] || 0;
    if (total <= 0) return [];
    return [
      '',
      `  ${row.state} ${state.endYear} total: ${d3.format('.3~s')(total)} ${series.unit}`,
      `  County share: ${((endValue / total) * 100).toFixed(1)}%`,
    ];
  },
});
