// US oil and gas production by county. The map itself lives in src/county-map.js.

import { startCountyMap } from '../../src/county-map.js';

const resources = [
  { id: 'oil', column: 'oil', label: 'CRUDE OIL',   unit: 'bbl' },
  { id: 'gas', column: 'gas', label: 'NATURAL GAS', unit: 'MCF' },
];

startCountyMap({
  state: { resource: 'oil', startYear: 1980, endYear: 2020 },
  years: d3.range(1970, 2021),
  selects: { resource: resources },
  load: () => d3.csv('data/production.csv'),
  series: state => resources.find(r => r.id === state.resource),

  // The constant is relative to the maximum, so heights (out of 80) are roughly:
  // 0.1% of max → 22, 1% → 32, 10% → 47, 100% → 80. That keeps small producers
  // visible across the data's full eight orders of magnitude.
  barScale: max => d3.scaleSymlog().domain([0, max]).range([0, 80]).constant(Math.max(1, max / 100000)),
  scaleLabel: 'logarithmic (symlog)',
  unitWidth: 6,
});
