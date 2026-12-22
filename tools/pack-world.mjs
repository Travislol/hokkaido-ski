// 世界数据 → assets/w-*.js
import fs from 'node:fs'; fs.mkdirSync('assets', { recursive: true }); for (const k of ['niseko', 'rusutsu', 'teine']) { const s = `(window.__A=window.__A||{})["${k}"]="${fs.readFileSync(`assets-src/world/${k}.bin`).toString('base64')}";\n`; fs.writeFileSync(`assets/w-${k}.js`, s); console.log(k, (s.length / 1e6).toFixed(1) + 'MB'); }
