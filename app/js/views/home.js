// Viz · Home
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const colorOf = (...a) => VX.colorOf(...a);
  const card = (...a) => VX.card(...a);
  const help = (...a) => VX.help(...a);
  const runsInRange = (...a) => VX.runsInRange(...a);
  const filterBar = (...a) => VX.filterBar(...a);
  const emptyRuns = (...a) => VX.emptyRuns(...a);
  const leaderboard = (...a) => VX.leaderboard(...a);
  const sources = (...a) => VX.sources(...a);
  const competitors = (...a) => VX.competitors(...a);
  // ---------- Home ----------
  function home() {
    const runs = runsInRange(); if (!runs.length) return filterBar() + emptyRuns();
    const latest = runs[runs.length - 1], prev = runs[runs.length - 2];
    const A = S.agg(latest, ui.f), P = prev ? S.agg(prev, ui.f) : null;
    const brands = S.brandsOf(ws()); const me = brands[0];
    const rows = brands.map((b) => ({ b, cur: S.brandRow(A, b.name), old: P ? S.brandRow(P, b.name) : null })).sort((x, y) => (y.cur.sov ?? -1) - (x.cur.sov ?? -1));
    const mine = rows.find((r) => r.b.primary); const rank = rows.indexOf(mine) + 1; const leader = rows[0];
    const gap = leader && mine ? (leader.cur.sov ?? 0) - (mine.cur.sov ?? 0) : null;
    const kpi = (k, v, s) => `<div class="kpi"><p class="k">${k}</p><p class="v">${v}</p><p class="s">${s}</p></div>`;
    const sovD = mine.old && mine.cur.sov != null && mine.old.sov != null ? mine.cur.sov - mine.old.sov : null;
    const kpis = `<div class="kpis">${kpi('Your share of voice', pct(mine.cur.sov), (sovD != null ? delta(sovD, 1, false, ' pts') + ' ' : '') + (prev ? 'vs last run' : 'first run'))}${kpi('Your rank', `#${rank} of ${rows.length}`, rank === 1 ? 'Leader' : 'Leader: ' + esc(leader.b.name))}${kpi('Mentions', mine.cur.m, `In ${A.answers} answer${A.answers === 1 ? "" : "s"}, latest run`)}${kpi('Gap to leader', gap == null ? '—' : gap.toFixed(1) + ' pts', rank === 1 ? 'You lead' : esc(leader.b.name))}</div>`;
    const legend = `<div class="legend">${brands.map((b) => `<span${b.primary ? ' style="font-weight:600"' : ''}><span class="dot r" style="background:${colorOf(b.name)}"></span>${esc(b.name)}${b.primary ? ' (you)' : ''}</span>`).join('')}</div>`;
    const seg = `<div class="seg" role="group" aria-label="Group by"><button data-act="view" data-v="run" class="${ui.view !== 'day' ? 'on' : ''}">By run</button><button data-act="view" data-v="day" class="${ui.view === 'day' ? 'on' : ''}">By day</button></div><button class="btn btn-o btn-sm hide-m" data-act="csv">${icon('download', 's14')}Copy CSV</button>`;
    const sov = card(`SoV ${help("Share of voice: each brand's slice of all brand mentions in the run. Across tracked brands the percentages sum to about 100%.")}`, 'Brand mention share across runs, Claude models', `<div class="card-b stackv">${kpis}<div class="chart" id="sovChart"></div>${legend}</div>`, seg, 'sov', 'col2');
    const lb = card('Competitors', 'Brands ranked by SoV. Deltas shown against the previous run.', leaderboard(rows, 6), `<a href="#competitors" class="small muted" style="text-decoration:none">Show all</a>`, 'leaders', 'col1');
    ui.after = () => C.steps(U.$('#sovChart'), { series: brands.map((b) => ({ name: b.name, color: colorOf(b.name), bold: b.primary, values: runs.map((r) => S.brandRow(S.agg(r, ui.f), b.name).sov) })), labels: runs.map((r) => fmtDate(r.startedAt, ui.view !== 'day')) });
    return `${filterBar()}<div class="row">${sov}${lb}</div>${sources(A)}`;
  }
  Object.assign(VX, { home });
}
