/** The journey west and north. Coordinates are real; dates follow the plan and the sources in CREDITS.md. */
export type Stop = 'steppe' | 'sicily' | 'marseille' | 'gascony' | 'dorset';
export const STOPS: readonly { id: Stop; lon: number; lat: number }[] = [
  { id: 'steppe', lon: 35.4, lat: 45.0 },
  { id: 'sicily', lon: 15.55, lat: 38.19 },
  { id: 'marseille', lon: 5.37, lat: 43.3 },
  { id: 'gascony', lon: -0.58, lat: 44.84 },
  { id: 'dorset', lon: -2.45, lat: 50.61 },
];
/** Sea lanes between the stops, as [lon, lat] points, so the ship never crosses land. */
export const LANES: readonly (readonly [number, number])[][] = [
  [[60, 44], [48, 46], [35.4, 45.0]],
  [[35.4, 45.0], [33, 43.4], [29.3, 41.4], [28.2, 40.7], [26.2, 40.0], [25, 38.4], [23.8, 36.3], [21, 36.4], [17.5, 37.4], [15.55, 38.19]],
  [[15.55, 38.19], [14.5, 39.2], [11, 40.6], [9.4, 41.35], [7.4, 42.4], [5.37, 43.3]],
  [[5.37, 43.3], [4, 41.6], [0.8, 39.2], [-1, 36.9], [-5.6, 35.95], [-9.4, 36.6], [-10, 39], [-9.8, 43.6], [-5, 44.4], [-1.6, 45.5], [-0.58, 44.84]],
  [[-0.58, 44.84], [-1.6, 45.6], [-4.2, 47.2], [-5.7, 48.6], [-4, 49.6], [-2.45, 50.61]],
];
export const MAP = { west: -13, east: 48, south: 30, north: 58 } as const;
const y = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
/** Mercator position on a map of the given width. Height follows from mapHeight. */
export function place(lon: number, lat: number, width: number): [number, number] {
  const k = width / ((MAP.east - MAP.west) * (Math.PI / 180));
  return [((lon - MAP.west) / (MAP.east - MAP.west)) * width, (y(MAP.north) - y(lat)) * k];
}
export const mapHeight = (width: number): number => place(MAP.west, MAP.south, width)[1];
