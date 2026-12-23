/** Google Maps link for a chamber: the saved link, else coordinates, else the address. */
export function chamberMapUrl(c: {
  map_link?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  address_line?: string | null;
}): string | null {
  if (c.map_link) return c.map_link;
  const query = c.latitude && c.longitude ? `${c.latitude},${c.longitude}` : c.address_line && encodeURIComponent(c.address_line);
  return query ? `https://www.google.com/maps/search/?api=1&query=${query}` : null;
}
