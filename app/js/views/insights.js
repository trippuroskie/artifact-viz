// Viz · Topics and Models
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const card = (...a) => VX.card(...a);
  const help = (...a) => VX.help(...a);
  const chipSel = (...a) => VX.chipSel(...a);
  const topics = (...a) => VX.topics(...a);
  const runsInRange = (...a) => VX.runsInRange(...a);
  const emptyRuns = (...a) => VX.emptyRuns(...a);
  const sources = (...a) => VX.sources(...a);
  // ---------- Topics / Models ----------
  function topicsView() {
    const runs = runsInRange(); if (!runs.length) return emptyRuns();
    const latest = runs[runs.length - 1]; const me = S.brandsOf(ws())[0];
    const rows = topics().map((t) => { const A = S.agg(latest, { ...ui.f, topic: t }); const r = S.brandRow(A, me.name); const lead = Object.entries(A.brands).sort((a, b) => b[1].m - a[1].m)[0]; return { t, n: S.st.prompts.filter((p) => (p.topic || 'General') === t).length, vis: r.vis, sov: r.sov, pos: r.pos, lead: lead ? lead[0] : '—' }; });
    return `<div class="filters">${chipSel('model', ui.f.model, (ws().models || []).map((m) => [m, S.modelLabel(m)]), 'All Models')}</div>` + card('Topics', `How often ${esc(me.name)} comes up, by topic, in the latest run`, `<div class="tw"><table class="tbl stack"><thead><tr><th>Topic</th><th class="r">Prompts</th><th>Your visibility</th><th class="r">Your SoV</th><th class="r">Avg position</th><th class="r">Most mentioned</th></tr></thead><tbody>${rows.map((r) => `<tr class="click" data-act="topic" data-v="${esc(r.t)}"><td class="lead" style="font-weight:500">${esc(r.t)}</td><td class="r num" data-l="Prompts">${r.n}</td><td data-l="Your visibility"><span style="display:inline-flex;align-items:center;gap:8px"><span class="bar" style="width:72px"><span style="width:${r.vis || 0}%;background:${U.PRIMARY}"></span></span><span class="num small" style="font-weight:500">${pct(r.vis, 0)}</span></span></td><td class="r num" data-l="Your SoV">${pct(r.sov)}</td><td class="r num" data-l="Avg position">${fix(r.pos)}</td><td class="r" data-l="Most mentioned">${esc(r.lead)}</td></tr>`).join('')}</tbody></table></div>`);
  }
  function modelsView() {
    const runs = runsInRange(); if (!runs.length) return emptyRuns();
    const latest = runs[runs.length - 1]; const me = S.brandsOf(ws())[0];
    const cards = (latest.models || []).map((m) => { const A = S.agg(latest, { ...ui.f, model: m }); const r = S.brandRow(A, me.name); const top = Object.entries(A.brands).sort((a, b) => b[1].m - a[1].m)[0];
      return `<section class="card colh"><div class="card-h"><div><h2 class="card-t">${esc(S.modelLabel(m))}</h2><p class="card-d mono">${esc(m)}</p></div></div><div class="card-b stackv"><div class="minis"><div class="mini"><p class="k">Visibility</p><p class="v num">${pct(r.vis, 0)}</p></div><div class="mini"><p class="k">Position</p><p class="v num">${fix(r.pos)}</p></div><div class="mini"><p class="k">Answers</p><p class="v num">${A.answers}</p></div></div><p class="small muted">Most mentioned: <b style="color:var(--ink)">${esc(top ? top[0] : '—')}</b> · ${A.withSources} answers cited sources</p></div></section>`; }).join('');
    const fb = latest.fallbacks ? `<div class="notice warn">${icon('help', 's14')}<span>${latest.fallbacks} answers in the latest run may have come from a nearby model because the one asked for wasn't available to whoever ran it.</span></div>` : '';
    return `<div class="filters">${chipSel('topic', ui.f.topic, topics().map((t) => [t, t]), 'All Topics')}</div>${fb}<div class="row">${cards}</div>`;
  }

  Object.assign(VX, { topicsView, modelsView });
}
