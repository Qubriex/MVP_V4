// Fault 7: voice page in typing mode at 360, 768, 790 and 1280 px: nothing overlaps, the text box is visible.
import { start, APP } from './rec.mjs';
const r = await start('fault-07'); const { page } = r;
await r.asLakshmi();
for (const [w, h] of [[1280, 800], [790, 800], [768, 800], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  await r.go(`${APP}/learn/session`, `Fault 7 · Voice page · ${w} px · "Tap to start" stays inside its box`);
  await r.wait(1500);
  const tap = await page.evaluate(() => { const b = document.querySelector('.lj-tapstart'); if (!b) return 'not shown'; const r = b.getBoundingClientRect(); const kids = [...b.querySelectorAll('*')].every(k => { const q = k.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1; }); return kids ? 'inside' : 'OVERFLOWS'; });
  await r.go(`${APP}/learn/session?mode=type`, `Fault 7 · Typing mode · ${w} px · text box visible without scrolling, no mic buttons`);
  await r.wait(1500);
  const info = await page.evaluate(() => { const t = document.querySelector('#typed, .ln-typebar textarea'); const q = t && t.getBoundingClientRect(); return { box: !!t, visible: !!q && q.top >= 0 && q.bottom <= innerHeight, mics: [...document.querySelectorAll('.ln-mic, .ln-orb-ring')].filter(e => e.offsetParent).length }; });
  r.note(`${w} px: tap-to-start ${tap} · typing box present ${info.box}, visible without scrolling ${info.visible}, mic controls shown ${info.mics}`);
  await r.label(`Fault 7 · ${w} px: tap-to-start ${tap} · text box visible: ${info.visible ? 'yes' : 'no'} · mic controls: ${info.mics}`); await r.wait(2000);
}
await r.done('fault-07.webm');
