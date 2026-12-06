import assert from 'node:assert/strict';
import { test } from 'node:test';

test('chart axis ticks scale from the selected data range', async () => {
  let chart;
  try { chart = await import('./chart.ts'); }
  catch { assert.fail('chart.ts must export chartAxisTicks'); }
  assert.deepEqual(chart.chartAxisTicks(80, 35, 170), [
    { value: 80, y: 35 },
    { value: 60, y: 68.75 },
    { value: 40, y: 102.5 },
    { value: 20, y: 136.25 },
    { value: 0, y: 170 },
  ]);
});

test('chart line uses smooth cubic segments through the data points', async () => {
  let chart;
  try { chart = await import('./chart.ts'); }
  catch { assert.fail('chart.ts must export smoothChartPath'); }
  const path = chart.smoothChartPath([{ x: 0, y: 10 }, { x: 10, y: 0 }, { x: 20, y: 20 }]);
  assert.match(path, /^M 0 10 C /);
  assert.equal((path.match(/\bC\b/g) ?? []).length, 2);
});
