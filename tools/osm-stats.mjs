import fs from 'node:fs';
for (const k of ['niseko','rusutsu','teine']) {
  const E = JSON.parse(fs.readFileSync(`assets-src/geo/osm-${k}.json`)).elements;
  const P = E.filter(e => e.tags?.['piste:type']), A = E.filter(e => e.tags?.aerialway && e.type === 'way');
  console.log('=====', k, 'pistes', P.length, 'aerialways', A.length, 'buildings', E.filter(e => e.tags?.building).length, 'highways', E.filter(e => e.tags?.highway).length, 'wood', E.filter(e => e.tags?.natural === 'wood' || e.tags?.landuse === 'forest').length);
  const len = g => { let s = 0; for (let i = 1; i < (g?.length ?? 0); i++) s += Math.hypot((g[i].lat - g[i-1].lat) * 111132, (g[i].lon - g[i-1].lon) * 81600); return Math.round(s); };
  for (const p of P) { const t = p.tags, g = p.geometry, cl = g && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon; console.log(p.type[0], p.id, t['piste:type'], t['piste:difficulty'] ?? '-', t['piste:lit'] ?? t.lit ?? '', t['piste:grooming'] ?? '', cl ? 'AREA' : 'line', len(g), '|', t.name ?? t['piste:name'] ?? '', '|', t['name:en'] ?? '', '|', t.ref ?? t['piste:ref'] ?? ''); }
  console.log('--lifts'); for (const p of A) console.log(p.id, p.tags.aerialway, len(p.geometry), p.tags.name ?? '', '|', p.tags['name:en'] ?? '', p.tags['aerialway:occupancy'] ?? '', p.tags['aerialway:capacity'] ?? '');
}
