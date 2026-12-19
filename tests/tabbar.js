const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const out = [];
  for (const scheme of ['dark', 'light']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: scheme, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    for (const r of ['home', 'prompts', 'audit']) {
      await pg.goto('file://' + path.resolve(__dirname, '../app/test.html') + '?t=' + r + scheme + '#' + r); await pg.waitForTimeout(1400);
      await pg.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
      const info = await pg.evaluate(() => { const n = document.querySelector('.tabbar'); const on = n.querySelector('.on'); return { text: n.innerText.trim(), n: n.children.length, on: on && on.getAttribute('aria-label'), labels: [...n.children].map((c) => c.getAttribute('aria-label')), dot: !!n.querySelector('.tb-dot') }; });
      out.push({ scheme, r, ...info, errs: errs.length });
      await pg.screenshot({ path: path.resolve(__dirname, `../screens/tb-${r}-${scheme}.png`) });
    }
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 0)); await b.close();
})();
