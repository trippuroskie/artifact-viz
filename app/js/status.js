// Status line: a short, live summary for each tab (terminal-style), its expandable panel, and the Account sheet.
window.STL = (() => {
  const { esc, icon, ago, fmtDate } = U;
  const ui = window.UI;
  const ws = () => S.st.ws;
  const me = () => S.brandsOf(ws())[0];
  const d = (t) => `<span class="d">${t}</span>`;
  const dot = d(' · ');
  const runsSorted = () => S.doneRuns().sort((a, b) => a.startedAt - b.startedAt);
  const liveRun = () => S.st.runs.find((r) => S.isLive(r));
  const stopped = () => S.st.runs.find((r) => S.statusOf(r) === 'interrupted' && R.missingOf(r).length && r.source !== 'scheduled');
  const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hh = (h) => String(h).padStart(2, '0') + ':00';
  const nextOf = (kind) => { const sc = S.st.schedules[kind]; if (!sc) return ''; return sc.cadence === 'daily' ? `daily ${hh(sc.hour)}` : `${DOWS[sc.dow]} ${hh(sc.hour)}`; };

  function sov() {
    const runs = runsSorted(); const L = runs[runs.length - 1]; if (!L) return null;
    const P = runs[runs.length - 2]; const A = S.agg(L); const brands = S.brandsOf(ws());
    const rows = brands.map((b) => ({ n: b.name, v: S.brandRow(A, b.name).sov ?? 0 })).sort((a, b) => b.v - a.v);
    const v = S.brandRow(A, me().name).sov; const pv = P ? S.brandRow(S.agg(P), me().name).sov : null;
    const hist = runs.slice(-8).map((r) => S.brandRow(S.agg(r), me().name).sov ?? 0);
    return { L, A, v, delta: v != null && pv != null ? v - pv : null, rank: rows.findIndex((r) => r.n === me().name) + 1, n: rows.length, leader: rows[0], hist };
  }
  const deltaTxt = (x, dp = 1) => (x == null || Math.abs(x) < 0.05 ? '' : ` <span class="${x < 0 ? 'dn' : 'up'}">${x < 0 ? '↓' : '↑'}${Math.abs(x).toFixed(dp)}</span>`);
  function spark(hist, cls = '') {
    if (!hist || hist.length < 2) return '';
    const mx = Math.max(...hist, 1); const w = hist.length * 6;
    return `<svg class="spk ${cls}" width="${w}" height="14" viewBox="0 0 ${w} 14" aria-hidden="true">${hist.map((v, i) => { const h = Math.max(2, Math.round((v / mx) * 14)); return `<rect x="${i * 6}" y="${14 - h}" width="4" height="${h}" rx="1" fill="${i === hist.length - 1 ? 'var(--tint)' : 'currentColor'}"/>`; }).join('')}</svg>`;
  }

  // What the line says on each tab. Returns { html, label } where label is the plain-text version for screen readers.
  function line(route) {
    const W = ws(); if (!W) return null;
    const lr = liveRun();
    if (lr) {
      const mine = R.live.running && R.live.runId === lr.id;
      const t0 = lr.resumedAt || lr.startedAt; const secs = Math.max(0, Math.round((Date.now() - t0) / 1000));
      const el = `${Math.floor(secs / 60)}m${String(secs % 60).padStart(2, '0')}s`;
      const what = mine && R.live.asking ? `Asking ${S.modelLabel(R.live.asking).split(' ')[0]}…` : lr.source === 'scheduled' ? 'Scheduled run…' : `Run #${lr.number}…`;
      return { html: `<span class="ast" aria-hidden="true">✻</span>${esc(what)} ${d(`${lr.done}/${lr.total} · ${el}`)}`, label: `${what} ${lr.done} of ${lr.total} answers`, live: lr };
    }
    const st = stopped();
    if (st && (route === 'home' || route === 'runs')) return { html: `<span class="warn">⚠</span> Run #${st.number} stopped${dot}${R.missingOf(st).length} left${dot}<span class="lnk">Resume</span>`, label: `Run ${st.number} stopped, ${R.missingOf(st).length} answers left`, stopped: st };
    const s = sov();
    if (['home', 'competitors', 'topics', 'models'].includes(route)) {
      if (!s) return { html: 'No runs yet' + dot + d('tap ▶ to start'), label: 'No runs yet' };
      return { html: `SoV ${s.v == null ? '—' : s.v.toFixed(1) + '%'}${deltaTxt(s.delta)}${dot}#${s.rank}/${s.n}${s.hist.length > 1 ? dot + `<span class="d">${spark(s.hist)}</span>` : ''}`, label: `Share of voice ${s.v == null ? 'unknown' : s.v.toFixed(1) + ' percent'}, rank ${s.rank} of ${s.n}` };
    }
    if (route === 'prompts') {
      const t = S.st.prompts.filter((p) => p.tracking !== false).length; const b = S.brandedIds().size;
      return { html: `${t} tracked${b ? dot + `${b} name${b === 1 ? 's' : ''} you` : ''}${s ? dot + `run #${s.L.number}` : ''}`, label: `${t} prompts tracked` };
    }
    if (route === 'citations') {
      if (!s) return { html: 'No citations yet', label: 'No citations yet' };
      const top = Object.entries(s.A.domains).sort((a, b) => b[1].a - a[1].a)[0]; const n = Object.values(s.A.domains).reduce((t, x) => t + x.c, 0);
      return { html: `${n} citation${n === 1 ? '' : 's'}${top ? dot + 'top ' + esc(top[0]) : ''}`, label: `${n} citations` };
    }
    if (route === 'runs') {
      const last = S.st.runs[0]; const nx = nextOf('runs');
      return { html: last ? `Last #${last.number}${dot}${esc(ago(last.finishedAt || last.startedAt))}${nx ? dot + 'next ' + nx : ''}` : 'No runs yet', label: 'Runs' };
    }
    if (route === 'audit') {
      const a = V.auditResult(S.st.audits[0]); const p = V.auditResult(S.st.audits[1]); const nx = nextOf('audits');
      if (!a || a.overall == null) return { html: `No audit yet${nx ? dot + 'next ' + nx : ''}`, label: 'No audit yet' };
      return { html: `GEO ${a.overall}/100${p && p.overall != null ? deltaTxt(a.overall - p.overall, 0) : ''}${nx ? dot + 'next ' + nx : ''}`, label: `Site score ${a.overall} of 100` };
    }
    if (route === 'recommendations') {
      const c = V.recCounts ? V.recCounts() : null;
      return c ? { html: `${c.open} open${c.gain ? dot + `<span class="up">+${c.gain} pts</span> possible` : ''}`, label: `${c.open} open recommendations` } : { html: 'Recommendations', label: 'Recommendations' };
    }
    if (route === 'alerts') {
      const al = V.computeAlerts(); const cr = al.filter((a) => a.sev === 'critical').length;
      return { html: al.length ? `${cr ? `<span class="dn">${cr} critical</span>` + dot : ''}${al.length} total` : 'All clear', label: `${al.length} alerts` };
    }
    if (route === 'configure') {
      return { html: `${esc(W.brand.name)}${dot}${S.st.prompts.length} prompts${dot}${(W.models || []).length} models`, label: 'Settings' };
    }
    return null;
  }

  // The one action for each tab (or the progress ring while a run is going).
  function action(route, ln) {
    if (ln && ln.live) {
      const r = ln.live; const C = 2 * Math.PI * 14; const f = r.total ? (r.done + (r.failed || 0)) / r.total : 0;
      return `<a class="stl-ring" href="#runs" aria-label="Run in progress: ${r.done} of ${r.total} answers. Open Runs."><svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><circle cx="17" cy="17" r="14" fill="none" stroke="var(--fill2)" stroke-width="3.2"/><circle cx="17" cy="17" r="14" fill="none" stroke="var(--tint)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}"/></svg><b>${r.done}</b></a>`;
    }
    const ro = S.st.canWrite === false;
    const b = (ic, act, label, solid, v = '') => `<button class="stl-btn ${solid ? 'solid' : ''}" data-act="${act}"${v ? ` data-v="${v}"` : ''} aria-label="${label}" ${ro ? 'disabled' : ''}>${icon(ic)}</button>`;
    if (['home', 'competitors', 'topics', 'models'].includes(route)) return `<a class="stl-btn solid" href="#runs" aria-label="Run prompts">${icon('play')}</a>`;
    if (route === 'prompts') return b('plus', 'stlAdd', 'Add prompt');
    if (route === 'audit') return b('refresh', 'stlAudit', 'Run site audit');
    if (route === 'recommendations') return b('sparkle', 'makePlan', "Write Claude's action plan");
    if (route === 'citations') return '';
    return '';
  }

  function capsule(route) {
    const ln = line(route); if (!ln) return '';
    const crit = V.computeAlerts().filter((a) => a.sev === 'critical').length;
    const meName = S.st.me ? (S.st.names[S.st.me] || 'You') : 'Viewer';
    const bar = ln.live ? `<span class="stl-bar" style="width:${ln.live.total ? Math.round(((ln.live.done + (ln.live.failed || 0)) / ln.live.total) * 100) : 0}%"></span>` : '';
    const txtAct = ln.stopped ? `data-act="resumeRun" data-v="${esc(ln.stopped.id)}"` : 'data-act="stlToggle"';
    return `<div class="stl ${ui.stlOpen ? 'open' : ''}" role="region" aria-label="Status">
      <button class="stl-txt" ${txtAct} aria-expanded="${!!ui.stlOpen}" aria-label="${esc(ln.label)}${ln.stopped ? '. Resume run' : '. Show status'}"><span class="stl-t" aria-hidden="true">${ln.html}</span>${ln.stopped ? '' : '<span class="chev" aria-hidden="true">▾</span>'}</button>
      ${action(route, ln)}
      <button class="stl-av" data-act="acctToggle" aria-label="Account${crit ? `, ${crit} critical alert${crit === 1 ? '' : 's'}` : ''}">${esc(meName.slice(0, 2).toUpperCase())}${crit ? '<span class="stl-dot"></span>' : ''}</button>${bar}</div>`;
  }

  function panel() {
    if (!ui.stlOpen) return '';
    const W = ws(); const s = sov(); const k = (t) => `<span class="k">${t}</span>`;
    const row = (label, body) => `<div class="r">${k(label)}<span>${body}</span></div>`;
    const rows = [];
    if (s) {
      rows.push(row('share', `${s.v == null ? '—' : s.v.toFixed(1) + '%'}${deltaTxt(s.delta)} ${spark(s.hist, 'pan')}`));
      rows.push(row('rank', `#${s.rank} of ${s.n} ${k('· ' + (s.rank === 1 ? 'you lead' : 'leader ' + esc(s.leader.n)))}`));
      (s.L.models || []).forEach((m) => { const v = S.brandRow(S.agg(s.L, { model: m }), me().name).vis; rows.push(row(esc(S.modelLabel(m).split(' ')[0].toLowerCase()), `<span class="bar"><i style="width:${v || 0}%"></i></span>${v == null ? '—' : Math.round(v) + '%'} ${k('mention you')}`)); });
    } else rows.push(row('share', k('no runs yet')));
    const a = V.auditResult(S.st.audits[0]);
    rows.push(row('site', a && a.overall != null ? `GEO ${a.overall}/100 ${k('· ' + esc(a.label.toLowerCase()))}` : k('no audit yet')));
    const nr = nextOf('runs'), na = nextOf('audits');
    rows.push(row('next', nr || na ? `${nr ? 'runs ' + nr : ''}${nr && na ? ' ' + k('·') + ' ' : ''}${na ? 'audit ' + na : ''}` : k('nothing scheduled')));
    const al = V.computeAlerts(); const cr = al.filter((x) => x.sev === 'critical').length;
    rows.push(row('alerts', al.length ? `<a href="#alerts">${cr ? `<span class="dn">${cr} critical</span>` : al.length + ' total'}</a> ${k('· tap to open')}` : k('all clear')));
    const b = S.brandedIds().size;
    return `<div class="stl-scrim" data-act="stlToggle"></div><div class="stl-panel" role="dialog" aria-label="Status"><div class="h"><span><b aria-hidden="true">✻</b> ${esc(W.brand.name.toLowerCase())} · status</span><span>${s ? 'run #' + s.L.number : ''}</span></div>${rows.join('')}${b ? `<div class="hint">${S.st.includeBranded ? 'Counting' : 'Unprompted only ·'} ${b} prompt${b === 1 ? '' : 's'} naming ${esc(W.brand.name)}${S.st.includeBranded ? '' : ' left out'}</div>` : ''}</div>`;
  }

  function account() {
    if (!ui.acctOpen) return '';
    const W = ws(); const meName = S.st.me ? (S.st.names[S.st.me] || 'You') : 'Viewer';
    const al = V.computeAlerts(); const cr = al.filter((x) => x.sev === 'critical').length;
    const ic = (n, c) => `<span class="ic" style="background:${c}">${icon(n)}</span>`;
    const chev = `<span class="chev">${icon('chevR', 's14')}</span>`;
    const nr = nextOf('runs');
    const b = S.brandedIds().size;
    return `<div class="sheet-scrim acct-scrim" data-act="acctToggle"></div><div class="acct" role="dialog" aria-modal="true" aria-label="Account"><div class="grab" aria-hidden="true"></div>
      <div class="acct-h"><b>Account</b><button class="lnk-btn" data-act="acctToggle">Done</button></div>
      <div class="grp"><div class="me"><span class="stl-av lg">${esc(meName.slice(0, 2).toUpperCase())}</span><span><b>${esc(meName)}</b><span>${S.st.canWrite === false ? 'Can view' : 'Can edit'} · ${esc(W.name || W.brand.name)} workspace</span></span></div></div>
      <div class="grp">
        <a class="row" href="#alerts">${ic('help', '#FF3B30')}<span class="t">Alerts</span>${cr ? `<span class="cnt">${cr}</span>` : `<span class="v">${al.length || 'None'}</span>`}${chev}</a>
        <a class="row" href="#runs" data-act="acctGo" data-v="sched-runs">${ic('clock', '#5856D6')}<span class="t">Schedules</span><span class="v">${nr ? esc(nr) : 'Off'}</span>${chev}</a>
        <a class="row" href="#citations">${ic('globe', '#30B0C7')}<span class="t">Citations</span>${chev}</a>
        <a class="row" href="#recommendations">${ic('sparkle', '#FF9500')}<span class="t">Recommendations</span>${chev}</a></div>
      ${b ? `<div class="grp"><label class="row"><span class="t">Count prompts that name you</span><span class="switch"><input type="checkbox" role="switch" data-act="branded" ${S.st.includeBranded ? 'checked' : ''} aria-label="Count prompts that name you"><span></span></span></label></div><p class="foot">${b} prompt${b === 1 ? '' : 's'} name${b === 1 ? 's' : ''} ${esc(W.brand.name)}. Left out, share of voice shows only mentions Claude made unprompted.</p>` : ''}
      <div class="grp"><a class="row" href="#configure">${ic('settings', '#8E8E93')}<span class="t">Workspace settings</span>${chev}</a></div>
      <p class="acct-sec">About</p>
      <div class="grp"><a class="row ghrow" href="${U.REPO_URL}" target="_blank" rel="noopener noreferrer"><span class="ic" style="background:#24292f">${U.GH_ICON}</span><span class="t">Source code<small>Open source on GitHub, MIT License</small></span><span class="chev">${icon('ext', 's14')}</span></a></div></div>`;
  }

  const runState = () => (liveRun() ? 'live' : stopped() ? 'stopped' : null);
  return { capsule, panel, account, line, runState, action };
})();
