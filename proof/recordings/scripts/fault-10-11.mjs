// Faults 10 and 11 with a TEST speech input (a fake microphone that replays words, labelled on screen).
// Fault 10: what was heard = what is in the box = what is sent.  Fault 11: an unfinished question gets a helpful reply.
import { start, APP } from './rec.mjs';
const FAKE = `window.__script = [];
  class FakeRec { start() { const steps = window.__script.shift() || []; let i = 0;
      const tick = () => { if (this._stopped || i >= steps.length) return; const s = steps[i++];
        const results = s.map(([t, fin]) => Object.assign([{ transcript: t }], { isFinal: fin }));
        const first = results.findIndex(r => !r.isFinal); const resultIndex = i === 1 ? 0 : (first < 0 ? results.length - 1 : first);
        this.onresult && this.onresult({ resultIndex, results }); setTimeout(tick, 700); };
      setTimeout(tick, 400); }
    stop() { this._stopped = true; setTimeout(() => this.onend && this.onend(), 50); } abort() { this.stop(); } }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;`;
const which = process.argv[2] || '10';
const r = await start(`fault-${which}`, { init: FAKE }); const { page } = r;
const sent = []; page.on('request', q => { if (q.url().includes('/api/assist/ask')) sent.push(JSON.parse(q.postData() || '{}').question); });
await r.asLakshmi();
await r.go(`${APP}/learn/dashboard`, `Fault ${which} · Ask Qubirex · TEST speech input (a fake microphone, not a real voice)`);
await r.type('.sk-command input', 'hello'); await page.locator('.sk-command button[type=submit]').first().click(); await page.waitForSelector('#ask-q'); await r.wait();
const speak = async (steps, label) => {
  await page.evaluate((s) => window.__script.push(s), steps);
  await page.fill('#ask-q', ''); await r.label(label);
  await page.click('.sk-askbar .sk-mic'); await r.wait(500 + steps.length * 700 + 800);
  const heard = await page.inputValue('#ask-q');
  await page.click('.sk-askbar .sk-mic'); await r.wait(1200);
  const box = await page.inputValue('#ask-q');
  await r.label(`Fault ${which} · In the box: “${box}” · now press Send`); await r.wait(1500);
  await page.locator('.sk-askbar button[type=submit]').click();
  await page.waitForSelector('[data-ask-secs], [data-ask-retry]', { timeout: 30000 }).catch(() => {}); await r.wait(1500);
  const reply = (await page.locator('[data-ask-msg="qbx"]').last().textContent().catch(() => '')).trim();
  r.note(`heard while listening: “${heard}”\n  in the box after stop: “${box}”\n  sent to the server:    “${sent.at(-1)}”\n  match: ${heard === box && box === sent.at(-1)}\n  reply: ${reply.slice(0, 200)}`);
  await r.label(`Fault ${which} · Heard = box = sent: ${heard === box && box === sent.at(-1) ? 'yes' : 'NO'} · sent “${sent.at(-1)}”`); await r.wait(3000);
};
if (which === '10') {
  // Sasi's case: the last word ("5") is still interim when the mic is stopped.
  await speak([[['పైథాన్ లో range 1 5 రాస్తే ', true]], [['పైథాన్ లో range 1 5 రాస్తే ', true], ['5 ఎందుకు రాదు', false]]], 'Fault 10 · TEST speech: the last words are still "not final" when the mic stops (Sasi\'s case)');
  await speak([[['for loop ఎన్ని సార్లు ', false]], [['for loop ఎన్ని సార్లు తిరుగుతుంది', true]]], 'Fault 10 · TEST speech: a Telugu + English question');
} else {
  await speak([[['ఎందుకు', false]]], 'Fault 11 · TEST speech: an unfinished question ("ఎందుకు" = "why") → a helpful reply, no error');
  await r.label('Fault 11 · Typed unfinished question: "for loop"'); await r.type('#ask-q', 'for loop'); await page.locator('.sk-askbar button[type=submit]').click();
  await page.waitForSelector('[data-ask-secs], [data-ask-retry]', { timeout: 30000 }).catch(() => {}); await r.wait(2500);
  r.note(`typed “for loop” → reply: ${(await page.locator('[data-ask-msg="qbx"]').last().textContent()).trim().slice(0, 200)}`);
  await r.wait(2000);
}
await r.done(`fault-${which}.webm`);
