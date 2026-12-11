/**
 * Map helpers. The app never reads the device's location: the map only shows job pins
 * and hands routes to Google Maps, which starts from wherever the phone is.
 */

export interface LatLng { lat: number; lng: number }

export const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

let loader: Promise<typeof google.maps> | null = null;
/** Loads the Google Maps JavaScript API once. */
export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error("No Google Maps key configured"));
  if (typeof window !== "undefined" && window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  loader ??= new Promise((resolve, reject) => {
    const cb = "__reconMapsReady";
    (window as unknown as Record<string, () => void>)[cb] = () => resolve(window.google.maps);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&v=weekly&callback=${cb}&loading=async`;
    s.async = true;
    s.onerror = () => { loader = null; reject(new Error("Couldn't load Google Maps")); };
    document.head.appendChild(s);
  });
  return loader;
}

/** Address → coordinates with Google's Geocoding service (requires the Geocoding API on the key). */
export async function geocode(address: string): Promise<LatLng> {
  const maps = await loadGoogleMaps();
  const { results } = await new maps.Geocoder().geocode({ address, region: "us", componentRestrictions: { country: "US" } });
  const loc = results[0]?.geometry.location;
  if (!loc) throw new Error("Address not found — drag the pin into place instead");
  return { lat: loc.lat(), lng: loc.lng() };
}

const place = (p: { address: string; lat?: number; lng?: number }) =>
  p.address.trim() ? p.address.trim() : `${p.lat},${p.lng}`;

/** Single-stop directions link. */
export const googleDirections = (address: string, ll?: Partial<LatLng>) =>
  `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(place({ address, lat: ll?.lat, lng: ll?.lng }))}`;
export const appleDirections = (address: string, ll?: Partial<LatLng>) =>
  `https://maps.apple.com/?daddr=${encodeURIComponent(place({ address, lat: ll?.lat, lng: ll?.lng }))}`;

/** Google Maps allows up to 9 stops in between plus the final destination. */
export const MAX_ROUTE_STOPS = 10;

/**
 * Multi-stop route that opens in Google Maps (app on phones). No origin is given,
 * so Google Maps starts from the phone's current position on its own.
 */
export function googleRoute(stops: { address: string; lat?: number; lng?: number }[]) {
  if (!stops.length) return "";
  const list = stops.slice(0, MAX_ROUTE_STOPS).map(place);
  const dest = list[list.length - 1];
  const via = list.slice(0, -1);
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(dest)}` +
    (via.length ? `&waypoints=${encodeURIComponent(via.join("|"))}` : "");
}

/** Reorders stops to roughly minimise driving distance, keeping the first stop first (nearest-neighbour). */
export function shortestOrder<T extends { lat?: number; lng?: number }>(stops: T[], dist: (a: LatLng, b: LatLng) => number): T[] {
  const placed = stops.filter((s) => s.lat != null && s.lng != null);
  const unplaced = stops.filter((s) => s.lat == null || s.lng == null);
  if (placed.length < 3) return stops;
  const out = [placed[0]];
  const rest = placed.slice(1);
  while (rest.length) {
    const cur = out[out.length - 1] as LatLng & T;
    let bi = 0;
    for (let i = 1; i < rest.length; i++) {
      if (dist(cur, rest[i] as LatLng & T) < dist(cur, rest[bi] as LatLng & T)) bi = i;
    }
    out.push(rest.splice(bi, 1)[0]);
  }
  return [...out, ...unplaced];
}
