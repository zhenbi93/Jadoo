// Explicit, low-volume Google connectivity checks. No credentials are printed.
// The browser check temporarily uses Vite's usual origin, so stop Vite first.
import { googleMapsLocale, placesLanguage } from '../apps/web/src/lib/googleMaps.js';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { parse } = require('dotenv');
const mode = process.argv[2] ?? 'routes';
const api = parse(readFileSync(new URL('../apps/api/.env', import.meta.url)));
const web = parse(readFileSync(new URL('../apps/web/.env.local', import.meta.url)));

if (mode === 'routes') {
  if (!api.GOOGLE_MAPS_SERVER_KEY) throw new Error('Configure GOOGLE_MAPS_SERVER_KEY first.');
  try {
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': api.GOOGLE_MAPS_SERVER_KEY,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: 41.8902, longitude: 12.4922 } } },
        destination: { location: { latLng: { latitude: 41.8986, longitude: 12.4769 } } },
        travelMode: 'DRIVE',
        optimizeWaypointOrder: false,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    const route = data.routes?.[0];
    const passed = response.ok && Boolean(route?.polyline?.encodedPolyline);
    console.log(JSON.stringify({ check: 'Routes', passed, httpStatus: response.status,
      status: data.error?.status ?? 'OK', reasons: (data.error?.details ?? []).map(d => d.reason).filter(Boolean),
      distanceMeters: route?.distanceMeters, duration: route?.duration }));
    if (!passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Routes check failed: ${error.cause?.code ?? error.name}`);
    process.exitCode = 1;
  }
} else if (mode === 'browser') {
  if (!web.VITE_GOOGLE_MAPS_API_KEY) throw new Error('Configure VITE_GOOGLE_MAPS_API_KEY first.');
  const key = web.VITE_GOOGLE_MAPS_API_KEY;
  const mapId = web.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const html = `<!doctype html><html lang="en"><meta charset="UTF-8"><title>Jadoo Google readiness check</title>
<style>body{font:16px system-ui;max-width:960px;margin:32px auto;padding:0 16px;background:#f5f7fa;color:#13294b}#map{height:420px;border-radius:12px}li{margin:12px 0}</style>
<h1>Jadoo Google readiness check</h1><p>Development diagnostic. One map load and one Places text search.</p>
<ul><li id="maps">Maps: checking…</li><li id="places">Places: checking…</li></ul><div id="map"></div>
<script>
const key=${JSON.stringify(key)};
function report(id,message){document.getElementById(id).textContent=message;}
window.gm_authFailure=()=>report('maps','Maps: FAILED — authentication or key restriction.');
window.startCheck=async()=>{
try{
const {Map}=await google.maps.importLibrary('maps');
const map=new Map(document.getElementById('map'),{center:{lat:41.8902,lng:12.4922},zoom:14,mapId:${JSON.stringify(mapId)}});
const {AdvancedMarkerElement}=await google.maps.importLibrary('marker');
new AdvancedMarkerElement({map,position:{lat:41.8902,lng:12.4922},title:'Colosseum'});
google.maps.event.addListenerOnce(map,'tilesloaded',()=>report('maps','Maps: PASS — tiles and advanced marker loaded.'));
}catch(e){report('maps','Maps: FAILED — '+String(e.message).split(key).join('[redacted]'));}
try{
const {Place}=await google.maps.importLibrary('places');
const {places}=await Place.searchByText({textQuery:'Trevi Fountain, Rome, Italy',language:${JSON.stringify(placesLanguage)},fields:['displayName','location'],maxResultCount:1});
if(!places.length)throw new Error('No search result');
report('places','Places: PASS — '+places[0].displayName);
}catch(e){report('places','Places: FAILED — '+String(e.message).split(key).join('[redacted]'));}
};
const loader=document.createElement('script');loader.async=true;
loader.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&loading=async&language=${googleMapsLocale.language}&region=${googleMapsLocale.region}&v=weekly&callback=startCheck';
loader.onerror=()=>report('maps','Maps: FAILED — script could not load.');document.head.appendChild(loader);
</script></html>`;
  const server = http.createServer((request, response) => {
    if (request.url !== '/') { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(html);
  });
  server.on('error', error => { console.error(`Browser check: ${error.code}`); process.exitCode = 1; });
  server.listen(5173, '127.0.0.1', () => console.log('Open http://127.0.0.1:5173 for Maps + Places checks. Ctrl+C stops this temporary diagnostic.'));
} else {
  console.error(`Usage: node ${fileURLToPath(import.meta.url)} [routes|browser]`);
  process.exitCode = 1;
}
