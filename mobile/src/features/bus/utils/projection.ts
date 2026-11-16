/**
 * Equirectangular coordinate projection and path generation for bus route mapping.
 */

export interface GeoPoint {
  latitude: number | null;
  longitude: number | null;
}

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface ProjectionOptions {
  width: number;
  height: number;
  padding?: number;
}

/**
 * Projects an array of latitude/longitude coordinates to 2D SVG canvas points
 * using an aspect-ratio-preserving equirectangular projection.
 */
export function projectCoordinates(
  points: GeoPoint[],
  options: ProjectionOptions
): ProjectedPoint[] {
  const { width, height, padding = 24 } = options;

  if (points.length === 0) {
    return [];
  }

  // Filter valid coordinates
  const valid = points.filter(
    (p): p is { latitude: number; longitude: number } =>
      p.latitude !== null &&
      p.longitude !== null &&
      !isNaN(p.latitude) &&
      !isNaN(p.longitude)
  );

  if (valid.length === 0) {
    return points.map(() => ({ x: width / 2, y: height / 2 }));
  }

  // If only 1 valid point or all points identical
  let minLat = valid[0].latitude;
  let maxLat = valid[0].latitude;
  let minLng = valid[0].longitude;
  let maxLng = valid[0].longitude;

  for (const p of valid) {
    if (p.latitude < minLat) minLat = p.latitude;
    if (p.latitude > maxLat) maxLat = p.latitude;
    if (p.longitude < minLng) minLng = p.longitude;
    if (p.longitude > maxLng) maxLng = p.longitude;
  }

  const midLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const cosLat = Math.cos(midLatRad);

  // Compute raw equirectangular coordinates
  // (longitude scaled by cos(midLat), latitude inverted because SVG y goes downwards)
  const rawPoints = valid.map((p) => ({
    rawX: (p.longitude - minLng) * cosLat,
    rawY: maxLat - p.latitude,
  }));

  let minRawX = rawPoints[0].rawX;
  let maxRawX = rawPoints[0].rawX;
  let minRawY = rawPoints[0].rawY;
  let maxRawY = rawPoints[0].rawY;

  for (const r of rawPoints) {
    if (r.rawX < minRawX) minRawX = r.rawX;
    if (r.rawX > maxRawX) maxRawX = r.rawX;
    if (r.rawY < minRawY) minRawY = r.rawY;
    if (r.rawY > maxRawY) maxRawY = r.rawY;
  }

  const rangeX = maxRawX - minRawX;
  const rangeY = maxRawY - minRawY;

  const availWidth = Math.max(10, width - 2 * padding);
  const availHeight = Math.max(10, height - 2 * padding);

  if (rangeX === 0 && rangeY === 0) {
    return points.map(() => ({ x: width / 2, y: height / 2 }));
  }

  // Calculate uniform scale preserving aspect ratio
  const scaleX = rangeX > 0 ? availWidth / rangeX : Infinity;
  const scaleY = rangeY > 0 ? availHeight / rangeY : Infinity;
  const scale = Math.min(scaleX, scaleY);

  const drawnWidth = rangeX * (scale === Infinity ? 1 : scale);
  const drawnHeight = rangeY * (scale === Infinity ? 1 : scale);

  const offsetX = padding + (availWidth - drawnWidth) / 2;
  const offsetY = padding + (availHeight - drawnHeight) / 2;

  let validIndex = 0;
  return points.map((p) => {
    if (
      p.latitude === null ||
      p.longitude === null ||
      isNaN(p.latitude) ||
      isNaN(p.longitude)
    ) {
      return { x: width / 2, y: height / 2 };
    }
    const raw = rawPoints[validIndex++];
    return {
      x: Math.round(offsetX + (raw.rawX - minRawX) * (scale === Infinity ? 0 : scale)),
      y: Math.round(offsetY + (raw.rawY - minRawY) * (scale === Infinity ? 0 : scale)),
    };
  });
}

/**
 * Creates a smooth SVG path description through ordered 2D points.
 */
export function buildSmoothRoutePath(points: ProjectedPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const midX = Math.round((current.x + next.x) / 2);
    const midY = Math.round((current.y + next.y) / 2);

    if (i === 0) {
      path += ` Q ${current.x} ${current.y}, ${midX} ${midY}`;
    } else {
      path += ` T ${midX} ${midY}`;
    }
  }

  const last = points[points.length - 1];
  path += ` L ${last.x} ${last.y}`;

  return path;
}
