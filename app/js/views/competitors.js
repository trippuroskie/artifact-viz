// Viz · Competitors
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const colorOf = (...a) => VX.colorOf(...a);
  const card = (...a) => VX.card(...a);
  const runsInRange = (...a) => VX.runsInRange(...a);
  const filterBar = (...a) => VX.filterBar(...a);
  const emptyRuns = (...a) => VX.emptyRuns(...a);
  const leaderboard = (...a) => VX.leaderboard(...a);
  // ---------- Competitors ----------
  function competitors() {
    const runs = runsInRange(); if (!runs.length) return filterBar() + emptyRuns();
    const latest = runs[runs.length - 1], prev = runs[runs.length - 2];
    const A = S.agg(latest, ui.f), P = prev ? S.agg(prev, ui.f) : null;
    const brands = S.brandsOf(ws());
    const rows = brands.map((b) => ({ b, cur: S.brandRow(A, b.name), old: P ? S.brandRow(P, b.name) : null })).sort((x, y) => (y.cur.sov ?? -1) - (x.cur.sov ?? -1));
    const models = latest.models || [];
    const matrix = `<div class="tw"><table class="tbl stack"><thead><tr><th>Brand</th>${models.map((m) => `<th class="r">${esc(S.modelLabel(m))}</th>`).join('')}<th class="r">All models</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.b.primary ? 'you' : ''}"><td class="lead" style="font-weight:500">${esc(r.b.name)}</td>${models.map((m) => `<td class="r num" data-l="${esc(S.modelLabel(m))}">${pct(S.brandRow(S.agg(latest, { ...ui.f, model: m }), r.b.name).vis, 0)}</td>`).join('')}<td class="r num" data-l="All models" style="font-weight:600">${pct(r.cur.vis, 0)}</td></tr>`).join('')}</tbody></table></div>`;
    const items = rows.filter((r) => r.cur.m).map((r) => ({ name: r.b.name, v: r.cur.m, color: colorOf(r.b.name) }));
    ui.after = () => C.steps(U.$('#compChart'), { series: brands.map((b) => ({ name: b.name, color: colorOf(b.name), bold: b.primary, values: runs.map((r) => S.brandRow(S.agg(r, ui.f), b.name).vis) })), labels: runs.map((r) => fmtDate(r.startedAt, true)), max: 100 });
    return `${filterBar()}<div class="row">${card('Share of mentions', 'Latest run', `<div class="card-b">${C.donut(items, String(A.totalMentions), 'Mentions')}<div class="legend" style="margin-top:12px;justify-content:center">${items.map((i) => `<span><span class="dot r" style="background:${i.color}"></span>${esc(i.name)}</span>`).join('')}</div></div>`, '', '', 'colh')}${card('Visibility over time', 'Share of answers that mention each brand', `<div class="card-b"><div class="chart" id="compChart"></div></div>`, '', '', 'col2')}</div>
      ${card('Leaderboard', 'Ranked by share of voice', leaderboard(rows, 50))}
      ${card('Visibility by model', 'Share of each model\'s answers that mention the brand, latest run', matrix)}`;
  }

  Object.assign(VX, { competitors });
}
