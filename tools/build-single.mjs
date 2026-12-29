/**
 * Packs the built client into a page for solo play, with the art in a few bundles beside it.
 * Usage: node tools/build-single.mjs <out dir>   -> <out>/threshold.html, <out>/pack/*.bin, <out>/art/** (pictures used by the interface)
 */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out = process.argv[2], d = new URL('../packages/client/dist/', import.meta.url).pathname, a = readdirSync(d + 'assets'), rd = e => a.filter(f => f.endsWith(e)).map(f => readFileSync(`${d}assets/${f}`, 'utf8')).join('\n');
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'pack'), { recursive: true });
const walk = (p, base = '') => readdirSync(p).flatMap(f => (statSync(join(p, f)).isDirectory() ? walk(join(p, f), `${base}${f}/`) : [base + f])), files = walk(d + 'art').filter(f => !f.startsWith('icons/'));
// what the base and the player need comes first; everything else is grouped so that a level pulls in few bundles
const group = f => (/json$/.test(f) ? 'a_core' : /^materials/.test(f) ? 'b_surfaces' : /^characters\/(human|anims|jacket|mask_half|rig_basic|backpack_school|gloves_work|boots_work)/.test(f) ? 'c_player' : /^characters/.test(f) ? 'd_gear' : /^items/.test(f) ? 'e_items' : /^props/.test(f) ? 'f_props' : /^hdri/.test(f) ? 'a_core' : 'g_creatures');
const index = {}, packs = []; let cur = null; const MAX = 3.5e6;
for (const f of files.sort((x, y) => group(x).localeCompare(group(y)) || x.localeCompare(y))) { const b = readFileSync(`${d}art/${f}`); if (!cur || cur.g !== group(f) || cur.n + b.length > MAX) { cur = { g: group(f), n: 16, parts: [Buffer.from('THRESHOLD-PACK1\n')] }; packs.push(cur); } index[f] = [packs.length - 1, cur.n, b.length]; cur.parts.push(b); cur.n += b.length; }
packs.forEach((p, i) => writeFileSync(join(out, 'pack', `${String(i).padStart(2, '0')}.bin`), Buffer.concat(p.parts)));
cpSync(d + 'art/icons', join(out, 'art/icons'), { recursive: true }); mkdirSync(join(out, 'art/materials'), { recursive: true });
const js = rd('.js').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').replace(/\/\/# sourceMappingURL.*$/gm, '');
for (const m of new Set(js.match(/paper_[a-z]+|plaster_clean|hotel_damask|wood_panel|parquet|carpet_office|hotel_carpet|pool_tile|plywood/g))) { try { cpSync(`${d}art/materials/${m}_col.webp`, join(out, 'art/materials', `${m}_col.webp`)); } catch { /* a name that is not a swatch */ } }
const shim = `const IX=${JSON.stringify(index)},P=[],real=window.fetch.bind(window);
const pack=i=>P[i]??=(async()=>{for(let n=0;;n++){try{const r=await real('./pack/'+String(i).padStart(2,'0')+'.bin');if(!r.ok)throw new Error(r.status);return await r.arrayBuffer()}catch(e){if(n>2){P[i]=null;throw e}await new Promise(r=>setTimeout(r,800*(n+1)))}}})();
const T={webp:'image/webp',json:'application/json',glb:'model/gltf-binary'};
window.fetch=async(u,o)=>{const s=typeof u==='string'?u:u.url??String(u),m=/(?:^|\\/)art\\/([^?#]+)/.exec(s);const e=m&&IX[m[1]];if(!e)return m&&!/^icons/.test(m[1])?new Response('',{status:404}):real(u,o);const b=await pack(e[0]);return new Response(b.slice(e[1],e[1]+e[2]),{status:200,headers:{'content-type':T[m[1].split('.').pop()]??'application/octet-stream','content-length':String(e[2])}})};
pack(0);`;
writeFileSync(join(out, 'threshold.html'), `<title>Threshold</title>
<meta name="claude:search" content="Threshold is a first-person survival horror game set in the Backrooms, solo version. Walk through one door, search strange floors for supplies, mark your trail with rope and glowsticks, film what lives there and get back before the door seals. Dim analog camcorder look, with a bunker to dig out, build, wallpaper and power, and masks and suits to wear. Needs a keyboard and mouse.">
<style>
html,body{height:100%;margin:0;background:#0c0b09;color:#d9d3c3;overflow:hidden}
#view{position:fixed;inset:0;width:100%;height:100%;display:block;outline:none}
#ui{position:fixed;inset:0;pointer-events:none}#ui>*{pointer-events:auto}
.no-lock .click-hint{display:none!important}
#touch{position:fixed;inset:auto 16px calc(16px + env(safe-area-inset-bottom,0px));z-index:99;background:#1a1814;border:1px solid #6b624c;padding:12px 16px;font:16px/1.4 system-ui,sans-serif}
${rd('.css')}
</style>
<canvas id="view" tabindex="-1" aria-label="Game view"></canvas><div id="ui"></div>
<div id="touch" hidden>Threshold needs a keyboard and mouse. Open it on a computer to play.</div>
<script>if(matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches)document.getElementById('touch').hidden=false</script>
<script>{${shim}}</script>
<script type="module">${js}</script>
`);
console.log(packs.length, 'packs', (packs.reduce((s, p) => s + p.n, 0) / 1e6).toFixed(1), 'MB,', walk(out).length, 'files');
