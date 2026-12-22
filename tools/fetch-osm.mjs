// 从 Overpass 抓取三座雪场的雪道/索道/建筑/道路
import fs from 'node:fs';
const BB = { niseko: [42.825, 140.60, 42.915, 140.745], rusutsu: [42.70, 140.86, 42.79, 140.98], teine: [43.055, 141.15, 43.115, 141.24] };
const EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const only = process.argv[2];
for (const [k, b] of Object.entries(BB)) {
  if (only && only !== k) continue; const bb = b.join(',');
  const q = `[out:json][timeout:120];(way["piste:type"](${bb});relation["piste:type"](${bb});way["aerialway"](${bb});node["aerialway"](${bb});way["building"](${bb});way["highway"](${bb});way["natural"](${bb});way["landuse"](${bb});relation["landuse"](${bb});relation["natural"](${bb});way["leisure"](${bb});node["natural"="peak"](${bb});node["tourism"](${bb});node["amenity"](${bb});way["waterway"](${bb});way["man_made"](${bb});node["man_made"](${bb}););out body geom;`;
  let ok = false;
  for (const e of EP) { try { const r = await fetch(e, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'ski-terrain-fetch/1.0', accept: 'application/json' } }); if (!r.ok) { console.log(k, e, r.status, (await r.text()).slice(0, 200)); continue; } const j = await r.json(); fs.writeFileSync(`assets-src/geo/osm-${k}.json`, JSON.stringify(j)); console.log(k, j.elements.length, 'elements'); ok = true; break; } catch (x) { console.log(k, e, x.message); } }
  if (!ok) console.log('FAILED', k);
}
