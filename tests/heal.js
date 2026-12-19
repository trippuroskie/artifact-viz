// Read-only data: resume must work, lost answers are recovered, and the phone header collapses like iOS.
const { chromium, devices } = require('playwright');
const url = 'file://' + require('path').resolve(__dirname, '..') + '/app/test.html';
const out = require('path').resolve(__dirname, '..') + '/screens/';
const res = []; const ok = (n, c, x = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  · ' + x : ''}`);
const doc = (p, k) => p.evaluate((k) => (window.__store.has(k) ? JSON.parse(JSON.stringify(window.__store.get(k))) : null), k);
(async () => {
  const b = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: theme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.dataset.theme = t)), theme);
    await p.goto(url + '#home'); await p.waitForTimeout(1500);
    if (theme === 'dark') {
      const frozen = await p.evaluate(() => Object.isFrozen(S.st.runs[0]) || Object.isFrozen((S.st.runs[0] || {}).entries || {}));
      ok('Test data is read-only, like the real database', frozen);
      const h = await doc(p, 'runs/rheal');
      ok('Saved-but-uncounted answers are recovered on open', h.done === 2 && h.failed === 0 && h.status === 'completed' && h.entries.p0 && h.entries.p1, `${h.status} ${h.done}/${h.total}`);
    }
    // header at top: compact title hidden, bar transparent
    const top = await p.evaluate(() => { const b = document.querySelector('.top .crumbs b'); const t = document.querySelector('.top'); return { disp: getComputedStyle(t).display, lt: document.querySelector('.ltitle').getBoundingClientRect().top }; });
    ok(`At the top only the large title shows (${theme})`, top.disp === 'none' && top.lt < 100, JSON.stringify(top));
    await p.screenshot({ path: out + `header-top-${theme}.png` });
    await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(400);
    const sc = await p.evaluate(() => getComputedStyle(document.querySelector('.top')).display);
    ok(`No second bar appears after scrolling (${theme})`, sc === 'none');
    await p.screenshot({ path: out + `header-scrolled-${theme}.png` });
    // resume with read-only data
    if (theme === 'dark') {
      await p.goto(url + '#runs'); await p.waitForTimeout(800);
      const btn = await p.$('.tbl [data-act="resumeRun"][data-v="rstop"]');
      ok('Resume is offered for the stopped run', !!btn);
      if (btn) { await btn.click(); await p.waitForTimeout(7000); }
      const r = await doc(p, 'runs/rstop');
      const counted = Object.values(r.entries).reduce((t, x) => t + Object.keys(x).length, 0);
      ok('Resume counts every new answer with read-only data', r.status === 'completed' && r.done === 9 && counted === 9 && !r.failed, `${r.status} done ${r.done} counted ${counted} failed ${r.failed}`);
      // fresh run with read-only data
      await p.click('[data-act="startRun"]'); await p.waitForTimeout(9000);
      const runs = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith('runs/r')).map(([k, v]) => v).sort((a, b) => b.startedAt - a.startedAt));
      const n = runs[0]; const cnt = Object.values(n.entries).reduce((t, x) => t + Object.keys(x).length, 0);
      ok('A new run counts every answer with read-only data', n.status === 'completed' && cnt === n.total && !n.failed, `${n.status} ${cnt}/${n.total} failed ${n.failed}`);
    }
    // walk every route for errors with read-only data
    for (const r of ['home', 'competitors', 'topics', 'models', 'prompts', 'citations', 'recommendations', 'runs', 'audit', 'alerts', 'configure']) { await p.evaluate((r) => (location.hash = r), r); await p.waitForTimeout(250); }
    ok(`No script errors with read-only data (${theme})`, !errs.length, errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  console.log(res.join('\n')); await b.close();
})();
