const { chromium } = require('playwright'); const path = require('path');
const url = (q, h) => 'file://' + path.resolve(__dirname, '../app/test.html') + '?' + q + '#' + h;
(async () => {
  const b = await chromium.launch(); const res = []; const ok = (n, c, x) => res.push((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x ?? '')));
  for (const scheme of ['dark', 'light']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: scheme, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(url('d' + scheme, 'home')); await pg.waitForTimeout(1400);
    await pg.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
    await pg.screenshot({ path: path.resolve(__dirname, `../screens/dr-closed-${scheme}.png`) });
    const g = await pg.evaluate(() => { const m = document.querySelector('.fab-menu').getBoundingClientRect(); const s = document.querySelector('.stl').getBoundingClientRect(); return { m: [m.left, m.right, m.top, m.height], s: [s.left, s.top] }; });
    ok(scheme + ' menu button left of capsule', g.m[1] < g.s[0] && Math.abs(g.m[2] - g.s[1]) < 4, g);
    ok(scheme + ' sidebar hidden on phone', await pg.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none'));
    ok(scheme + ' tab bar last tab is Recommendations', await pg.evaluate(() => document.querySelector('.tabbar').lastElementChild.getAttribute('href') === '#recommendations'));
    await pg.tap('.fab-menu'); await pg.waitForTimeout(450);
    await pg.screenshot({ path: path.resolve(__dirname, `../screens/dr-open-${scheme}.png`) });
    ok(scheme + ' drawer open and focused', await pg.evaluate(() => document.querySelector('.pd.open') && document.activeElement.closest('.pd-main') != null));
    ok(scheme + ' capsule hidden while open', await pg.evaluate(() => !document.querySelector('.stl')));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
    ok(scheme + ' Escape closes', await pg.evaluate(() => !document.querySelector('.pd.open')));
    await pg.tap('.fab-menu'); await pg.waitForTimeout(400); await pg.tap('.pd-list a[href="#citations"]'); await pg.waitForTimeout(500);
    ok(scheme + ' link navigates and closes', await pg.evaluate(() => location.hash === '#citations' && !document.querySelector('.pd.open')));
    await pg.tap('.fab-menu'); await pg.waitForTimeout(400); await pg.tap('.pd [data-act="pdSearch"]'); await pg.waitForTimeout(600);
    ok(scheme + ' search goes to prompts and focuses', await pg.evaluate(() => location.hash === '#prompts' && document.activeElement.matches('[data-f="q"]')));
    await pg.tap('.fab-menu'); await pg.waitForTimeout(400); await pg.tap('.scrim', { position: { x: 375, y: 400 } }); await pg.waitForTimeout(300);
    ok(scheme + ' scrim closes', await pg.evaluate(() => !document.querySelector('.pd.open')));
    ok(scheme + ' no errors', errs.length === 0, errs);
    await ctx.close();
  }
  const d = await b.newPage({ viewport: { width: 1280, height: 800 } }); await d.goto(url('desk', 'home')); await d.waitForTimeout(1200);
  ok('desktop keeps sidebar, no phone menu', await d.evaluate(() => getComputedStyle(document.querySelector('.side')).display !== 'none' && getComputedStyle(document.querySelector('.pd')).display === 'none' && getComputedStyle(document.querySelector('.fab-menu')).display === 'none'));
  console.log(res.join('\n')); await b.close();
})();
