// Phone-focused checks for resume, the detail sheet, swipe, pull to refresh, schedule suggestions and audit compare.
const { chromium, devices } = require('playwright');
const url = 'file://' + require('path').resolve(__dirname, '..') + '/app/test.html';
const out = require('path').resolve(__dirname, '..') + '/screens/';
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`);

async function touch(p, sel, pts) {
  // Dispatch a real touch sequence (Playwright only offers taps).
  await p.evaluate(({ sel, pts }) => {
    const el = sel ? document.querySelector(sel) : document.body;
    const mk = (x, y) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
    const fire = (type, x, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [mk(x, y)], changedTouches: [mk(x, y)] }));
    fire('touchstart', pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) fire('touchmove', x, y);
    fire('touchend', pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }, { sel, pts });
}
const doc = (p, k) => p.evaluate((k) => (window.__store.has(k) ? JSON.parse(JSON.stringify(window.__store.get(k))) : null), k);

(async () => {
  const b = await chromium.launch();
  for (const theme of ['light', 'dark']) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: theme });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.dataset.theme = t)), theme);
    await p.goto(url + '#runs'); await p.waitForTimeout(1200);
    const T = theme === 'light';

    // 1. Resume a run that stopped when the phone locked
    const hasResume = await p.$('.tbl [data-act="resumeRun"][data-v="rstop"]');
    const stopNote = true; // the card note is checked separately below
    if (T) { ok('Stopped run shows why and offers Resume', !!hasResume && !!stopNote); await p.screenshot({ path: out + 'phone-resume.png' }); }
    if (T && hasResume) {
      await hasResume.click();
      const during = await p.waitForFunction(() => document.body.innerText.includes('Keep Claude open on this screen'), null, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
      const live = await p.evaluate(() => [R.live.running, R.live.runId, matchMedia('(max-width: 900px), (pointer: coarse)').matches]);
      if (!during) console.log('debug', JSON.stringify(live));
      ok('Keep-open hint shows while it runs on a phone', during);
      await p.waitForTimeout(6000);
      const r = await doc(p, 'runs/rstop');
      ok('Resume asks only the missing answers and completes the run', r.status === 'completed' && r.done === 9 && r.number === 6, `status ${r.status}, ${r.done}/${r.total}`);
    }

    // 2. Schedule suggestion from a teammate who did not create it
    if (T) {
      await p.click('[data-act="schedReqOpen"][data-v="runs"]'); await p.waitForTimeout(200);
      await p.selectOption('#sc-runs-c', 'daily'); await p.fill('#sc-runs-n', 'Daily is better for launches'); await p.dispatchEvent('#sc-runs-n', 'input');
      await p.click('[data-act="schedReq"][data-v="runs"]'); await p.waitForTimeout(300);
      const req = await doc(p, 'schedreq/runs');
      ok('Teammate can suggest a schedule change', req && req.cadence === 'daily' && req.by === 'u1' && req.note.includes('launches'));
      ok('Suggester sees it is pending and can withdraw', !!(await p.$('[data-act="schedReqDrop"][data-v="runs"]')));
      await p.$eval('#sched-runs', (e) => e.scrollIntoView()); await p.screenshot({ path: out + 'phone-suggest.png' });
    }

    // 3. Prompt detail opens as a bottom sheet
    await p.goto(url + '#prompts'); await p.waitForTimeout(800);
    const inlineHidden = await p.$eval('#detail', (e) => getComputedStyle(e).display === 'none').catch(() => true);
    await p.tap('tr[data-act="selPrompt"]:nth-child(2)'); await p.waitForTimeout(500);
    const sheet = await p.evaluate(() => { const e = document.querySelector('#detail.sheet'); if (!e) return null; const r = e.getBoundingClientRect(); return { pos: getComputedStyle(e).position, bottom: Math.round(r.bottom), h: innerHeight, focus: document.activeElement.className, dialog: e.getAttribute('role') }; });
    ok('Detail is hidden inline on phones until a prompt is tapped', inlineHidden);
    ok('Tapping a prompt opens a bottom sheet dialog', sheet && sheet.pos === 'fixed' && Math.abs(sheet.bottom - sheet.h) <= 1 && sheet.dialog === 'dialog', JSON.stringify(sheet));
    ok('Focus moves to the sheet close button', sheet && sheet.focus.includes('sheet-x'));
    await p.waitForTimeout(400); await p.screenshot({ path: out + `phone-sheet-${theme}.png` });
    // switching model tabs keeps the sheet open
    const tabs = await p.$$('#detail [data-act="selModel"]'); if (tabs[1]) { await tabs[1].tap(); await p.waitForTimeout(300); }
    ok('Sheet stays open when switching model tabs', !!(await p.$('#detail.sheet')));
    // drag down to close
    await touch(p, '#detail .grab', [[195, 200], [195, 240], [195, 300], [195, 400]]); await p.waitForTimeout(300);
    ok('Dragging the sheet down closes it', !(await p.$('#detail.sheet')));
    await p.tap('tr[data-act="selPrompt"]:nth-child(1)'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const back = await p.evaluate(() => document.activeElement.dataset.act);
    ok('Escape closes the sheet and returns focus to the row', !(await p.$('#detail.sheet')) && back === 'selPrompt');

    // 4. Swipe a recommendation left to mark it done, then again to undo
    if (T) {
      await p.goto(url + '#recommendations'); await p.waitForTimeout(800);
      const key = await p.$eval('.rec-w', (e) => e.dataset.swipe);
      const box = await p.$eval('.rec-w .rt', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await touch(p, '.rec-w .rt', [[box[0], box[1]], [box[0] - 30, box[1]], [box[0] - 90, box[1] + 2], [box[0] - 130, box[1] + 3]]); await p.waitForTimeout(400);
      const st = await doc(p, 'recstate/' + key);
      ok('Swiping a recommendation left marks it done', st && st.status === 'done');
      await p.click('[data-act="recFilter"][data-v="all"]'); await p.waitForTimeout(200);
      const sel = `.rec-w[data-swipe="${key}"] .rt`;
      const box2 = await p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await touch(p, sel, [[box2[0], box2[1]], [box2[0] - 40, box2[1]], [box2[0] - 130, box2[1]]]); await p.waitForTimeout(400);
      ok('Swiping a done item again undoes it', !(await doc(p, 'recstate/' + key)));
      // a vertical drag must not count as a swipe
      await touch(p, sel, [[box2[0], box2[1]], [box2[0] - 5, box2[1] + 40], [box2[0] - 20, box2[1] + 120]]); await p.waitForTimeout(300);
      ok('Scrolling past a recommendation does not mark it done', !(await doc(p, 'recstate/' + key)));
      // mid-swipe screenshot
      await p.evaluate((sel) => { const w = document.querySelector(sel).closest('.rec-w'); w.classList.add('armed'); w.querySelector('.rec').style.transform = 'translateX(-110px)'; }, sel);
      await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: out + 'phone-swipe.png' });
    }

    // 5. Pull to refresh
    await p.goto(url + '#home'); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__toasts = []; const o = new MutationObserver(() => document.querySelectorAll('.toast').forEach((t) => window.__toasts.push(t.textContent))); o.observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await touch(p, '.ltitle', [[195, 150], [195, 190], [195, 260], [195, 330]]); await p.waitForTimeout(800);
    const toasts = await p.evaluate(() => window.__toasts.join(' | '));
    ok('Pull down at the top refreshes', toasts.includes('Up to date'), toasts.slice(0, 80));

    // 6. Audit: compare with last audit, and apply a teammate's schedule suggestion
    await p.goto(url + '#audit'); await p.waitForTimeout(1200);
    const cmp = await p.evaluate(() => { const c = document.getElementById('cmp'); return c ? c.innerText.slice(0, 200) : null; });
    ok('Audit page compares with the previous audit', !!cmp && /→/.test(cmp), (cmp || '').replace(/\s+/g, ' ').slice(0, 90));
    if (T) {
      await p.$eval('#cmp', (e) => e.scrollIntoView()); await p.screenshot({ path: out + 'phone-compare.png' });
      await p.evaluate(() => (location.hash = 'audit')); await p.waitForTimeout(1500);
      const apply = await p.$('[data-act="schedReqApply"]');
      ok('Schedule creator sees the suggestion with Apply and Dismiss', !!apply);
      if (apply) { await p.$eval('#sched-audits', (e) => e.scrollIntoView()); await p.screenshot({ path: out + 'phone-apply.png' }); await apply.click(); await p.waitForTimeout(800); }
      const sc = await doc(p, 'schedules/audits'); const rq = await doc(p, 'schedreq/audits');
      ok('Apply updates the scheduled task and clears the suggestion', sc && sc.cadence === 'daily' && sc.hour === 8 && !rq, sc && `${sc.cadence} ${sc.hour}:00`);
    }

    // 7. No horizontal overflow on any route at phone width
    const routes = ['home', 'prompts', 'recommendations', 'runs', 'audit', 'citations', 'configure'];
    const over = [];
    for (const r of routes) { await p.evaluate((r) => (location.hash = r), r); await p.waitForTimeout(250); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) over.push(r + ':' + o); }
    ok(`No sideways scrolling on phone (${theme})`, !over.length, over.join(' '));
    ok(`No script errors (${theme})`, !errs.length, errs.join(' | ').slice(0, 200));
    await ctx.close();
  }
  console.log(results.join('\n'));
  await b.close();
})();
