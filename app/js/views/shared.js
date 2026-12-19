// Viz · Helpers every page uses: page state, cards, filters, leaderboard, sources
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const home = (...a) => VX.home(...a);
  const citations = (...a) => VX.citations(...a);
  const audit = (...a) => VX.audit(...a);
  // Page state that isn't shared: filters, selections and unsaved form drafts (kept across reloads by claude.hot).
  const ui = (window.UI = {
    route: 'home', f: { range: '', topic: '', model: '' }, view: 'run', q: '', selPrompt: null, selModel: null, res: {},
    draft: { run: {}, audit: {}, onb: { comps: [], prompts: [] }, newPrompt: {}, brands: null, models: null, sched: {} }, sched: { state: null, envs: null }, triggers: {}, schedBusy: false, recFilter: 'open', recKind: '',
    settingsTab: 'brands', auditRoute: 'connector', auditBusy: false, auditStep: '', connector: null, busy: false, after: null, navOpen: false
  });
  const ws = () => S.st.ws;
  const colorOf = (name) => { const b = S.brandsOf(ws()); const i = b.findIndex((x) => x.name === name); return i <= 0 ? U.PRIMARY : U.PALETTE[(i - 1) % U.PALETTE.length]; };
  const avatarOf = (name) => { const b = S.brandsOf(ws()); const i = b.findIndex((x) => x.name === name); return i <= 0 ? U.PRIMARY_AV : U.AVATAR[(i - 1) % U.AVATAR.length]; };
  const card = (title, desc, body, tools = '', id = '', cls = '') => `<section class="card ${cls}"${id ? ` id="${id}"` : ''}><div class="card-h"><div><h2 class="card-t">${title}</h2>${desc ? `<p class="card-d">${desc}</p>` : ''}</div>${tools ? `<div class="tools">${tools}</div>` : ''}</div>${body}</section>`;
  const help = (t) => `<span role="img" title="${esc(t)}" aria-label="${esc(t)}" style="display:inline-flex;color:var(--muted)">${icon('help', 's14')}</span>`;
  const chipSel = (key, value, opts, all) => `<label class="chip"><span class="sr" hidden>${esc(all)}</span><select data-f="${key}" aria-label="${esc(all)}"><option value="">${esc(all)}</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${icon('chevD', 's14 caret')}</label>`;
  const ro = () => S.st.canWrite === false;
  const roNote = () => (ro() ? `<div class="notice info">${icon('help', 's14')}<span>You can view this workspace but not change it. Ask the owner for Contributor or Editor access.</span></div>` : '');
  const badgeRun = (s) => ({ processing: 'b-info', running: 'b-info', completed: 'b-ok', partial: 'b-warn', failed: 'b-bad', cancelled: 'b-neu', interrupted: 'b-warn' }[s] || 'b-neu');
  const topics = () => Array.from(new Set(S.st.prompts.map((p) => p.topic || 'General'))).sort();

  function runsInRange() {
    const days = Number(ui.f.range || 0);
    const since = days ? Date.now() - days * 86400000 : 0;
    let runs = S.doneRuns().filter((r) => r.startedAt >= since).sort((a, b) => a.startedAt - b.startedAt);
    if (ui.view === 'day') { const by = {}; runs.forEach((r) => (by[new Date(r.startedAt).toDateString()] = r)); runs = Object.values(by); }
    return runs;
  }
  // Toggle for prompts that name your brand. Off by default so share of voice reflects unprompted mentions.
  function brandedPill() {
    const n = S.brandedIds().size; if (!n) return '';
    const on = !!S.st.includeBranded; const me = esc(ws().brand.name);
    return `<button class="pill pill-t ${on ? 'on' : ''}" data-act="branded" aria-pressed="${on}" title="Prompts that name ${me} get mentions because the question asked. ${on ? 'They are counted now.' : 'They are left out of the totals.'}"><span class="pt-dot" aria-hidden="true"></span>${on ? `Counting ${n} prompt${n === 1 ? '' : 's'} naming ${me}` : `Unprompted only · ${n} prompt${n === 1 ? '' : 's'} naming ${me} left out`}</button>`;
  }
  function filterBar(withRange = true) {
    const models = (ws().models || S.MODELS.map((m) => m.id));
    return `<div class="filters">${brandedPill()}${withRange ? chipSel('range', ui.f.range, [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']], 'All time') : ''}${chipSel('topic', ui.f.topic, topics().map((t) => [t, t]), 'All Topics')}${chipSel('model', ui.f.model, models.map((m) => [m, S.modelLabel(m)]), 'All Models')}${ws().webSearch !== false ? `<span class="pill">${icon('globe', 's12')}Web search on</span>` : ''}</div>`;
  }
  const emptyRuns = () => card('No runs yet', '', `<div class="empty">${S.st.prompts.length ? `<p>Run your tracked prompts across Claude models to see share of voice.</p><a class="btn btn-p" href="#runs">${icon('play')}Run prompts</a>` : `<p>Add a few prompts to track first.</p><a class="btn btn-p" href="#configure">${icon('plus')}Add prompts</a>`}</div>`);

  function leaderboard(rows, limit) {
    const tr = rows.slice(0, limit).map((r, i) => `<tr class="${r.b.primary ? 'you' : ''}"><td class="num muted" data-l="#">${i + 1}</td><td class="lead"><div style="display:flex;align-items:center;gap:10px"><span class="av-b" style="background:${avatarOf(r.b.name)}">${esc(r.b.name[0] || '?')}</span><div style="min-width:0"><p style="font-weight:500" class="trunc">${esc(r.b.name)}</p><p class="small muted trunc">${esc(r.b.domain || '')}</p></div></div></td><td class="r num" data-l="SoV"><span style="font-weight:500">${pct(r.cur.sov)}</span> ${r.old ? delta((r.cur.sov ?? 0) - (r.old.sov ?? 0)) : ''}</td><td class="r num" data-l="Sentiment" style="font-weight:500">${r.cur.sent == null ? '—' : (r.cur.sent > 0 ? '+' : '') + r.cur.sent.toFixed(2)}</td><td class="r num" data-l="Position"><span style="font-weight:500">${fix(r.cur.pos)}</span> ${r.old && r.cur.pos != null && r.old.pos != null ? delta(r.cur.pos - r.old.pos, 1, true) : ''}</td></tr>`).join('');
    return `<div class="tw"><table class="tbl stack"><thead><tr><th>#</th><th>Brand</th><th class="r">SoV</th><th class="r">Sentiment</th><th class="r">Position</th></tr></thead><tbody>${tr}</tbody></table></div>`;
  }
  function sources(A, full) {
    const list = Object.entries(A.domains).map(([d, x]) => ({ d, ...x })).sort((a, b) => b.a - a.a || b.c - a.c);
    if (!list.length) return card('Top Sources', 'Pages Claude cited through web search', `<div class="empty">No sources in this run. Turn on web search in Settings to see where answers come from.</div>`);
    const top = list.slice(0, full ? 50 : 6);
    const cols = ['#007AFF', '#AF52DE', '#34C759', '#FF9500', '#FF2D55', '#30B0C7'];
    const items = list.slice(0, 6).map((x, i) => ({ name: x.d, v: x.a, color: cols[i] }));
    const rest = list.slice(6).reduce((s, x) => s + x.a, 0); if (rest) items.push({ name: 'Other', v: rest, color: 'var(--line)' });
    const rowsH = top.map((x, i) => { const [t, c] = S.domainType(x.d, ws()); return `<tr><td class="lead"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:500">${i < 6 ? `<span class="dot" style="background:${cols[i]}"></span>` : '<span class="dot" style="background:var(--line)"></span>'}${esc(x.d)}</span></td><td class="r num" data-l="Used %">${pct(A.withSources ? (x.a / A.withSources) * 100 : null)}</td><td class="r num" data-l="Avg citations">${(x.c / x.a).toFixed(1)}</td><td class="r" data-l="Type"><span class="badge ${c}">${t}</span></td></tr>`; }).join('');
    return card('Top Sources', 'Pages Claude cited through web search, across tracked models', `<div class="row card-b" style="align-items:center"><div style="flex:1 1 240px">${C.donut(items, String(list.length), 'Sources')}</div><div class="tw" style="flex:2 1 460px"><table class="tbl stack"><thead><tr><th>Domain</th><th class="r">Used %</th><th class="r">Avg citations</th><th class="r">Type</th></tr></thead><tbody>${rowsH}</tbody></table></div></div>`, full ? '' : `<a href="#citations" class="small muted" style="text-decoration:none">All citations</a>`);
  }

  Object.assign(VX, { ui, ws, colorOf, avatarOf, card, help, chipSel, ro, roNote, badgeRun, topics, runsInRange, brandedPill, filterBar, emptyRuns, leaderboard, sources });
}
