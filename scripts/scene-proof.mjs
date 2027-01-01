import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homeLogo } from '../core/build.mjs'

const [bundle, captures] = process.argv.slice(2)
const { scenes } = JSON.parse(readFileSync(join(bundle, 'Godot/scenes.json'), 'utf8'))
const asset = (file, encoding = 'utf8') =>
  readFileSync(new URL('../viewer/' + file, import.meta.url), encoding)
const theme = asset('theme.css')
  .replace('pixel-studio.png', 'data:image/png;base64,' + asset('pixel-studio.png', 'base64'))
  .replace(
    'fonts/Jersey10-Regular.ttf',
    'data:font/ttf;base64,' + asset('fonts/Jersey10-Regular.ttf', 'base64'),
  )
const titles = scenes.map(({ id, title }) => {
  if (!/^[a-z][a-z0-9_-]*$/.test(id)) throw new Error('Invalid scene ID')
  return {
    id,
    label: title
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;'),
  }
})
function panel({ id, label }) {
  const links = ['Web', 'Godot', 'Unity'].map((engine) => {
    const file = engine.toLowerCase() + '/' + id + '-idle.png'
    return `<a href="${file}" target="_blank" rel="noopener">
      <img src="${file}" alt="${label} in ${engine}" width="640" height="360">
      <span>${engine} <b aria-hidden="true">↗</b></span>
    </a>`
  })
  return `<section id="scene-${id}"><h2>${label}</h2><div class="strip">${links.join('')}</div></section>`
}
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scene comparison · Pixel Studio</title>
<style>
${theme}
${asset('pixel.css')}
header{position:sticky;top:0;z-index:2}
header div{display:flex;gap:3px}
header button{min-height:40px;padding:8px 16px}
header button[aria-pressed=true]{color:var(--night);background:var(--mint);box-shadow:inset 0 3px #bdffe1,inset 0 -4px #30927b}
main{width:min(1920px,94%);margin:32px auto 64px}
select{max-width:44vw}
section{margin-top:30px;scroll-margin-top:84px}
main h2{color:var(--amber);margin:0 0 14px}
.strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.strip a{display:block;color:var(--ink);text-decoration:none;background:var(--panel);box-shadow:var(--frame)}
.strip a:hover,.strip a:focus-visible{color:var(--mint);outline:3px solid var(--mint);outline-offset:0}
.strip img{display:block;width:100%;height:auto;image-rendering:pixelated}
.strip span{display:flex;justify-content:space-between;font:23px/1 var(--pixel);padding:8px 12px}
.strip b{font:16px/1.3 sans-serif;color:var(--mint)}
@media(max-width:740px){
  main{width:90%;margin-top:20px}
  .strip{grid-template-columns:1fr;gap:19px}
  .between{align-items:flex-start;flex-direction:column}
  select{max-width:100%;width:100%}
  header button{padding:7px 10px}
  section{scroll-margin-top:66px}
}
</style></head>
<body id="top">
<header>${homeLogo('#top')}
<div role="group" aria-label="Capture"><button aria-pressed="true" value="idle">Idle</button><button aria-pressed="false" value="move">Moving</button></div>
</header>
<main><div class="between"><h1>Scene comparison</h1>
<select aria-label="Jump to a scene"><option value="">Jump to a scene</option>
${titles.map(({ id, label }) => `<option value="scene-${id}">${label}</option>`).join('')}
</select></div>
${titles.map(panel).join('\n')}
</main>
<script>
document.querySelector('select').onchange = e => {
  if(e.target.value) location.hash = e.target.value
  e.target.value = ''
}
const buttons = document.querySelectorAll('button')
for(const button of buttons) button.onclick = () => {
  for(const other of buttons) other.setAttribute('aria-pressed',String(other === button))
  for(const image of document.images) {
    const file = image.getAttribute('src').replace(/-(idle|move)\\.png$/, '-' + button.value + '.png')
    image.closest('a').href = file
    image.src = file
  }
}
</script></body></html>`
writeFileSync(join(captures, 'index.html'), page)
