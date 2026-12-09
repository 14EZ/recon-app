/** Location helpers. Location is only requested when the user taps a location feature. */

export interface LatLng { lat: number; lng: number }

export function getPosition(): Promise<LatLng> {
  return new Promise((res, rej) => {
    if (!("geolocation" in navigator)) return rej(new Error("Location isn't available on this device"));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => rej(new Error(e.code === 1 ? "Location permission was denied" : "Couldn't get your location")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  });
}

/**
 * Look up coordinates for a US address with OpenStreetMap's Nominatim service.
 * Only called when the user explicitly taps "Find on map" (the address is sent to OpenStreetMap).
 */
export async function geocode(address: string): Promise<LatLng> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(address)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Address lookup failed — try again later");
  const data = (await res.json()) as { lat: string; lon: string }[];
  if (!data.length) throw new Error("Address not found — drop a pin on the map instead");
  return { lat: Number(data[0].lat), lng: Number(data[0].lon) };
}

export const googleDirections = (address: string, ll?: Partial<LatLng>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ll?.lat != null ? `${ll.lat},${ll.lng}` : address)}`;
export const appleDirections = (address: string, ll?: Partial<LatLng>) =>
  `https://maps.apple.com/?daddr=${encodeURIComponent(ll?.lat != null ? `${ll.lat},${ll.lng}` : address)}`;
