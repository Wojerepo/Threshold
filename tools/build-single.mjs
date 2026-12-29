/** Packs the built client into one page (solo play only). It loads ./art/ from beside it. Usage: node tools/build-single.mjs <out.html> */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const d = new URL('../packages/client/dist/', import.meta.url), a = readdirSync(new URL('assets/', d)), rd = e => a.filter(f => f.endsWith(e)).map(f => readFileSync(new URL(`assets/${f}`, d), 'utf8')).join('\n');
const js = rd('.js').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').replace(/\/\/# sourceMappingURL.*$/gm, '');
writeFileSync(process.argv[2], `<title>Threshold</title>
<meta name="claude:search" content="Threshold is a first-person survival horror game set in the Backrooms, solo version. Walk through one door, search strange floors for supplies, film what lives there and get back before the door seals. Dim analog camcorder look, with a bunker to dig out, build, furnish and power, and masks and suits to wear. Needs a keyboard and mouse.">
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
<script type="module">${js}</script>
`);
