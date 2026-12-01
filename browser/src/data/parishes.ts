export interface Parish {
  id: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  shepherd: string;
  phone: string;
  founded: string;
  feast: string;
  schedule: { day: string; hours: string }[];
}

/** No demo parishes: the map and pickers use the real directory (services/parishes). */
export const parishes: Parish[] = [];

export const getParish = (id: string) => parishes.find((p) => p.id === id);

/** Distance à vol d'oiseau (km). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
