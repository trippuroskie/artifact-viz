// Shell, hash routing and every button's action.
{
  const { esc, icon, $, $$ } = U;
  const ui = window.UI;
  const ROUTES = {
    home: ['Home', 'home'], competitors: ['Competitors', null], topics: ['Topics', null], models: ['Models', null],
    prompts: ['Prompts', 'activity'], citations: ['Citations', 'globe'], recommendations: ['Recommendations', 'sparkle'], runs: ['Runs', 'play'],
    audit: ['Site Audit', 'steth'], alerts: ['Alerts', 'help'], configure: ['Settings', 'settings']
  };
  const OVERVIEW = ['home', 'competitors', 'topics', 'models'];
  const routeFromHash = () => { const h = location.hash.replace('#', ''); return ROUTES[h] ? h : 'home'; };

  // ---------- shell ----------
  function shell() {
    const W = S.st.ws; const r = ui.route; const crit = W ? V.computeAlerts().filter((a) => a.sev === 'critical').length : 0;
    const link = (k, sub) => `<a href="#${k}" class="${r === k ? 'on' : ''}"${r === k ? ' aria-current="page"' : ''}>${!sub && ROUTES[k][1] ? icon(ROUTES[k][1]) : ''}<span>${ROUTES[k][0]}</span>${k === 'alerts' && crit ? `<span class="badge b-bad" style="margin-left:auto">${crit}</span>` : ''}</a>`;
    const open = OVERVIEW.includes(r);
    const meName = S.st.me ? (S.st.names[S.st.me] || 'You') : 'Viewer';
    return `${W ? deskSide(r, crit) : `<aside class="side" id="side" aria-label="Main navigation"><div class="logo"><span class="wordmark">Viz</span></div></aside>`}<div class="scrim" data-act="nav"></div><div class="rscrim" data-act="rail"></div>
    <div class="main"><header class="top"><div class="crumbs">${W ? `<button class="rbtn only-d" data-act="rail" aria-label="${railMode() === 'full' ? 'Collapse sidebar' : 'Expand sidebar'}" aria-controls="side" aria-expanded="${railMode() !== 'rail'}" title="${railMode() === 'full' ? 'Collapse sidebar' : 'Expand sidebar'}">${icon('menu2')}</button>` : ''}${W ? '' : '<span hidden>'}<button class="iconbtn only-m" data-act="nav" aria-label="Open menu" aria-controls="side" aria-expanded="${ui.navOpen}">${icon('menu')}</button>${W ? '' : '</span>'}${W ? `<span class="ws">${esc(W.name || W.brand.name)}</span><span class="ws-sep">${icon('chevR', 's14')}</span><b>${esc(ROUTES[r][0])}</b>` : '<b>Viz</b>'}</div>
      ${W ? (() => { const ln = STL.line(r); return ln ? `<div class="stl-d"><button class="stl-inline" data-act="${ln.stopped ? 'resumeRun' : 'stlToggle'}"${ln.stopped ? ` data-v="${esc(ln.stopped.id)}"` : ''} aria-expanded="${!!ui.stlOpen}" aria-label="${esc(ln.label)}"><span aria-hidden="true">${ln.html}</span>${ln.stopped ? '' : '<span class="chev" aria-hidden="true">▾</span>'}</button>${STL.action(r, ln)}</div>` : '<span></span>'; })() : ''}
      ${W ? `<div class="top-r only-d"><button class="stl-av" data-act="acctToggle" aria-expanded="${!!ui.acctOpen}" aria-label="Account${crit ? `, ${crit} critical alert${crit === 1 ? '' : 's'}` : ''}">${esc(meName.slice(0, 2).toUpperCase())}${crit ? '<span class="stl-dot"></span>' : ''}</button></div>` : ''}</header>
      <main class="content" id="content"></main></div>
    ${W && !ui.navOpen ? `<button class="fab-menu" data-act="nav" aria-label="Open menu" aria-controls="pd" aria-expanded="false">${icon('menu2')}</button>` + STL.capsule(r) + STL.panel() + STL.account() : ''}
    ${W ? phoneDrawer(r, crit) : ''}
    ${W ? (() => { const rs = STL.runState();
      const tab = (k, ic, l) => { const on = r === k || (k === 'home' && OVERVIEW.includes(r)); const b = k === 'runs' && rs ? `<span class="tb-dot ${rs}" aria-hidden="true"></span>` : '';
        return `<a href="#${k}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''} aria-label="${l}${k === 'runs' && rs ? (rs === 'live' ? ', run in progress' : ', a run stopped') : ''}" title="${l}"><span class="tb-ic">${icon(ic)}${b}</span></a>`; };
      return `<nav class="tabbar" aria-label="Sections">${tab('home', 'home', 'Home')}${tab('prompts', 'activity', 'Prompts')}${tab('runs', 'play', 'Runs')}${tab('audit', 'steth', 'Site audit')}${(() => { const n = V.recCounts().open; const on = r === 'recommendations'; return `<a href="#recommendations" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''} aria-label="Recommendations${n ? `, ${n} open` : ''}" title="Recommendations"><span class="tb-ic">${icon('sparkle')}${n ? '<span class="tb-dot recs" aria-hidden="true"></span>' : ''}</span></a>`; })()}</nav>`; })() : ''}`;
  }
  // Desktop sidebar: the phone menu at desktop size, or a 72px icon rail.
  const RAIL_KEY = 'ciited-lite-rail';
  let railPref = null; try { railPref = localStorage.getItem(RAIL_KEY); } catch (e) { /* storage blocked */ }
  function railMode() { const w = innerWidth; if (w <= 900) return 'phone'; if (w < 1200) return ui.railOpen ? 'over' : 'rail'; return railPref === 'rail' ? 'rail' : 'full'; }
  function applyRail() { const app = $('#app'); if (!app) return; const m = railMode(); app.classList.toggle('is-rail', m === 'rail'); app.classList.toggle('rail-over', m === 'over'); }
  function deskSide(r, crit) {
    const W = S.st.ws; const rs = STL.runState(); const recs = V.recCounts().open;
    const big = [['home', 'home', 'Home'], ['prompts', 'activity', 'Prompts'], ['runs', 'play', 'Runs'], ['audit', 'steth', 'Site audit'], ['recommendations', 'sparkle', 'Recommendations']];
    const on = (k) => r === k;
    const cur = (k) => (on(k) ? ' class="on" aria-current="page"' : '');
    const dot = (k) => (k === 'runs' && rs ? `<i class="sb-dot ${rs}" aria-hidden="true"></i>` : k === 'recommendations' && recs ? '<i class="sb-dot recs" aria-hidden="true"></i>' : '');
    const extra = (k) => (k === 'runs' && rs ? (rs === 'live' ? ', run in progress' : ', a run stopped') : k === 'recommendations' && recs ? `, ${recs} open` : '');
    const me = S.brandsOf(W)[0];
    const runs = S.doneRuns().sort((a, b) => (b.number || 0) - (a.number || 0)).slice(0, 5);
    const fmt = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `<aside class="side sb" id="side" aria-label="Main navigation">
      <div class="sb-ws"><span class="av" title="${esc(W.name || W.brand.name)}">${esc((W.name || W.brand.name || '?')[0])}</span><span class="sb-t"><b>${esc(W.name || W.brand.name)}</b><span>Shared workspace</span></span></div>
      <nav class="sb-main" aria-label="Sections">${big.map(([k, ic, l]) => `<a href="#${k}"${cur(k)} title="${l}" aria-label="${l}${extra(k)}"><span class="sb-ic">${icon(ic)}${dot(k)}</span><span class="sb-l">${l}</span></a>`).join('')}</nav>
      <div class="sb-more">
        <p class="sb-h">Insights</p>
        <nav class="sb-list" aria-label="Insights">${[['competitors', 'Competitors'], ['topics', 'Topics'], ['models', 'Models'], ['citations', 'Citations'], ['alerts', 'Alerts']].map(([k, l]) => `<a href="#${k}"${cur(k)}><span>${l}</span>${k === 'alerts' && crit ? `<span class="badge b-bad">${crit}</span>` : ''}</a>`).join('')}</nav>
        ${runs.length ? `<p class="sb-h">Recent runs</p><nav class="sb-list" aria-label="Recent runs">${runs.map((x) => { const v = me ? S.brandRow(S.agg(x), me.name).sov : null; return `<a href="#runs"><span>Run #${x.number}</span><span class="sb-m">${fmt(x.startedAt)}${v != null ? ` · ${v.toFixed(1)}%` : ''}</span></a>`; }).join('')}</nav>` : ''}
      </div>
      <div class="sb-foot"><a class="sb-new" href="#runs" title="New run" aria-label="New run">${icon('pencil')}<span>New run</span></a><div class="sb-tools"><button data-act="pdSearch" aria-label="Search prompts" title="Search prompts">${icon('search')}</button><a href="#configure" aria-label="Settings" title="Settings"${r === 'configure' ? ' class="on" aria-current="page"' : ''}>${icon('gear')}</a></div></div>
    </aside>`;
  }
  // Phone menu: big primary sections, then a quieter list, recent runs, and a floating New / search / settings row.
  function phoneDrawer(r, crit) {
    const W = S.st.ws; const big = [['home', 'home', 'Home'], ['prompts', 'activity', 'Prompts'], ['runs', 'play', 'Runs'], ['audit', 'steth', 'Site audit'], ['recommendations', 'sparkle', 'Recommendations']];
    const on = (k) => r === k || (k === 'home' && OVERVIEW.includes(r) && r === 'home');
    const cur = (k) => (on(k) ? ' class="on" aria-current="page"' : '');
    const me = S.brandsOf(W)[0];
    const runs = S.doneRuns().sort((a, b) => (b.number || 0) - (a.number || 0)).slice(0, 6);
    const fmt = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `<div class="pd${ui.navOpen ? ' open' : ''}" id="pd" role="dialog" aria-modal="true" aria-label="Menu"${ui.navOpen ? '' : ' inert aria-hidden="true"'}>
      <div class="pd-scroll">
        <div class="pd-ws"><span class="av">${esc((W.name || W.brand.name || '?')[0])}</span><span><b>${esc(W.name || W.brand.name)}</b><span>Shared workspace</span></span><button class="pd-x" data-act="nav" aria-label="Close menu">${icon('x')}</button></div>
        <nav class="pd-main" aria-label="Sections">${big.map(([k, ic, l]) => `<a href="#${k}"${cur(k)}>${icon(ic)}<span>${l}</span></a>`).join('')}</nav>
        <p class="pd-h">Insights</p>
        <nav class="pd-list" aria-label="Insights">${[['competitors', 'Competitors'], ['topics', 'Topics'], ['models', 'Models'], ['citations', 'Citations'], ['alerts', 'Alerts']].map(([k, l]) => `<a href="#${k}"${cur(k)}><span>${l}</span>${k === 'alerts' && crit ? `<span class="badge b-bad">${crit}</span>` : ''}</a>`).join('')}</nav>
        ${runs.length ? `<p class="pd-h">Recent runs</p><nav class="pd-list" aria-label="Recent runs">${runs.map((x) => { const v = me ? S.brandRow(S.agg(x), me.name).sov : null; return `<a href="#runs"><span>Run #${x.number}</span><span class="pd-m">${fmt(x.startedAt)}${v != null ? ` · ${v.toFixed(1)}% SoV` : ''}</span></a>`; }).join('')}</nav>` : ''}
      </div>
      <div class="pd-foot"><a class="pd-new" href="#runs">${icon('pencil')}<span>New run</span></a><div class="pd-tools"><button data-act="pdSearch" aria-label="Search prompts">${icon('search')}</button><a href="#configure" aria-label="Settings">${icon('gear')}</a></div></div>
    </div>`;
  }
  function content() {
    const st = S.st;
    if (st.offline) return `<div class="empty">${icon('help')}<p>The shared workspace isn't available in this view. Open the page on claude.ai to use it.</p></div>`;
    if (st.ws === undefined) return `${st.slow ? `<div class="notice info">${icon('clock', 's14')}<span>Still loading the shared workspace. Check your connection.</span></div>` : ''}<div class="kpis">${'<div class="skel" style="height:96px"></div>'.repeat(4)}</div><div class="skel" style="height:320px"></div>`;
    if (st.ws === null) return V.onboarding();
    return (V[ui.route === 'configure' ? 'settings' : ui.route] || V.home)();
  }

  // Re-rendering keeps focus, caret and scroll so a teammate's change never interrupts typing.
  let built = false;
  function render() {
    const app = $('#app');
    // Focus survives a re-render (a teammate's change redraws the page): find the same control again by id, field or action.
    const key = (el) => el && (el.id ? '#' + CSS.escape(el.id) : el.dataset.draft ? `[data-draft="${el.dataset.draft}"]` : el.dataset.f ? `[data-f="${el.dataset.f}"]` : el.dataset.act ? `[data-act="${CSS.escape(el.dataset.act)}"]` + (el.dataset.v != null ? `[data-v="${CSS.escape(el.dataset.v)}"]` : '') : el.tagName === 'A' && el.getAttribute('href') ? `${el.closest('.tabbar') ? '.tabbar ' : el.closest('.nav') ? '.nav ' : el.closest('.sb') ? '.sb ' : ''}a[href="${CSS.escape(el.getAttribute('href'))}"]` : null);
    const a = document.activeElement; const k = app.contains(a) ? key(a) : null;
    const sel = k && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
    const scrolls = $$('.tw, .answer', app).map((e) => e.scrollLeft + ',' + e.scrollTop);
    const sheetTop = ($('#detail.sheet', app) || {}).scrollTop || 0;
    app.className = 'app' + (ui.navOpen ? ' nav-open' : '');
    app.innerHTML = shell(); applyRail();
    ui.after = null;
    $('#content').innerHTML = (S.st.ws ? `<h1 class="ltitle">${esc(ROUTES[ui.route][0])}</h1>` : '') + content();
    document.documentElement.classList.toggle('has-lt', !!S.st.ws);
    if (ui.after) try { ui.after(); } catch (e) { console.warn(e); }
    if (S.st.ws && (ui.route === 'runs' || ui.route === 'audit') && !ui.sched.state) SCH.load();
    document.documentElement.classList.toggle('lock', !!(ui.sheetOpen || ui.acctOpen));
    if (ui.sheetOpen) { const sh = $('#detail.sheet', app); if (sh && !ui.sheetAnim) sh.scrollTop = sheetTop; }
    ui.sheetAnim = false;
    $$('.tw, .answer', app).forEach((e, i) => { if (scrolls[i]) { const [x, y] = scrolls[i].split(','); e.scrollLeft = +x; e.scrollTop = +y; } });
    if (k) { const n = $(k, app); if (n) { n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
    if (!built) { built = true; }
  }

  // ---------- drafts ----------
  function setPath(path, el) {
    const parts = path.split('.'); let o = ui.draft;
    for (let i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = {}; o = o[parts[i]]; }
    const last = parts[parts.length - 1];
    if (el.type === 'checkbox' && el.value && el.value !== 'on') { const arr = Array.isArray(o[last]) ? o[last] : (o[last] = []); const i = arr.indexOf(el.value); if (el.checked && i < 0) arr.push(el.value); if (!el.checked && i >= 0) arr.splice(i, 1); }
    else if (el.type === 'checkbox') o[last] = el.checked;
    else if (el.type === 'range' || el.type === 'number') o[last] = Number(el.value);
    else o[last] = el.value;
    snap();
  }
  function snap() { try { window.claude && claude.hot && claude.hot.snapshot(() => ({ draft: ui.draft, f: ui.f, q: ui.q, auditRoute: ui.auditRoute, settingsTab: ui.settingsTab, includeBranded: S.st.includeBranded })); } catch (e) {} }

  // ---------- writes ----------
  const db = () => S.st.db;
  const guard = () => { if (S.st.canWrite === false) { U.toast('You have view-only access to this workspace.', true); return false; } return true; };
  const writeErr = (e) => { console.warn(e); U.toast(e && e.code === 'permission_denied' ? 'You do not have edit access.' : e && e.code === 'too_large' ? 'That is too large to save.' : 'Could not save. Try again.', true); };
  const cleanComps = (list) => list.map((c) => ({ id: c.id || U.uid(), name: String(c.name || '').trim().slice(0, 80), domain: U.cleanDomain(c.domain).slice(0, 120), aliases: String(c.aliases || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6) })).filter((c) => c.name).slice(0, 8);

  async function addPrompts(list) {
    const have = new Set(S.st.prompts.map((p) => p.text.trim().toLowerCase()));
    let n = 0; const base = Date.now();
    for (const p of list) {
      const text = String(p.text || '').trim().slice(0, 500); if (!text || have.has(text.toLowerCase())) continue; have.add(text.toLowerCase());
      await db().collection('prompts').doc('p' + U.uid()).set({ text, topic: String(p.topic || 'General').trim().slice(0, 40) || 'General', tracking: true, createdAt: base + n, createdBy: S.st.me || null });
      n++;
    }
    return n;
  }
  async function saveAudit(route, f) {
    const W = S.st.ws; const s = A.score(f);
    if (s.overall == null) { U.toast('Nothing could be checked. Try another route.', true); return; }
    await db().collection('audits').doc('a' + U.uid()).set({ domain: U.cleanDomain(W.brand.domain), at: Date.now(), by: S.st.me || null, route, overall: s.overall, label: s.label, critical: s.critical, result: s });
    U.toast(`Audit saved: ${s.overall}/100`);
  }
  const busy = async (label, fn) => { ui.auditBusy = true; ui.auditStep = label; render(); try { await fn((t) => { ui.auditStep = t; render(); }); } catch (e) { console.warn(e); onAuditErr(e); } finally { ui.auditBusy = false; ui.auditStep = ''; render(); } };
  function onAuditErr(e) {
    const c = e && e.code;
    if (c === 'server_not_connected' || c === 'not_in_manifest' || c === 'unavailable') { ui.connector = 'missing'; U.toast(`${A.SERVER} isn't connected. Connect it on claude.ai, or use another route.`, true); }
    else if (c === 'not_granted' || c === 'denied') U.toast('The connector was not allowed for this page.', true);
    else if (c === 'rate_limited') U.toast(R.errCopy(e), true);
    else U.toast((e && e.message && !c) ? e.message : 'The audit could not finish. Try again or use another route.', true);
  }
  function csv() {
    const runs = S.doneRuns().sort((a, b) => a.startedAt - b.startedAt); const brands = S.brandsOf(S.st.ws);
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['run', 'date', ...brands.map((b) => b.name + ' SoV %')].map(q).join(',')].concat(runs.map((r) => { const a = S.agg(r, ui.f); return [r.number, new Date(r.startedAt).toLocaleDateString(), ...brands.map((b) => { const v = S.brandRow(a, b.name).sov; return v == null ? '' : v.toFixed(1); })].map(q).join(','); }));
    U.copy(rows.join('\n')).then((ok) => ok || U.toast('Copy was blocked by the browser.', true));
  }

  const ACT = {
    nav() { ui.navOpen = !ui.navOpen; render(); if (ui.navOpen) { const a = $('.pd .pd-main a'); a && matchMedia('(max-width:900px)').matches && a.focus({ preventScroll: true }); } else { const b = $('.fab-menu'); b && b.focus({ preventScroll: true }); } },
    rail() { if (innerWidth < 1200) ui.railOpen = !ui.railOpen; else { railPref = railMode() === 'rail' ? 'full' : 'rail'; try { localStorage.setItem(RAIL_KEY, railPref); } catch (e) { /* storage blocked */ } } render(); const b = $('.rbtn'); b && b.focus({ preventScroll: true }); },
    pdSearch() { ui.navOpen = false; const go = () => { const q = $('[data-f="q"]'); q && q.focus(); }; if (ui.route === 'prompts') { render(); go(); } else { ui.afterFocus = '[data-f="q"]'; location.hash = 'prompts'; } },
    view(el) { ui.view = el.dataset.v; render(); },
    csv,
    topic(el) { ui.f.topic = el.dataset.v; location.hash = 'prompts'; },
    selPrompt(el) {
      ui.selPrompt = el.dataset.v;
      if (innerWidth <= 900) { ui.sheetOpen = true; ui.sheetAnim = true; ui.sheetFrom = el.dataset.v; render(); const x = $('#detail .sheet-x'); x && x.focus({ preventScroll: true }); return; }
      render();
    },
    sheetClose() { closeSheet(); },
    stlToggle() { ui.stlOpen = !ui.stlOpen; ui.acctOpen = false; render(); if (ui.stlOpen) { const pn = $('.stl-panel a, .stl-panel'); pn && pn.focus && pn.focus({ preventScroll: true }); } else { const t = $('.stl-txt'); t && t.focus({ preventScroll: true }); } },
    acctToggle() { const was = ui.acctOpen; ui.acctOpen = !ui.acctOpen; ui.stlOpen = false; render(); if (!was) { const x = $('.acct .lnk-btn'); x && x.focus({ preventScroll: true }); } else { const a = $('.stl-av'); a && a.focus({ preventScroll: true }); } },
    acctGo(el) { ui.acctOpen = false; ui.afterNav = el.dataset.v; location.hash = el.getAttribute('href').slice(1); },
    stlAdd() { ui.settingsTab = 'prompts'; location.hash = 'configure'; },
    stlAudit() { if (ui.auditRoute === 'connector' || !ui.auditRoute) ACT.auditConnector(); else { const c = $('.route.on'); c && c.scrollIntoView({ block: 'center' }); } },
    branded() { S.st.includeBranded = !S.st.includeBranded; snap(); render(); },
    async brandPrompt(el) {
      if (!guard()) return; const p = S.st.prompts.find((x) => x.id === el.dataset.v); if (!p) return;
      // Flip what the automatic check says; flipping back to it clears the override.
      const auto = S.namesYou(p.text); const next = !S.isBranded(p);
      try { await db().collection('prompts').doc(p.id).update({ branded: next === auto ? null : next }); } catch (e) { writeErr(e); }
    },
    async resumeRun(el) { if (!guard()) return; R.start({ resumeId: el.dataset.v }); },
    schedReqOpen(el) { ui.reqOpen = el.dataset.v || null; render(); },
    async schedReq(el) {
      if (!guard()) return; const k = el.dataset.v; const d = ui.draft.sched[k] || {};
      try { await db().collection('schedreq').doc(k).set({ kind: k, cadence: d.cadence, dow: +d.dow, hour: +d.hour, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, note: String(d.note || '').trim().slice(0, 200), by: S.st.me || null, at: Date.now() }); ui.reqOpen = null; d.note = ''; snap(); U.toast('Suggestion sent.'); }
      catch (e) { writeErr(e); }
    },
    async schedReqDrop(el) { try { await db().collection('schedreq').doc(el.dataset.v).delete(); } catch (e) { writeErr(e); } },
    async schedReqApply(el) {
      if (!guard()) return; const k = el.dataset.v; const req = S.st.schedReq[k]; const sc = S.st.schedules[k]; if (!req || !sc) return;
      const d = (ui.draft.sched[k] = ui.draft.sched[k] || {});
      Object.assign(d, { cadence: req.cadence, dow: req.dow, hour: req.hour, env: d.env || sc.envId });
      ui.schedBusy = k; render();
      try { await SCH.save(k); await db().collection('schedreq').doc(k).delete(); U.toast('Schedule updated.'); }
      catch (e) { console.warn(e); U.toast(e && e.message ? e.message : schedErr(e), true); }
      finally { ui.schedBusy = false; render(); }
    },
    selModel(el) { ui.selModel = el.dataset.v; render(); },
    tab(el) { ui.settingsTab = el.dataset.v; snap(); render(); },
    route(el) { ui.auditRoute = el.value; snap(); render(); },
    async startRun() {
      if (!guard()) return; const d = ui.draft.run;
      const ids = S.st.prompts.filter((p) => p.tracking !== false).slice(0, d.count).map((p) => p.id);
      if (!ids.length || !d.models.length) return;
      const order = S.MODELS.map((m) => m.id); const models = d.models.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
      R.start({ promptIds: ids, models, webSearch: d.web });
    },
    cancelRun() { R.cancel(); },
    auditConnector() { if (!guard()) return; const W = S.st.ws; busy('Connecting…', async (step) => { const f = await A.viaConnector(U.cleanDomain(W.brand.domain), W.brand.name, step); ui.connector = 'ok'; await saveAudit('connector', f); }); },
    copyPrompt() { U.copy(A.promptFor(U.cleanDomain(S.st.ws.brand.domain))).then((ok) => ok || U.toast('Copy was blocked by the browser. Select the text instead.', true)); },
    auditJson() {
      if (!guard()) return; let f;
      try { f = A.fromPastedJson(ui.draft.audit.json); } catch (e) { U.toast(e.message || 'That is not valid JSON.', true); return; }
      busy('Scoring…', async () => { await saveAudit('prompt', f); ui.draft.audit.json = ''; snap(); });
    },
    auditFiles() {
      if (!guard()) return; const d = ui.draft.audit; const W = S.st.ws;
      if (!(d.robots || d.llms || d.html || '').trim()) { U.toast('Paste or drop at least one file.', true); return; }
      busy('Scoring…', async (step) => { const f = await A.fromFiles({ robots: d.robots, llms: d.llms, html: d.html, domain: U.cleanDomain(W.brand.domain), brand: W.brand.name }, step); await saveAudit('files', f); });
    },
    addComp() { ui.draft.brands.comps.push({ id: U.uid(), name: '', domain: '', aliases: '' }); render(); },
    rmComp(el) { ui.draft.brands.comps.splice(+el.dataset.v, 1); render(); },
    resetDraft(el) { ui.draft[el.dataset.v] = null; snap(); render(); },
    async saveBrands() {
      if (!guard()) return; const b = ui.draft.brands;
      if (!b.name.trim() || !U.cleanDomain(b.domain)) { U.toast('Brand name and domain are required.', true); return; }
      try { await db().doc('ws/main').update({ name: b.ws.trim().slice(0, 60) || b.name.trim(), brand: { name: b.name.trim().slice(0, 80), domain: U.cleanDomain(b.domain), aliases: b.aliases.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6) }, competitors: cleanComps(b.comps) }); ui.draft.brands = null; snap(); U.toast('Brands saved'); } catch (e) { writeErr(e); }
    },
    async saveModels() {
      if (!guard()) return; const m = ui.draft.models;
      try { await db().doc('ws/main').update({ models: m.models, webSearch: m.web, promptLimit: m.limit }); ui.draft.models = null; ui.draft.run = {}; snap(); U.toast('Saved'); } catch (e) { writeErr(e); }
    },
    async addPrompt() {
      if (!guard()) return; const d = ui.draft.newPrompt;
      if (!(d.text || '').trim()) { U.toast('Write a prompt first.', true); return; }
      try { const n = await addPrompts([{ text: d.text, topic: d.topic }]); if (!n) U.toast('That prompt is already tracked.', true); ui.draft.newPrompt = { topic: d.topic }; snap(); render(); } catch (e) { writeErr(e); }
    },
    async trackPrompt(el) { if (!guard()) return; try { await db().collection('prompts').doc(el.dataset.v).update({ tracking: el.checked }); } catch (e) { writeErr(e); } },
    async rmPrompt(el) {
      if (!guard()) return; const id = el.dataset.v;
      if (ui.confirmDel !== id) { ui.confirmDel = id; el.classList.add('btn-d'); el.setAttribute('aria-label', 'Click again to delete'); el.title = 'Click again to delete'; U.toast('Click the bin again to delete this prompt.'); setTimeout(() => { if (ui.confirmDel === id) ui.confirmDel = null; }, 4000); return; }
      ui.confirmDel = null; try { await db().collection('prompts').doc(id).delete(); } catch (e) { writeErr(e); }
    },
    async suggestMore() {
      if (!guard()) return; const W = S.st.ws; ui.busy = true; render();
      try { const r = await R.suggest({ brand: W.brand.name, domain: U.cleanDomain(W.brand.domain), industry: W.industry, count: 5 }); const n = await addPrompts((r && r.prompts) || []); U.toast(n ? `Added ${n} prompts` : 'No new prompts to add.'); }
      catch (e) { U.toast(R.errCopy(e), true); } finally { ui.busy = false; render(); }
    },
    async suggest() {
      const o = ui.draft.onb; ui.busy = true; render();
      try {
        const r = await R.suggest({ brand: o.name.trim(), domain: U.cleanDomain(o.domain), industry: o.industry, count: 8 });
        const comps = ((r && r.competitors) || []).filter((c) => c && c.name).slice(0, 8).map((c) => ({ name: String(c.name).slice(0, 80), domain: U.cleanDomain(c.domain) }));
        const prompts = ((r && r.prompts) || []).filter((p) => p && p.text).slice(0, 10).map((p) => ({ text: String(p.text).slice(0, 500), topic: String(p.topic || 'General').slice(0, 40) }));
        if (comps.length) o.comps = comps; if (prompts.length) o.prompts = prompts; snap();
        if (!comps.length && !prompts.length) U.toast('Claude had no suggestions. Add them by hand.', true);
      } catch (e) { U.toast(R.errCopy(e), true); } finally { ui.busy = false; render(); }
    },
    async research() {
      const o = ui.draft.onb; const domain = U.cleanDomain(o.url || '');
      if (!domain.includes('.')) { U.toast('Enter your website, like acme.com', true); return; }
      ui.busy = true; render();
      try {
        const r = await R.research(domain);
        Object.assign(o, { step: 'review', researched: true, name: r.name, domain: r.domain, industry: r.industry, description: r.description, audience: r.audience, comps: r.comps, prompts: r.prompts, confidence: r.confidence });
        snap();
      } catch (e) { U.toast(R.errCopy(e), true); }
      finally { ui.busy = false; render(); scrollTo(0, 0); }
    },
    onbManual() { const o = ui.draft.onb; Object.assign(o, { step: 'review', researched: false, domain: o.domain || U.cleanDomain(o.url || '') }); snap(); render(); },
    onbRestart() { ui.draft.onb = { comps: [], prompts: [], url: ui.draft.onb.url }; snap(); render(); },
    recFilter(el) { ui.recFilter = el.dataset.v; render(); },
    recKind(el) { ui.recKind = el.dataset.v; render(); },
    async recToggle(el) {
      if (!guard()) { el.checked = !el.checked; return; }
      await setRec(el.dataset.v, el.checked);
    },
    async makePlan() {
      if (!guard()) return; const W = S.st.ws; ui.busy = true; render();
      try {
        const s = V.auditResult(S.st.audits[0]); const me = S.brandsOf(W)[0];
        const runs = S.doneRuns().sort((a, b) => b.startedAt - a.startedAt); const r = runs[0];
        const ctx = { brand: W.brand.name, domain: U.cleanDomain(W.brand.domain), industry: [W.industry, W.description].filter(Boolean).join(' · '), score: s ? s.overall : null, fails: s ? (s.all || s.fixes).slice(0, 12).map((f) => f.title) : [], sov: null, rank: null, leader: null, gaps: [], sources: [] };
        if (r) {
          const a = S.agg(r); const rows = S.brandsOf(W).map((b) => ({ n: b.name, sov: S.brandRow(a, b.name).sov ?? 0 })).sort((x, y) => y.sov - x.sov);
          ctx.sov = S.brandRow(a, me.name).sov; ctx.rank = rows.findIndex((x) => x.n === me.name) + 1 + ' of ' + rows.length; ctx.leader = rows[0].n;
          const pText = {}; S.st.prompts.forEach((p) => (pText[p.id] = p.text));
          ctx.gaps = Object.entries(r.entries || {}).filter(([pid, byM]) => pText[pid] && !Object.values(byM).some((e) => (e.b || []).some((b) => b[0] === me.name))).map(([pid]) => pText[pid]).slice(0, 8);
          ctx.sources = Object.entries(a.domains).sort((x, y) => y[1].a - x[1].a).map(([d]) => U.cleanDomain(d)).filter(Boolean).slice(0, 8);
        }
        const p = await R.plan(ctx);
        if (!p.items.length) { U.toast('Claude did not return a plan. Try again.', true); return; }
        await db().doc('recs/plan').set({ ...p, at: Date.now(), by: S.st.me || null });
      } catch (e) { U.toast(e && e.code ? R.errCopy(e) : 'Could not save the plan.', true); }
      finally { ui.busy = false; render(); }
    },
    async schedSave(el) {
      if (!guard()) return; const k = el.dataset.v; ui.schedBusy = k; render();
      try { await SCH.save(k); U.toast('Schedule saved. It runs on your Claude account.'); }
      catch (e) { console.warn(e); U.toast(e && e.message ? e.message : schedErr(e), true); }
      finally { ui.schedBusy = false; render(); }
    },
    async schedFire(el) {
      const k = el.dataset.v; ui.schedBusy = k; render();
      try { await SCH.fire(k); U.toast(k === 'runs' ? 'Started. Results land here in a few minutes.' : 'Audit started. The score lands here in a few minutes.'); setTimeout(() => SCH.refreshTriggers(), 20000); }
      catch (e) { U.toast(schedErr(e), true); } finally { ui.schedBusy = false; render(); }
    },
    async schedOff(el) {
      const k = el.dataset.v; ui.schedBusy = k; render();
      try { await SCH.off(k); U.toast('Schedule turned off.'); } catch (e) { U.toast(schedErr(e), true); } finally { ui.schedBusy = false; render(); }
    },
    onbAdd(el) { const k = el.dataset.k; ui.draft.onb[k] = ui.draft.onb[k] || []; ui.draft.onb[k].push(k === 'comps' ? { name: '', domain: '' } : { text: '', topic: '' }); snap(); render(); const ins = $$(`[data-draft^="onb.${k}."]`); ins.length && ins[ins.length - (k === 'comps' ? 2 : 2)].focus(); },
    onbRm(el) { ui.draft.onb[el.dataset.k].splice(+el.dataset.v, 1); snap(); render(); },
    async createWs(el) {
      if (!guard()) return; const o = ui.draft.onb;
      const name = (o.name || '').trim(), domain = U.cleanDomain(o.domain);
      if (!name || !domain) { U.toast('Brand name and domain are required.', true); return; }
      el.disabled = true;
      try {
        const snap0 = await db().doc('ws/main').get();
        if (snap0.exists) { U.toast('A teammate already set up this workspace.'); return; }
        await db().doc('ws/main').set({ name, brand: { name, domain, aliases: [] }, competitors: cleanComps(o.comps || []), industry: (o.industry || '').trim().slice(0, 200), description: (o.description || '').trim().slice(0, 300), audience: (o.audience || '').trim().slice(0, 120), models: S.MODELS.map((m) => m.id), webSearch: true, promptLimit: 10, createdAt: Date.now(), createdBy: S.st.me || null });
        await addPrompts(o.prompts || []);
        ui.draft.onb = { comps: [], prompts: [] }; snap(); U.toast('Workspace created'); location.hash = (o.prompts || []).length ? 'runs' : 'configure';
        if (!(o.prompts || []).length) ui.settingsTab = 'prompts';
      } catch (e) { writeErr(e); el.disabled = false; }
    }
  };

  async function setRec(key, done) {
    try { if (done) await db().collection('recstate').doc(key).set({ key, status: 'done', by: S.st.me || null, at: Date.now() }); else await db().collection('recstate').doc(key).delete(); } catch (e) { writeErr(e); }
  }
  function closeSheet() {
    if (!ui.sheetOpen) return; const from = ui.sheetFrom; ui.sheetOpen = false; render();
    const row = from && $(`tr[data-act="selPrompt"][data-v="${CSS.escape(from)}"]`); row && row.focus({ preventScroll: true });
  }

  // ---------- touch: swipe recommendations, drag the sheet down, pull to refresh ----------
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tch = null;
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { tch = null; return; }
    const t = e.touches[0]; const tgt = e.target;
    const rec = tgt.closest && tgt.closest('.rec-w');
    const sheet = tgt.closest && tgt.closest('#detail.sheet');
    if (rec && !tgt.closest('a,button,input,label')) tch = { kind: 'rec', el: rec, x: t.clientX, y: t.clientY, dx: 0, dir: null };
    else if (sheet && (tgt.closest('[data-grab]') || sheet.scrollTop <= 0)) tch = { kind: 'sheet', el: sheet, x: t.clientX, y: t.clientY, dy: 0, dir: null };
    else if (!sheet && !ui.navOpen && scrollY <= 0 && S.st.ws && !tgt.closest('.tw,.filters,.answer,textarea,select,input')) tch = { kind: 'ptr', x: t.clientX, y: t.clientY, dy: 0, dir: null };
    else tch = null;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!tch) return; const t = e.touches[0]; const dx = t.clientX - tch.x, dy = t.clientY - tch.y;
    if (!tch.dir) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; tch.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
    if (tch.kind === 'rec') {
      if (tch.dir !== 'h') { tch = null; return; }
      tch.dx = Math.max(-140, Math.min(0, dx)); const inner = tch.el.querySelector('.rec');
      inner.style.transition = 'none'; inner.style.transform = `translateX(${tch.dx}px)`; tch.el.classList.toggle('armed', tch.dx < -80);
      if (e.cancelable) e.preventDefault();
    } else if (tch.kind === 'sheet') {
      if (tch.dir !== 'v' || dy < 0) { if (tch.dir !== 'v') tch = null; return; }
      tch.dy = dy; tch.el.style.transition = 'none'; tch.el.style.transform = `translateY(${dy}px)`;
      if (e.cancelable) e.preventDefault();
    } else if (tch.kind === 'ptr') {
      if (tch.dir !== 'v' || dy < 0 || scrollY > 0) { tch = null; hidePtr(); return; }
      tch.dy = Math.min(120, dy * 0.5); showPtr(tch.dy);
    }
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (!tch) return; const c = tch; tch = null;
    if (c.kind === 'rec') {
      const inner = c.el.querySelector('.rec'); inner.style.transition = reduce() ? 'none' : 'transform .2s ease'; inner.style.transform = '';
      c.el.classList.remove('armed');
      if (c.dx < -80) { if (!guard()) return; try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} setRec(c.el.dataset.swipe, c.el.dataset.done !== '1'); }
    } else if (c.kind === 'sheet') {
      if (c.dy > 110) closeSheet(); else { c.el.style.transition = reduce() ? 'none' : 'transform .2s ease'; c.el.style.transform = ''; }
    } else if (c.kind === 'ptr') {
      if (c.dy >= 60) doRefresh(); else hidePtr();
    }
  });
  function ptrEl() { let p = $('#ptr'); if (!p) { p = document.createElement('div'); p.id = 'ptr'; p.setAttribute('role', 'status'); p.innerHTML = `<span class="ptr-c">${icon('refresh', 's14')}</span><span class="sr">Pull to refresh</span>`; document.body.appendChild(p); } return p; }
  function showPtr(dy) { const p = ptrEl(); p.classList.add('on'); p.classList.toggle('ready', dy >= 60); p.style.transform = `translate(-50%, ${dy}px)`; p.querySelector('.ptr-c').style.transform = `rotate(${dy * 3}deg)`; }
  function hidePtr() { const p = $('#ptr'); if (p) { p.classList.remove('on', 'ready', 'busy'); p.style.transform = ''; } }
  async function doRefresh() {
    const p = ptrEl(); p.classList.add('busy'); p.style.transform = 'translate(-50%, 60px)';
    try { await S.refresh(); if (ui.sched.state) await SCH.load(); SCH.finish(); U.toast('Up to date'); }
    catch (e) { console.warn(e); U.toast('Could not refresh. Check your connection.', true); }
    finally { hidePtr(); }
  }

  function schedErr(e) {
    const c = e && e.code;
    if (c === 'server_not_connected' || c === 'not_in_manifest') return 'Claude Code Remote is not connected for you.';
    if (c === 'not_granted' || c === 'denied') return 'The connector was not allowed for this page.';
    return 'That did not work. Try again, or manage scheduled tasks at claude.ai/code.';
  }
  async function readFiles(files) {
    const d = ui.draft.audit;
    for (const f of Array.from(files).slice(0, 6)) {
      if (f.size > 2e6) { U.toast(`${f.name} is over 2 MB.`, true); continue; }
      const t = await f.text(); const n = f.name.toLowerCase();
      if (n.includes('robots')) d.robots = t; else if (n.includes('llms')) d.llms = t; else if (/\.html?$/.test(n) || /<html|<head/i.test(t)) d.html = t; else d.robots = d.robots || t;
    }
    snap(); render();
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('.acct a.row:not([data-act]), .stl-panel a');
    if (nav) { const same = nav.getAttribute('href') === location.hash; ui.acctOpen = false; ui.stlOpen = false; if (same) { e.preventDefault(); render(); } else if (!(nav.getAttribute('href') || '').startsWith('#')) setTimeout(render, 0); return; }
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'button')) return;
    if (el.tagName === 'A' && el.dataset.act === 'tab') { ui.settingsTab = el.dataset.v; return; }
    const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act]')) { e.preventDefault(); ACT[e.target.dataset.act](e.target); }
    if (e.key === 'Escape' && ui.acctOpen) { ACT.acctToggle(); return; }
    if (e.key === 'Escape' && ui.stlOpen) { ACT.stlToggle(); return; }
    if (e.key === 'Escape' && ui.sheetOpen) { closeSheet(); return; }
    if (e.key === 'Escape' && ui.navOpen) { ui.navOpen = false; render(); }
    else if (e.key === 'Escape' && ui.railOpen) { ui.railOpen = false; render(); const b = $('.rbtn'); b && b.focus({ preventScroll: true }); }
    if (e.key === 'Enter' && e.target.matches('[data-draft^="newPrompt."]')) { e.preventDefault(); ACT.addPrompt(); }
    if (e.key === 'Enter' && e.target.id === 'o-url' && !ui.busy) { e.preventDefault(); ACT.research(); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.draft && el.tagName !== 'SELECT') { setPath(el.dataset.draft, el); if (el.type === 'range' || /^onb\.(name|domain|url)$/.test(el.dataset.draft)) render(); }
    else if (el.dataset.f === 'q') { ui.q = el.value; snap(); render(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.f && el.tagName === 'SELECT') { ui.f[el.dataset.f] = el.value; snap(); render(); }
    else if (el.dataset.draft && (el.type === 'checkbox' || el.tagName === 'SELECT')) { setPath(el.dataset.draft, el); render(); }
    else if (el.dataset.act === 'recToggle') ACT.recToggle(el);
    else if (el.dataset.act === 'branded') ACT.branded();
    else if (el.dataset.act === 'route') ACT.route(el);
    else if (el.dataset.act === 'trackPrompt') ACT.trackPrompt(el);
    else if (el.dataset.act === 'files' && el.files.length) readFiles(el.files);
  });
  document.addEventListener('dragover', (e) => { const d = e.target.closest && e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  document.addEventListener('dragleave', (e) => { const d = e.target.closest && e.target.closest('[data-drop]'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', (e) => { const d = e.target.closest && e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); readFiles(e.dataTransfer.files); } });

  let lastMode = null; addEventListener('resize', () => { const m = railMode(); if (m !== lastMode) { lastMode = m; if (m !== 'over') ui.railOpen = false; render(); } });
  addEventListener('hashchange', () => { ui.route = routeFromHash(); ui.navOpen = false; ui.railOpen = false; ui.sheetOpen = false; ui.reqOpen = null; ui.stlOpen = false; ui.acctOpen = false; render(); scrollTo(0, 0);
    if (ui.afterFocus) { const q = $(ui.afterFocus); ui.afterFocus = null; q && setTimeout(() => q.focus(), 50); }
    if (ui.afterNav) { const t = document.getElementById(ui.afterNav); ui.afterNav = null; t && setTimeout(() => t.scrollIntoView({ block: 'start' }), 50); } });
  addEventListener('resize', () => { if (ui.sheetOpen && innerWidth > 900) { ui.sheetOpen = false; render(); } });
  // Keeps "minutes left" and stale-run detection current.
  setInterval(() => { if (S.st.runs.some((r) => r.status === 'running')) S.changed(); }, 15000);
  setInterval(() => { if (S.st.runs.some((r) => S.isLive(r))) { const t = $('.stl-t'); const ln = S.st.ws && STL.line(ui.route); if (t && ln) t.innerHTML = ln.html; } }, 1000);
  addEventListener('beforeunload', (e) => { if (R.live.running) { e.preventDefault(); e.returnValue = ''; } });

  function start(data) {
    if (data && typeof data === 'object') {
      if (data.draft) Object.assign(ui.draft, data.draft);
      if (data.f) Object.assign(ui.f, data.f);
      if (typeof data.q === 'string') ui.q = data.q;
      if (data.auditRoute) ui.auditRoute = data.auditRoute;
      if (data.settingsTab) ui.settingsTab = data.settingsTab;
      if (typeof data.includeBranded === 'boolean') S.st.includeBranded = data.includeBranded;
    }
    ui.route = routeFromHash();
    render();
    S.init(() => { if (S.st.me) S.names([S.st.me]); render(); SCH.finish(); R.heal(); });
    R.getSample();
  }
  const h = window.claude && window.claude.hot;
  if (h && h.ready) h.ready(start); else start((h && h.data) || {});
}
