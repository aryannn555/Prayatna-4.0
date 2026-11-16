import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  projectCoordinates,
  buildSmoothRoutePath,
  type GeoPoint,
} from '../utils/projection';

describe('Bus Route Equirectangular Projection', () => {
  const options = {
    width: 300,
    height: 200,
    padding: 20,
  };

  it('handles empty input cleanly', () => {
    const res = projectCoordinates([], options);
    assert.deepStrictEqual(res, []);
  });

  it('centers a single point in the canvas', () => {
    const points: GeoPoint[] = [{ latitude: 22.7196, longitude: 75.8577 }];
    const res = projectCoordinates(points, options);
    assert.strictEqual(res.length, 1);
    assert.strictEqual(res[0].x, 150);
    assert.strictEqual(res[0].y, 100);
  });

  it('centers multiple identical points', () => {
    const points: GeoPoint[] = [
      { latitude: 22.7196, longitude: 75.8577 },
      { latitude: 22.7196, longitude: 75.8577 },
    ];
    const res = projectCoordinates(points, options);
    assert.strictEqual(res.length, 2);
    assert.strictEqual(res[0].x, 150);
    assert.strictEqual(res[0].y, 100);
    assert.strictEqual(res[1].x, 150);
    assert.strictEqual(res[1].y, 100);
  });

  it('keeps all projected coordinates strictly within padding bounds', () => {
    const stops: GeoPoint[] = [
      { latitude: 22.7196, longitude: 75.8577 }, // Rajwada
      { latitude: 22.7244, longitude: 75.8839 }, // Palasia
      { latitude: 22.7533, longitude: 75.8937 }, // Vijay Nagar
      { latitude: 22.7915, longitude: 75.9282 }, // AITR Campus
    ];

    const res = projectCoordinates(stops, options);
    assert.strictEqual(res.length, 4);

    for (const p of res) {
      assert.ok(p.x >= options.padding - 1, `x=${p.x} should be >= ${options.padding}`);
      assert.ok(
        p.x <= options.width - options.padding + 1,
        `x=${p.x} should be <= ${options.width - options.padding}`
      );
      assert.ok(p.y >= options.padding - 1, `y=${p.y} should be >= ${options.padding}`);
      assert.ok(
        p.y <= options.height - options.padding + 1,
        `y=${p.y} should be <= ${options.height - options.padding}`
      );
    }
  });

  it('inverts latitude so northern stop has lower SVG y (top of screen)', () => {
    const southStop: GeoPoint = { latitude: 22.7000, longitude: 75.8500 };
    const northStop: GeoPoint = { latitude: 22.8000, longitude: 75.8500 };

    const res = projectCoordinates([southStop, northStop], options);
    // Northern stop must be closer to top (lower y)
    assert.ok(res[1].y < res[0].y, 'North stop y should be less than South stop y');
  });

  it('projects eastern longitude with higher SVG x (right of screen)', () => {
    const westStop: GeoPoint = { latitude: 22.7000, longitude: 75.8000 };
    const eastStop: GeoPoint = { latitude: 22.7000, longitude: 75.9000 };

    const res = projectCoordinates([westStop, eastStop], options);
    assert.ok(res[1].x > res[0].x, 'East stop x should be greater than West stop x');
  });

  it('builds a smooth SVG path description', () => {
    const path = buildSmoothRoutePath([
      { x: 20, y: 180 },
      { x: 100, y: 120 },
      { x: 280, y: 30 },
    ]);
    assert.ok(path.startsWith('M 20 180'));
    assert.ok(path.includes('Q'));
    assert.ok(path.endsWith('280 30'));
  });
});
