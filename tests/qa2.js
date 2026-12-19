const { chromium } = require('playwright');
const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const url = 'file://' + require('path').resolve(__dirname, '..') + '/app/test.html';
const routes = ['home','competitors','topics','models','prompts','citations','recommendations','runs','audit','alerts','configure'];
(async () => {
  const b = await chromium.launch(); const combos = {};
  for (const theme of ['light','dark']) for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await p.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => document.documentElement.dataset.theme = t), theme);
    await p.goto(url + '#home'); await p.waitForTimeout(1000);
    for (const r of routes) {
      await p.evaluate(r => location.hash = r, r); await p.waitForTimeout(300);
      await p.addScriptTag({ content: axeSrc });
      const res = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['color-contrast'] }); return r.violations.flatMap(v => v.nodes.map(n => { const d = n.any[0] && n.any[0].data; return d ? `${d.fgColor} on ${d.bgColor} = ${d.contrastRatio} (${d.fontSize}) ${n.target.join(' ').slice(-60)}` : n.target.join(' '); })); });
      res.forEach(x => { const k = theme + ': ' + x.split(' (')[0]; combos[k] = combos[k] || x; });
    }
    await p.close();
  }
  const v = Object.values(combos); console.log(v.length ? v.map((x) => 'FAIL contrast ' + x).join('\n') : 'PASS colour contrast: 11 pages × light/dark × desktop/phone'); await b.close();
})();
