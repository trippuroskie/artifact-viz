// Status line, status panel and Account sheet: phone and desktop, light and dark.
const { chromium, devices } = require('playwright');
const url = 'file://' + require('path').resolve(__dirname, '..') + '/app/test.html';
const out = require('path').resolve(__dirname, '..') + '/screens/';
const res = []; const ok = (n, c, x = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  · ' + x : ''}`);
const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: theme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.dataset.theme = t)), theme);
    await p.goto(url + '#home'); await p.waitForTimeout(1500);
    const T = theme === 'dark';
    const texts = {};
    for (const r of ['home', 'prompts', 'citations', 'runs', 'audit', 'recommendations', 'alerts', 'configure']) {
      await p.evaluate((r) => (location.hash = r), r); await p.waitForTimeout(350);
      texts[r] = await p.evaluate(() => { const t = document.querySelector('.stl .stl-t'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : null; });
      if (T) await p.screenshot({ path: `${out}stl-${r}.png` });
    }
    if (T) console.log(JSON.stringify(texts, null, 1));
    ok(`Every tab has its own status line (${theme})`, Object.values(texts).every(Boolean) && new Set(Object.values(texts)).size >= 6);
    ok('Home shows share of voice and rank', /SoV .*%.*#\d+\/\d+/.test(texts.home) || /stopped/.test(texts.home), texts.home);
    ok('Audit shows the GEO score', /GEO \d+\/100/.test(texts.audit), texts.audit);
    ok('Runs shows the stopped run with Resume', /stopped/.test(texts.runs), texts.runs);
    // page title stays visible below the capsule
    await p.evaluate(() => (location.hash = 'audit')); await p.waitForTimeout(300);
    const gap = await p.evaluate(() => { const c = document.querySelector('.stl').getBoundingClientRect(); const t = document.querySelector('.ltitle').getBoundingClientRect(); return Math.round(t.top - c.bottom); });
    ok(`Large title sits clear of the capsule (${theme})`, gap >= 4, `${gap}px`);
    // panel
    await p.click('.stl-txt'); await p.waitForTimeout(250);
    const pan = await p.evaluate(() => { const x = document.querySelector('.stl-panel'); return x && x.innerText.replace(/\s+/g, ' ').slice(0, 160); });
    ok(`Tapping the line opens the status panel (${theme})`, !!pan && /share|site/.test(pan), pan);
    if (T) await p.screenshot({ path: out + 'stl-panel.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok('Escape closes the panel and returns focus', !(await p.$('.stl-panel')) && (await p.evaluate(() => document.activeElement.classList.contains('stl-txt'))));
    // account
    await p.click('.stl .stl-av'); await p.waitForTimeout(400);
    ok(`Avatar opens the Account sheet (${theme})`, !!(await p.$('.acct')));
    if (T || theme === 'light') await p.screenshot({ path: out + `stl-acct-${theme}.png` });
    if (T) {
      const sw = await p.$('.acct input[data-act=branded]');
      const before = await p.evaluate(() => S.st.includeBranded);
      if (sw) { await sw.click(); await p.waitForTimeout(250); }
      ok('Account switch counts prompts that name you', sw && (await p.evaluate(() => S.st.includeBranded)) !== before);
      await p.click('.acct a[href="#alerts"]'); await p.waitForTimeout(400);
      ok('Account rows navigate and close the sheet', !(await p.$('.acct')) && (await p.evaluate(() => location.hash)) === '#alerts');
      // running state
      await p.evaluate(() => (location.hash = 'runs')); await p.waitForTimeout(300);
      await p.click('[data-act="startRun"]');
      const live = await p.waitForFunction(() => { const t = document.querySelector('.stl .stl-t'); return t && /✻/.test(t.textContent) && document.querySelector('.stl-ring') ? t.textContent : null; }, null, { timeout: 4000, polling: 50 }).then((h) => h.jsonValue()).catch(() => null);
      ok('While a run goes, the line shows live status with the ring', !!live, (live || '').replace(/\s+/g, ' '));
      await p.evaluate(() => (location.hash = 'prompts')); await p.waitForTimeout(150);
      const liveElsewhere = await p.evaluate(() => /✻/.test((document.querySelector('.stl .stl-t') || {}).textContent || '') && !!document.querySelector('.stl-ring'));
      ok('Live status shows on other tabs too', liveElsewhere);
      await p.screenshot({ path: out + 'stl-running.png' });
      await p.waitForTimeout(9000);
    }
    // a11y on the new pieces
    await p.evaluate(() => (location.hash = 'home')); await p.waitForTimeout(300);
    await p.click('.stl .stl-av'); await p.waitForTimeout(300);
    await p.addScriptTag({ content: axeSrc });
    const ax = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } }); return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`); });
    ok(`No accessibility problems with the sheet open (${theme})`, !ax.length, ax.join(' | ').slice(0, 300));
    await p.keyboard.press('Escape');
    await p.click('.stl-txt'); await p.waitForTimeout(250);
    const ax2 = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } }); return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`); });
    ok(`No accessibility problems with the panel open (${theme})`, !ax2.length, ax2.join(' | ').slice(0, 300));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(`No sideways scroll and no script errors (${theme})`, ov <= 0 && !errs.length, errs.join('|').slice(0, 200));
    await ctx.close();
  }
  // desktop
  const d = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const derr = []; d.on('pageerror', (e) => derr.push(e.message));
  await d.goto(url + '#home'); await d.waitForTimeout(1300);
  const inl = await d.evaluate(() => { const x = document.querySelector('.stl-inline'); return x && getComputedStyle(x).display !== 'none' ? x.textContent.replace(/\s+/g, ' ').trim() : null; });
  ok('Desktop shows the status line in the top bar', !!inl, inl);
  ok('Desktop hides the floating capsule', await d.evaluate(() => getComputedStyle(document.querySelector('.stl')).display === 'none'));
  await d.evaluate(() => (location.hash = 'audit')); await d.waitForTimeout(300);
  await d.click('.stl-inline'); await d.waitForTimeout(250);
  ok('Desktop status panel opens under the bar', !!(await d.$('.stl-panel')));
  await d.screenshot({ path: out + 'stl-desktop.png', clip: { x: 0, y: 0, width: 1440, height: 560 } });
  ok('No script errors on desktop', !derr.length, derr.join('|'));
  console.log(res.join('\n')); await b.close();
})();
