import { HttpError } from '../lib/errors.js';

export type RouteMode = 'driving' | 'walking' | 'cycling';
export type Stop = { id: string; lat: number; lng: number; updatedAt: Date; sortOrder: number };
export type RouteResult = { distanceMeters: number; durationSeconds: number; encodedPolyline: string };
export type RouteComputer = (stops: Stop[], mode: RouteMode) => Promise<RouteResult>;
const modes = { driving: 'DRIVE', walking: 'WALK', cycling: 'BICYCLE' };

export function googleRouteBody(stops: Pick<Stop, 'lat' | 'lng'>[], mode: RouteMode) {
  const waypoints = stops.map(stop => ({ location: { latLng: { latitude: stop.lat, longitude: stop.lng } } }));
  return { origin: waypoints[0], destination: waypoints.at(-1), intermediates: waypoints.slice(1, -1),
    travelMode: modes[mode], optimizeWaypointOrder: false,
    ...(mode === 'driving' && { routingPreference: 'TRAFFIC_UNAWARE' }),
    polylineEncoding: 'ENCODED_POLYLINE' };
}

/** Kept injectable so automated tests never call a billed Google endpoint. */
export function createGoogleRouteComputer({ key = () => process.env.GOOGLE_MAPS_SERVER_KEY, fetcher = fetch } = {}): RouteComputer {
  return async (stops, mode) => {
    const apiKey = key();
    if (!apiKey) throw new HttpError(503, 'ROUTES_NOT_CONFIGURED', 'Driving routes are not configured on the server.');
    let response;
    let data;
    try {
      response = await fetcher('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline' },
        body: JSON.stringify(googleRouteBody(stops, mode)), signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Upstream request failed');
      data = await response.json();
    } catch { throw new HttpError(502, 'ROUTE_UNAVAILABLE', 'The route could not be calculated. Your saved events and previous route are kept.'); }
    const route = data.routes?.[0];
    if (!route) throw new HttpError(422, 'NO_ROUTE', 'No route was found through these stops.');
    const duration = /^\d+(?:\.\d+)?s$/.test(route.duration) ? Math.ceil(Number(route.duration.slice(0, -1))) : NaN;
    if (!Number.isInteger(route.distanceMeters) || route.distanceMeters < 0 || !Number.isSafeInteger(duration)
      || !route.polyline?.encodedPolyline) throw new HttpError(502, 'ROUTE_UNAVAILABLE', 'The route response was incomplete. Please retry.');
    return { distanceMeters: route.distanceMeters, durationSeconds: duration, encodedPolyline: route.polyline.encodedPolyline };
  };
}
export const computeGoogleRoute = createGoogleRouteComputer();
