/**
 * Calculates the Haversine distance between two sets of coordinates in kilometers.
 */
export function getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in km
  
  return distance;
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Adds an approximate random offset (about 1-2km) to lat/lng for privacy.
 * ~0.01 degrees is roughly 1.1km
 */
export function applyPrivacyOffset(lat: number, lng: number): { lat: number; lng: number } {
  const offsetLat = (Math.random() - 0.5) * 0.02; // -0.01 to +0.01 degrees
  const offsetLng = (Math.random() - 0.5) * 0.02; // -0.01 to +0.01 degrees
  return {
    lat: lat + offsetLat,
    lng: lng + offsetLng
  };
}
