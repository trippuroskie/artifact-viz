// Viz · Citations
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const card = (...a) => VX.card(...a);
  const runsInRange = (...a) => VX.runsInRange(...a);
  const filterBar = (...a) => VX.filterBar(...a);
  const emptyRuns = (...a) => VX.emptyRuns(...a);
  const sources = (...a) => VX.sources(...a);
  // ---------- Citations ----------
  function citations() {
    const runs = runsInRange(); if (!runs.length) return filterBar() + emptyRuns();
    const latest = runs[runs.length - 1]; const A = S.agg(latest, ui.f);
    const results = latest.id === S.st.latestResultsRun ? S.st.latestResults : ui.res[latest.id];
    if (!results && !ui.res['loading_' + latest.id]) { ui.res['loading_' + latest.id] = true; S.resultsFor(latest.id).then((r) => { ui.res[latest.id] = r; S.changed(); }); }
    const urls = {};
    (results || []).forEach((r) => { if (ui.f.model && r.model !== ui.f.model) return; (r.sources || []).forEach((s) => { const u = U.safeUrl(s.url); if (!u) return; const k = u.split('#')[0]; (urls[k] = urls[k] || { u: k, t: s.title, n: 0 }).n++; }); });
    const topUrls = Object.values(urls).sort((a, b) => b.n - a.n).slice(0, 25);
    return `${filterBar()}${sources(A, true)}${card('Most cited pages', 'Individual pages behind the domains above', topUrls.length ? `<div class="card-b"><div class="list">${topUrls.map((x) => `<div><div style="flex:1;min-width:0"><p class="trunc" style="font-weight:500;font-size:13px">${U.extLink(x.u, esc(x.t || x.u), ' style="color:inherit"')}</p><p class="small muted trunc">${esc(x.u)}</p></div><span class="badge b-neu num">${x.n}×</span></div>`).join('')}</div></div>` : `<div class="empty">${results ? 'No cited pages.' : 'Loading…'}</div>`)}`;
  }

  Object.assign(VX, { citations });
}
