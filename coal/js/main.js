// US coal production by county. The map itself lives in src/county-map.js.

import { startCountyMap } from '../../src/county-map.js';

const unit = 'short tons';
const mineTypes = [
  { id: 'total',       column: 'coal',        label: 'COAL (TOTAL)',   unit, color: '#3D3D3D', darkColor: '#D4A868' },
  { id: 'surface',     column: 'surface',     label: 'SURFACE MINING', unit, color: '#7A5C2E', darkColor: '#C8A850' },
  { id: 'underground', column: 'underground', label: 'UNDERGROUND',    unit, color: '#3A4A6A', darkColor: '#7090C8' },
];

startCountyMap({
  state: { resource: 'total', startYear: 2001, endYear: 2024 },
  years: d3.range(2001, 2025),
  selects: { resource: mineTypes },
  load: () => d3.csv('data/production.csv'),
  series: state => mineTypes.find(r => r.id === state.resource),

  // Square root is the standard for proportional symbols: major producers
  // tower over minor ones without hiding them.
  barScale: max => d3.scaleSqrt().domain([0, max]).range([0, 80]),
  scaleLabel: 'square root',
  unitWidth: 10,
  darkOutline: true,
});
