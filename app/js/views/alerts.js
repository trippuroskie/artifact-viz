// Viz · Alerts
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const ws = (...a) => VX.ws(...a);
  const card = (...a) => VX.card(...a);
  const audit = (...a) => VX.audit(...a);
  // ---------- Alerts ----------
  function computeAlerts() {
    const out = []; const runs = S.doneRuns().sort((a, b) => b.startedAt - a.startedAt); const me = S.brandsOf(ws())[0];
    const [a, b] = runs; const pText = {}; S.st.prompts.forEach((p) => (pText[p.id] = p.text));
    if (a && b) {
      const tag = `Run #${a.number} vs #${b.number}`;
      for (const [pid, byM] of Object.entries(a.entries || {})) for (const [m, e] of Object.entries(byM)) {
        const old = b.entries && b.entries[pid] && b.entries[pid][m]; if (!old || !pText[pid]) continue;
        const now = (e.b || []).find((x) => x[0] === me.name), was = (old.b || []).find((x) => x[0] === me.name);
        if (was && !now) out.push({ sev: 'critical', title: `${S.modelLabel(m)} stopped mentioning you for "${pText[pid]}"`, when: tag, at: a.startedAt });
        else if (!was && now) out.push({ sev: 'info', title: `${S.modelLabel(m)} now mentions you (#${now[1]}) for "${pText[pid]}"`, when: tag, at: a.startedAt });
        else if (was && now && now[1] - was[1] >= 2) out.push({ sev: 'warning', title: `You dropped from #${was[1]} to #${now[1]} in ${S.modelLabel(m)} for "${pText[pid]}"`, when: tag, at: a.startedAt });
      }
      const A = S.agg(a), B = S.agg(b);
      const ra = S.brandRow(A, me.name), rb = S.brandRow(B, me.name);
      if (ra.sov != null && rb.sov != null && Math.abs(ra.sov - rb.sov) >= 5) out.push({ sev: ra.sov < rb.sov ? 'warning' : 'info', title: `Your share of voice ${ra.sov < rb.sov ? 'fell' : 'rose'} ${Math.abs(ra.sov - rb.sov).toFixed(1)} pts to ${ra.sov.toFixed(1)}%`, when: tag, at: a.startedAt });
      (ws().competitors || []).forEach((c) => { const d = U.cleanDomain(c.domain); const x = (A.domains[d] || {}).a || 0, y = (B.domains[d] || {}).a || 0; if (x - y >= 3) out.push({ sev: 'warning', title: `${d} cited in ${x - y} more answers than last run`, when: tag, at: a.startedAt }); });
    }
    const [au, bu] = S.st.audits;
    if (au && bu && au.overall != null && bu.overall != null && au.overall !== bu.overall) out.push({ sev: au.overall < bu.overall ? 'warning' : 'info', title: `Site audit score ${au.overall < bu.overall ? 'down' : 'up'} ${Math.abs(au.overall - bu.overall)} points to ${au.overall}`, when: fmtDate(au.at) + ' audit', at: au.at });
    (au && au.critical || []).forEach((c) => out.push({ sev: 'critical', title: c, when: fmtDate(au.at) + ' audit', at: au.at }));
    const rank = { critical: 0, warning: 1, info: 2 };
    return out.sort((x, y) => rank[x.sev] - rank[y.sev] || y.at - x.at);
  }
  function alertsCard(compact) {
    const list = computeAlerts(); const shown = compact ? list.slice(0, 5) : list;
    const cls = { critical: 'b-bad', warning: 'b-warn', info: 'b-info' };
    return card('Alerts', 'Worked out from the last two runs and audits', shown.length ? `<div class="card-b" style="display:flex;flex-direction:column;gap:12px">${shown.map((a) => `<div style="display:flex;gap:10px;align-items:flex-start"><span class="badge ${cls[a.sev]}">${a.sev}</span><span style="min-width:0"><span style="display:block;font-weight:500;line-height:1.35">${esc(a.title)}</span><span class="small muted">${esc(a.when)}</span></span></div>`).join('')}${compact && list.length > 5 ? `<a href="#alerts" class="small">See all ${list.length}</a>` : ''}</div>` : '<div class="empty">Nothing to flag yet. Alerts appear after two runs.</div>', '', 'alerts', compact ? 'col1' : '');
  }

  Object.assign(VX, { computeAlerts, alertsCard });
}
