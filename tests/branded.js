// Checks for leaving prompts that name your brand out of the totals.
const { chromium, devices } = require('playwright');
const url = 'file://' + require('path').resolve(__dirname, '..') + '/app/test.html';
const res = []; const ok = (n, c, x = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  · ' + x : ''}`);
(async () => {
  const b = await chromium.launch();
  for (const [name, opt] of [['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['phone', devices['iPhone 13']]]) {
    const p = await b.newPage(opt); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(url + '#home'); await p.waitForTimeout(1000);
    const det = await p.evaluate(() => { const ws = { brand: { name: 'Northwind', aliases: ['NW Analytics'] } }; return [S.namesYou('Northwind vs Contoso', ws), S.namesYou('Is northwind any good?', ws), S.namesYou('Northwinds of change', ws), S.namesYou('Best NW Analytics alternatives', ws), S.namesYou('Best analytics tools', ws)]; });
    ok('Detection: name in any case and aliases, not inside other words', JSON.stringify(det) === '[true,true,false,true,false]', JSON.stringify(det));
    const n = await p.evaluate(() => S.brandedIds().size);
    const pill = await p.$('[data-act=branded]'); ok('Toggle shows when a prompt names you', n > 0 && !!pill, `${n} branded`);
    const sov = () => p.evaluate(() => document.querySelector('.kpi .v').textContent);
    const ansT = () => p.evaluate(() => document.querySelectorAll('.kpi .s')[2].textContent);
    const before = await sov(); const ans0 = await ansT();
    await pill.click(); await p.waitForTimeout(300);
    const after = await sov(); const ans1 = await ansT();
    ok('Counting branded prompts changes the totals', ans0 !== ans1, `${before} (${ans0}) → ${after} (${ans1})`);
    ok('Toggle reports its state', (await p.$eval('[data-act=branded]', (e) => e.getAttribute('aria-pressed'))) === 'true');
    if (name === 'desktop') { await p.click('[data-act=branded]'); await p.waitForTimeout(200); await p.screenshot({ path: require('path').resolve(__dirname, '../screens/branded-home.png'), clip: { x: 0, y: 0, width: 1440, height: 560 } }); }
    await p.goto(url + '#prompts'); await p.waitForTimeout(500);
    ok('Prompts page marks prompts that name you', (await p.$$eval('.badge', (bs) => bs.filter((x) => x.textContent === 'Names you').length)) === n);
    if (name === 'desktop') {
      await p.evaluate(() => { location.hash = 'configure'; }); await p.waitForTimeout(300);
      await p.evaluate(() => { const a = document.querySelector('[data-act=tab][data-v=prompts]'); a && a.click(); }); await p.waitForTimeout(300);
      const btns = await p.$$('[data-act=brandPrompt]'); ok('Settings has a branded/unbranded switch per prompt', btns.length > 0, `${btns.length}`);
      const id = await btns[0].getAttribute('data-v'); const was = await btns[0].getAttribute('aria-pressed');
      await btns[0].click(); await p.waitForTimeout(300);
      const d = await p.evaluate((id) => window.__store.get('prompts/' + id), id);
      ok('Marking by hand overrides the automatic check', String(d.branded) === String(was !== 'true'), JSON.stringify(d.branded));
      await p.click(`[data-act=brandPrompt][data-v="${id}"]`); await p.waitForTimeout(300);
      const d2 = await p.evaluate((id) => window.__store.get('prompts/' + id), id); ok('Flipping back clears the override', d2.branded == null);
    }
    for (const r of ['home', 'competitors', 'topics', 'models', 'citations', 'runs', 'alerts', 'recommendations']) { await p.evaluate((r) => (location.hash = r), r); await p.waitForTimeout(200); }
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(`No errors or sideways scroll (${name})`, !errs.length && ov <= 0, errs.join('|') + ' overflow ' + ov);
    await p.close();
  }
  console.log(res.join('\n')); await b.close();
})();
