// Page views. Each returns HTML for #content; `after` hooks draw charts once the HTML is in place.
window.V = (() => {
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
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

  // ---------- Prompts ----------
  function promptsView() {
    const runs = S.doneRuns().sort((a, b) => a.startedAt - b.startedAt);
    const latest = runs[runs.length - 1];
    const tracked = S.st.prompts.filter((p) => p.tracking !== false && (!ui.f.topic || (p.topic || 'General') === ui.f.topic) && (!ui.q || p.text.toLowerCase().includes(ui.q.toLowerCase())));
    const models = latest ? latest.models : (ws().models || []);
    const me = S.brandsOf(ws())[0];
    const posCell = (pid, m) => { const e = latest && latest.entries && latest.entries[pid] && latest.entries[pid][m]; if (!e) return '<span class="muted small">·</span>'; const hit = (e.b || []).find((b) => b[0] === me.name); return hit ? `<span class="pos ${hit[1] <= 2 ? 'b-ok' : 'b-info'}">#${hit[1]}</span>` : '<span class="muted small">—</span>'; };
    if (!ui.selPrompt || !tracked.find((p) => p.id === ui.selPrompt)) ui.selPrompt = tracked[0] && tracked[0].id;
    const rows = tracked.map((p) => {
      const ent = latest && latest.entries && latest.entries[p.id] || {};
      const ms = Object.keys(ent); const hits = ms.filter((m) => (ent[m].b || []).some((b) => b[0] === me.name)).length; const v = ms.length ? Math.round((hits / ms.length) * 100) : null;
      const srcs = ms.reduce((s, m) => s + (ent[m].n || 0), 0);
      return `<tr class="click ${p.id === ui.selPrompt ? 'sel' : ''}" data-act="selPrompt" data-v="${esc(p.id)}" tabindex="0"><td class="lead"><p style="font-weight:500;line-height:1.35">${esc(p.text)}</p><span class="badge b-out" style="margin-top:4px">${esc(p.topic || 'General')}</span>${S.isBranded(p) ? ` <span class="badge b-info" style="margin-top:4px" title="Names ${esc(me.name)}; left out of share of voice unless counted">Names you</span>` : ''}</td><td data-l="Visibility"><span style="display:inline-flex;align-items:center;gap:8px"><span class="bar" style="width:56px"><span style="width:${v || 0}%;background:${v >= 67 ? U.PRIMARY : v > 0 ? 'var(--sky)' : 'var(--hair)'}"></span></span><span class="small num" style="font-weight:500">${v == null ? '—' : v + '%'}</span></span></td>${models.map((m) => `<td class="c" data-l="${esc(S.modelLabel(m))}">${posCell(p.id, m)}</td>`).join('')}<td class="r num muted" data-l="Sources">${latest ? srcs : '—'}</td></tr>`;
    }).join('');
    const table = card('Prompts', `${tracked.length} tracked · position of ${esc(me.name)} in each model's answer${latest ? ' · run #' + latest.number : ''}`, tracked.length ? `<div class="tw"><table class="tbl stack"><thead><tr><th>Prompt</th><th>Visibility</th>${models.map((m) => `<th class="c">${esc(S.modelLabel(m))}</th>`).join('')}<th class="r">Sources</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty">No prompts match. <a href="#configure">Manage prompts</a></div>`, `<a class="btn btn-o btn-sm" href="#configure" data-act="tab" data-v="prompts">${icon('plus', 's14')}Add prompt</a>`, '', 'col2');
    return `<div class="filters">${chipSel('topic', ui.f.topic, topics().map((t) => [t, t]), 'All Topics')}<label class="chip" style="min-width:200px">${icon('search', 's14')}<input type="search" data-f="q" value="${esc(ui.q || '')}" placeholder="Search prompts" aria-label="Search prompts" style="border:0;outline:0;background:transparent;font-size:14px;width:100%"></label></div><div class="row top-al">${table}${detail(latest, models)}</div>`;
  }
  function detail(latest, models) {
    const p = S.st.prompts.find((x) => x.id === ui.selPrompt);
    if (!p) return '';
    if (!latest) return card(esc(p.text), 'Not run yet', `<div class="empty">Run prompts to see each model's answer.</div>`, '', 'detail', 'col1 nolatest');
    const m = models.includes(ui.selModel) ? ui.selModel : models[0];
    const results = latest.id === S.st.latestResultsRun ? S.st.latestResults : ui.res[latest.id];
    if (!results && !ui.res['loading_' + latest.id]) { ui.res['loading_' + latest.id] = true; S.resultsFor(latest.id).then((r) => { ui.res[latest.id] = r; S.changed(); }); }
    const r = (results || []).find((x) => x.promptId === p.id && x.model === m);
    const me = S.brandsOf(ws())[0];
    const tabs = `<div class="tabs" role="tablist" style="margin-top:14px">${models.map((x) => { const e = latest.entries[p.id] && latest.entries[p.id][x]; const hit = e && e.b.find((b) => b[0] === me.name); return `<button role="tab" aria-selected="${x === m}" class="${x === m ? 'on' : ''}" data-act="selModel" data-v="${esc(x)}">${esc(S.modelLabel(x))}${e ? ' · ' + (hit ? '#' + hit[1] : '—') : ''}</button>`; }).join('')}</div>`;
    let body;
    if (!results) body = `<div class="card-b"><div class="skel" style="height:160px"></div></div>`;
    else if (!r) body = `<div class="card-b"><div class="empty">No answer for this model in run #${latest.number}.</div></div>`;
    else {
      const hits = r.brands || []; const mine = hits.find((h) => h.name === me.name);
      body = `<div class="card-b stackv"><div><p class="eyebrow">Answer</p><div class="answer">${highlight(r.answer, hits.map((h) => h.name), me.name)}</div></div>
        <div class="minis"><div class="mini"><p class="k">Position</p><p class="v num">${mine ? '#' + mine.pos : '—'}</p></div><div class="mini"><p class="k">Sentiment</p><p class="v num" style="color:${mine && mine.sent > 0.1 ? 'var(--ok)' : mine && mine.sent < -0.1 ? 'var(--bad)' : 'inherit'}">${mine && mine.sent != null ? (mine.sent > 0 ? '+' : '') + mine.sent.toFixed(1) : '—'}</p></div><div class="mini"><p class="k">Brands</p><p class="v num">${hits.length}</p></div></div>
        ${hits.length ? `<div><p class="eyebrow">Brands in order</p><div style="display:flex;flex-wrap:wrap;gap:6px">${hits.map((h) => `<span class="badge ${h.name === me.name ? 'b-ok' : 'b-neu'}">${h.pos}. ${esc(h.name)}</span>`).join('')}</div></div>` : ''}
        <div><p class="eyebrow">Sources Claude cited</p>${(r.sources || []).length ? `<div class="list">${r.sources.slice(0, 10).map((s) => { const d = U.domainOf(s.url); const [t, c] = S.domainType(d, ws()); const u = U.safeUrl(s.url); return `<div><div style="flex:1;min-width:0"><p class="trunc" style="font-weight:500;font-size:13px">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${esc(s.title || d)}</a>` : esc(s.title || d)}</p><p class="small muted">${esc(d)}</p></div><span class="badge ${c}">${t}</span></div>`; }).join('')}</div>` : '<p class="small muted">No sources for this answer.</p>'}</div>
        <p class="small muted">Asked ${esc(fmtDate(r.at, true))} · ${esc(r.modelApplied || 'model not reported')}${r.modelApplied ? '' : ' (may be a nearby model)'}${latest.webSearch ? ' · web search on' : ''}</p></div>`;
    }
    const sheet = ui.sheetOpen ? ` sheet${ui.sheetAnim ? ' anim' : ''}" role="dialog" aria-modal="true` : '';
    return `${ui.sheetOpen ? '<div class="sheet-scrim" data-act="sheetClose"></div>' : ''}<aside class="card col1${sheet}" id="detail" aria-label="Prompt detail"><div class="grab" data-grab="1" aria-hidden="true"></div><div class="card-h" style="display:block;border-bottom:1px solid var(--line2)"><button class="iconbtn sheet-x" data-act="sheetClose" aria-label="Close">${icon('x')}</button><p class="small muted">${esc(p.topic || 'General')} · run #${latest.number} · ${esc(fmtDate(latest.startedAt, true))}</p><h2 style="margin-top:6px;font-size:18px;font-weight:600;letter-spacing:-.01em;line-height:1.3">${esc(p.text)}</h2>${tabs}</div><div style="padding-top:16px">${body}</div></aside>`;
  }
  function highlight(text, names, mine) {
    let out = esc(text || '');
    const uniq = Array.from(new Set(names)).sort((a, b) => b.length - a.length);
    uniq.forEach((n) => { const e = esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); out = out.replace(new RegExp('(^|[^\\p{L}\\p{N}>])(' + e + ')(?![\\p{L}\\p{N}])', 'giu'), (m0, pre, w) => `${pre}<mark${n === mine ? ' class="mine"' : ''}>${w}</mark>`); });
    return out;
  }

  // ---------- Citations ----------
  function citations() {
    const runs = runsInRange(); if (!runs.length) return filterBar() + emptyRuns();
    const latest = runs[runs.length - 1]; const A = S.agg(latest, ui.f);
    const results = latest.id === S.st.latestResultsRun ? S.st.latestResults : ui.res[latest.id];
    if (!results && !ui.res['loading_' + latest.id]) { ui.res['loading_' + latest.id] = true; S.resultsFor(latest.id).then((r) => { ui.res[latest.id] = r; S.changed(); }); }
    const urls = {};
    (results || []).forEach((r) => { if (ui.f.model && r.model !== ui.f.model) return; (r.sources || []).forEach((s) => { const u = U.safeUrl(s.url); if (!u) return; const k = u.split('#')[0]; (urls[k] = urls[k] || { u: k, t: s.title, n: 0 }).n++; }); });
    const topUrls = Object.values(urls).sort((a, b) => b.n - a.n).slice(0, 25);
    return `${filterBar()}${sources(A, true)}${card('Most cited pages', 'Individual pages behind the domains above', topUrls.length ? `<div class="card-b"><div class="list">${topUrls.map((x) => `<div><div style="flex:1;min-width:0"><p class="trunc" style="font-weight:500;font-size:13px"><a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${esc(x.t || x.u)}</a></p><p class="small muted trunc">${esc(x.u)}</p></div><span class="badge b-neu num">${x.n}×</span></div>`).join('')}</div></div>` : `<div class="empty">${results ? 'No cited pages.' : 'Loading…'}</div>`)}`;
  }

  // ---------- Runs ----------
  function runsView() {
    const W = ws(); const d = ui.draft.run;
    const tracked = S.st.prompts.filter((p) => p.tracking !== false);
    const limit = Math.min(W.promptLimit || 10, tracked.length);
    if (d.count == null || d.count > limit) d.count = limit;
    if (!d.models) d.models = (W.models || S.MODELS.map((m) => m.id)).slice();
    if (d.web == null) d.web = W.webSearch !== false;
    const answers = d.count * d.models.length;
    const secs = answers * (d.web ? 28 : 14) / 2;
    const live = S.st.runs.find((r) => S.isLive(r));
    const searchOk = R.canSearch();
    const form = `<section class="card colh"><div class="card-h"><div><h2 class="card-t">New run</h2><p class="card-d">Each prompt is asked to each model, then a quick second call rates sentiment</p></div></div><div class="card-b stackv">
      <div class="field"><div style="display:flex;justify-content:space-between"><label for="pcount" class="lbl">Prompts</label><span class="num small">${d.count} of ${tracked.length}</span></div><input id="pcount" type="range" min="1" max="${Math.max(1, limit)}" value="${d.count}" data-draft="run.count" ${limit ? '' : 'disabled'}><p class="small muted">Runs the first ${d.count} tracked prompts. Limit ${W.promptLimit || 10} per run.</p></div>
      <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:8px"><legend class="lbl" style="margin-bottom:8px;padding:0">Claude models</legend>${S.MODELS.map((m) => `<label class="check"><input type="checkbox" data-draft="run.models" value="${m.id}" ${d.models.includes(m.id) ? 'checked' : ''}><span style="flex:1;font-weight:500">${m.label}</span><span class="small muted">${m.note}</span></label>`).join('')}</fieldset>
      <label class="check" style="background:var(--wash);border-color:transparent"><span style="flex:1"><span style="display:block;font-weight:500">Web search</span><span class="small muted">${searchOk || !R.sample() ? 'Gives real sources for Citations; slower' : 'Not available in this view, answers come from memory'}</span></span><span class="switch"><input type="checkbox" role="switch" data-draft="run.web" ${d.web ? 'checked' : ''} aria-label="Web search"><span></span></span></label>
      <div style="border-top:1px solid var(--line2);padding-top:14px;display:flex;flex-direction:column;gap:4px;font-size:13px"><div style="display:flex;justify-content:space-between"><span class="muted">Answers</span><b class="num" style="font-weight:500">${answers}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">Claude calls</span><b class="num" style="font-weight:500">up to ${answers * 2}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">Estimated time</span><b style="font-weight:500">about ${Math.max(1, Math.round(secs / 60))} min</b></div></div>
      <button class="btn btn-p" data-act="startRun" ${live || !answers || ro() ? 'disabled' : ''}>${icon('play')}Start run</button>
      <p class="small muted" style="margin-top:-8px">Uses the Claude usage of whoever starts the run. Keep this tab open until it finishes. One run at a time per workspace.</p></div></section>`;
    const show = live || S.st.runs[0];
    return `${roNote()}<div class="row">${form}${show ? runCard(show) : card('No runs yet', '', '<div class="empty">Your first run will show up here, live.</div>', '', '', 'col2')}</div><div class="row top-al">${history()}<div class="col1 stackv">${scheduleCard('runs')}${alertsCard(true)}</div></div>`;
  }
  const resumable = (r) => !R.live.running && !S.st.runs.some((x) => S.isLive(x)) && !ro() && r.source !== 'scheduled' && R.missingOf(r).length > 0 && ['interrupted', 'partial', 'failed', 'cancelled'].includes(S.statusOf(r));
  function runCard(r) {
    const s = S.statusOf(r); const mine = R.live.running && R.live.runId === r.id;
    const left0 = R.missingOf(r).length; const canResume = !mine && resumable(r);
    const phone = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
    const pctDone = r.total ? Math.round(((r.done + r.failed) / r.total) * 100) : 0;
    const left = s === 'running' && r.done ? Math.round((((Date.now() - r.startedAt) / Math.max(1, r.done + r.failed)) * (r.total - r.done - r.failed)) / 60000) : null;
    S.names([r.startedBy]);
    const per = (r.models || []).map((m) => { const n = Object.values(r.entries || {}).filter((e) => e[m]).length; const t = (r.promptIds || []).length; return `<div class="mini"><div style="display:flex;justify-content:space-between;font-size:13px"><b style="font-weight:600">${esc(S.modelLabel(m))}</b><span class="muted num">${n}/${t}</span></div><span class="bar" style="margin-top:8px"><span style="width:${t ? (n / t) * 100 : 0}%;background:${m.includes('haiku') ? '#34C759' : m.includes('sonnet') ? '#007AFF' : '#AF52DE'}"></span></span></div>`; }).join('');
    const pMap = {}; S.st.prompts.forEach((p) => (pMap[p.id] = p.text));
    const me = S.brandsOf(ws())[0];
    const feed = (r.id === S.st.latestResultsRun ? S.st.latestResults : []).slice().sort((a, b) => b.at - a.at).slice(0, 6).map((x) => { const h = (x.brands || []).find((b) => b.name === me.name); return `<div><span class="trunc" style="flex:1 1 220px;font-weight:500">${esc(pMap[x.promptId] || 'Prompt')}</span><span class="small muted" style="width:76px">${esc(S.modelLabel(x.model))}</span><span class="badge ${h ? (h.pos <= 2 ? 'b-ok' : 'b-info') : 'b-neu'}">${h ? 'Mentioned · #' + h.pos : 'Not mentioned'}</span><span class="small muted" style="width:72px;text-align:right">${(x.sources || []).length} sources</span></div>`; }).join('');
    return `<section class="card col2"><div class="card-h"><div><h2 class="card-t">Run #${r.number || '—'} <span class="badge ${badgeRun(s)}">${s}</span></h2><p class="card-d">Started ${r.source === 'scheduled' ? 'by schedule' : 'by ' + esc(S.nameOf(r.startedBy))} ${esc(ago(r.startedAt))} · ${(r.promptIds || []).length} prompts × ${(r.models || []).length} models${r.webSearch ? ' · web search on' : ''}</p></div>${mine ? `<button class="btn btn-o btn-sm" data-act="cancelRun">Cancel run</button>` : ''}</div><div class="card-b stackv">
      <div><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><b style="font-weight:500">${r.done} of ${r.total} answers${r.failed ? ` · ${r.failed} failed` : ''}</b><span class="muted">${s === 'running' ? (left != null ? 'about ' + Math.max(1, left) + ' min left' : 'starting…') : r.finishedAt ? 'took ' + dur(r.finishedAt - r.startedAt) : ''}</span></div><span class="bar lg"><span style="width:${pctDone}%"></span></span></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">${per}</div>
      ${mine && R.live.notice ? `<div class="notice warn">${icon('clock', 's14')}<span>${esc(R.live.notice)}</span></div>` : ''}
      ${s === 'running' && !mine ? `<div class="notice info">${icon('loader', 's14 spin')}<span>${r.source === 'scheduled' ? 'Running in a scheduled Claude Code session. Answers are matched to brands once it finishes.' : `Running in ${esc(S.nameOf(r.startedBy))}'s browser. Results appear here as they land.`}</span></div>` : ''}${s === 'processing' ? `<div class="notice info">${icon('loader', 's14 spin')}<span>${S.st.canWrite === false ? 'Waiting for someone with edit access to open the page to match brands.' : 'Matching brands in the answers…'}</span></div>` : ''}
      ${mine && phone ? `<div class="notice info">${icon('clock', 's14')}<span>Keep Claude open on this screen until the run finishes. We keep the screen awake while it runs; if your phone locks anyway, you can resume where it stopped.</span></div>` : ''}
      ${s === 'interrupted' ? `<div class="notice warn">${icon('help', 's14')}<span>This run stopped reporting after ${r.done} of ${r.total} answers. On a phone that usually means the screen locked or Claude went to the background. Answers saved so far still count.</span></div>` : ''}
      ${canResume ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn btn-p btn-sm" data-act="resumeRun" data-v="${esc(r.id)}">${icon('play', 's14')}Resume run</button><span class="small muted">Asks only the ${left0} missing answer${left0 === 1 ? '' : 's'}, on your Claude usage.</span></div>` : ''}
      ${r.error ? `<div class="notice bad">${esc(r.error)}</div>` : ''}
      ${feed ? `<div><p class="eyebrow">${s === 'running' ? 'Just finished' : 'Latest answers'}</p><div class="list">${feed}</div></div>` : ''}</div></section>`;
  }
  function history() {
    const runs = S.st.runs.slice(0, 20); S.names(runs.map((r) => r.startedBy));
    const me = S.brandsOf(ws())[0];
    return card('Run history', '', runs.length ? `<div class="tw"><table class="tbl stack"><thead><tr><th>Run</th><th>Started by</th><th>Size</th><th>Status</th><th class="r">Your SoV</th><th class="r">Duration</th></tr></thead><tbody>${runs.map((r) => { const s = S.statusOf(r); const sov = ['completed', 'partial', 'interrupted'].includes(s) ? S.brandRow(S.agg(r), me.name).sov : null; return `<tr><td class="lead"><b style="font-weight:500">#${r.number || '—'}</b> <span class="small muted">${esc(fmtDate(r.startedAt, true))}</span></td><td data-l="Started by">${r.source === 'scheduled' ? 'Schedule' : esc(S.nameOf(r.startedBy))}</td><td data-l="Size" class="num">${(r.promptIds || []).length} × ${(r.models || []).length}</td><td data-l="Status"><span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="badge ${badgeRun(s)}">${s}</span>${resumable(r) ? `<button class="btn btn-o btn-sm" data-act="resumeRun" data-v="${esc(r.id)}" aria-label="Resume run ${r.number}">Resume</button>` : ''}</span></td><td class="r num" data-l="Your SoV" style="font-weight:500">${pct(sov)}</td><td class="r num muted" data-l="Duration">${r.finishedAt ? dur(r.finishedAt - r.startedAt) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">No runs yet.</div>', '', '', 'col2');
  }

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

  // ---------- Site audit ----------
  function audit() {
    const W = ws(); const a = S.st.audits[0]; const prev = S.st.audits[1]; const rt = ui.auditRoute;
    const s = auditResult(a); S.names(a ? [a.by] : []);
    const ringC = 339.3, val = s && s.overall != null ? s.overall : 0;
    const scoreCard = `<section class="card colh"><div class="card-h"><div><h2 class="card-t" style="font-size:14px;font-weight:500;color:var(--muted)">GEO readiness</h2><p class="card-d">${a ? `Audited ${esc(fmtDate(a.at, true))} · ${esc({ connector: 'via ' + A.SERVER, prompt: 'via copied prompt', files: 'from pasted files', scheduled: 'by scheduled task' }[a.route] || '')}` : 'No audit yet'}</p></div></div><div class="card-b" style="display:flex;align-items:center;gap:20px;flex-wrap:wrap"><div class="ring"><svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Score ${val} of 100"><circle cx="64" cy="64" r="54" fill="none" stroke="var(--wash)" stroke-width="12"/><circle cx="64" cy="64" r="54" fill="none" stroke="var(--primary)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${((val / 100) * ringC).toFixed(1)} ${ringC}" transform="rotate(-90 64 64)"/></svg><div class="mid"><b class="num">${s && s.overall != null ? s.overall : '—'}</b><span class="small muted">of 100</span></div></div><div style="display:flex;flex-direction:column;gap:6px">${s ? `<span class="badge ${s.overall >= 70 ? 'b-ok' : s.overall >= 50 ? 'b-warn' : 'b-bad'}" style="width:fit-content">${esc(s.label)}</span>` : ''}${s && auditResult(prev) && auditResult(prev).overall != null ? delta(s.overall - auditResult(prev).overall, 0, false, ' since ' + fmtDate(prev.at)) : ''}<span class="small muted" style="line-height:1.4">${S.st.audits.length ? S.st.audits.length + ' audit' + (S.st.audits.length > 1 ? 's' : '') + ' saved' : 'Run your first audit'}${s && s.coverage < 100 ? ` · scored on ${s.coverage}% of the rubric` : ''}</span></div></div></section>`;
    const cats = s ? Object.values(s.cats).map((c) => `<div class="catrow"><span style="font-size:13px;font-weight:500">${esc(c.name)} <span class="muted" style="font-weight:400">· ${c.w}%</span></span><span class="bar" style="height:8px"><span style="width:${c.score ?? 0}%;background:${c.score == null ? 'var(--hair)' : c.score >= 75 ? U.PRIMARY : c.score >= 60 ? '#5AC8FA' : '#FF9500'}"></span></span><span class="num" style="font-size:13px;font-weight:600;text-align:right">${c.score ?? '—'}</span></div>`).join('') : '<p class="muted small">Scores appear after the first audit.</p>';
    const catCard = card('Category scores', 'Weighted the same way as the geo-quick-audit skill', `<div class="card-b" style="display:flex;flex-direction:column;gap:11px">${cats}</div>`, '', '', 'col1');
    const route = (k, t, d, extra = '') => `<label class="route ${rt === k ? 'on' : ''}"><input type="radio" name="route" value="${k}" data-act="route" ${rt === k ? 'checked' : ''}><span style="flex:1"><b>${t}${extra}</b><span class="d">${d}</span></span></label>`;
    const cs = ui.connector;
    const conn = cs === 'ok' ? ' <span class="badge b-ok" style="margin-left:4px;font-size:11px">Connected</span>' : cs === 'missing' ? ' <span class="badge b-neu" style="margin-left:4px;font-size:11px">Not connected</span>' : '';
    let panel = '';
    if (rt === 'connector') panel = `<p class="small muted">Fetches robots.txt, llms.txt, sitemap and the homepage of <b style="color:var(--ink)">${esc(W.brand.domain)}</b>. ${cs === 'missing' ? `Connect <b>${A.SERVER}</b> from claude.ai's connector directory (it needs no sign-in), or use another route.` : 'The first run asks you to allow the connector.'}</p><button class="btn btn-p" data-act="auditConnector" ${ui.auditBusy || ro() ? 'disabled' : ''}>${ui.auditBusy ? icon('loader', 'spin') : icon('refresh')}${ui.auditBusy ? esc(ui.auditStep || 'Working…') : 'Run audit'}</button>`;
    if (rt === 'prompt') panel = `<p class="small muted">1. Copy this prompt into Claude (chat or Claude Code), where it can fetch pages. 2. Paste the JSON it returns below.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-o btn-sm" data-act="copyPrompt">${icon('copy', 's14')}Copy audit prompt</button></div><textarea class="input mono" data-draft="audit.json" placeholder='{"ciitedAudit": 1, ...}' aria-label="Paste the JSON Claude returned" style="min-height:120px;font-size:12px">${esc(ui.draft.audit.json || '')}</textarea><button class="btn btn-p" data-act="auditJson" ${ui.auditBusy || ro() ? 'disabled' : ''}>Score pasted facts</button>`;
    if (rt === 'files') panel = `<div class="drop" data-drop="1">${icon('upload', 's14')} Drop robots.txt, llms.txt or an .html file here, or <label style="color:var(--primary);cursor:pointer;text-decoration:underline">choose files<input type="file" multiple accept=".txt,.html,.htm,.md,text/plain,text/html" data-act="files" hidden></label></div>${['robots', 'llms', 'html'].map((k) => `<div class="field"><label for="f-${k}">${{ robots: 'robots.txt', llms: 'llms.txt', html: 'Homepage HTML (view source)' }[k]}</label><textarea id="f-${k}" class="input mono" data-draft="audit.${k}" style="min-height:${k === 'html' ? 120 : 80}px;font-size:12px">${esc(ui.draft.audit[k] || '')}</textarea></div>`).join('')}<button class="btn btn-p" data-act="auditFiles" ${ui.auditBusy || ro() ? 'disabled' : ''}>${ui.auditBusy ? icon('loader', 'spin') + esc(ui.auditStep || 'Working…') : 'Score these files'}</button>`;
    const routes = `<section class="card colh"><div class="card-h"><div><h2 class="card-t">How to fetch the site</h2><p class="card-d">Artifacts can't load other websites directly, so pick a route</p></div></div><div class="card-b" style="display:flex;flex-direction:column;gap:10px">${route('connector', A.SERVER + ' connector', 'One click from here.', conn)}${route('prompt', 'Copy an audit prompt', 'Run it in Claude, paste the result back.')}${route('files', 'Paste or drop files', 'Scored right here.')}<div style="display:flex;flex-direction:column;gap:10px;padding-top:6px">${panel}</div></div></section>${scheduleCard('audits')}`;
    let lower = '';
    if (s) {
      const bots = s.crawlers ? card('AI crawler access', 'From robots.txt · blocking training agents is a policy choice and is not penalised', `<div class="tw"><table class="tbl stack"><thead><tr><th>Agent</th><th>Operator</th><th>Purpose</th><th class="r">Status</th></tr></thead><tbody>${s.crawlers.map((b) => `<tr><td class="lead mono" style="font-size:13px">${esc(b.name)}</td><td data-l="Operator">${esc(b.op)}</td><td data-l="Purpose">${esc(b.purpose)}</td><td class="r" data-l="Status"><span class="badge ${b.status === 'Allowed' ? 'b-ok' : b.status === 'Blocked' ? 'b-bad' : 'b-neu'}">${esc(b.status)}</span></td></tr>`).join('')}</tbody></table></div>`, '', '', 'col2') : card('AI crawler access', '', '<div class="empty">robots.txt was not checked in this audit.</div>', '', '', 'col2');
      const fixes = card('Top 5 fixes', '', s.fixes.length ? `<ol class="card-b" style="margin:0;list-style:none;display:flex;flex-direction:column;gap:12px">${s.fixes.map((f, i) => `<li class="fix"><span class="n">${i + 1}</span><span style="flex:1;min-width:0"><span style="display:block;font-weight:500;line-height:1.35">${esc(f.title)}</span><span class="small muted">${esc(f.detail)}</span></span><span class="badge ${f.impact === 'High' ? 'b-bad' : f.impact === 'Medium' ? 'b-warn' : 'b-neu'}">${f.impact}</span></li>`).join('')}</ol>` : '<div class="empty">Nothing to fix in what was checked.</div>');
      const checks = card('Checks', s.critical.length ? `<span style="color:var(--bad)">${esc(s.critical.join(' '))}</span>` : '', `<div class="card-b" style="display:flex;flex-direction:column;gap:14px">${Object.values(s.cats).map((c) => `<div><p class="eyebrow" style="margin-bottom:6px">${esc(c.name)}</p><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px">${c.checks.map((k) => `<li style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><span style="min-width:0"><span style="display:block;font-weight:500">${esc(k.label)}</span>${k.note ? `<span class="small muted">${esc(k.note)}</span>` : ''}</span><span class="badge ${k.ok === true ? 'b-ok' : k.ok === 'part' ? 'b-warn' : k.ok === false ? 'b-bad' : 'b-neu'}">${k.ok === true ? 'pass' : k.ok === 'part' ? 'partial' : k.ok === false ? 'fail' : 'not checked'}</span></li>`).join('')}</ul></div>`).join('')}</div>`);
      lower = `<div class="row top-al">${bots}<div class="col1 stackv">${fixes}${checks}</div></div>`;
    }
    const cmp = compareAudits(s, auditResult(prev), prev);
    if (cmp) lower = cmp + lower;
    return `${roNote()}<div class="row">${scoreCard}${catCard}${routes}</div>${lower}`;
  }

  // ---------- Settings ----------
  function settings() {
    const t = ui.settingsTab; const W = ws(); const d = ui.draft;
    const tabs = `<div class="tabs" role="tablist">${[['brands', 'Brands'], ['prompts', 'Prompts'], ['models', 'Models & runs']].map(([k, l]) => `<button role="tab" class="${t === k ? 'on' : ''}" aria-selected="${t === k}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (t === 'brands') {
      if (!d.brands) d.brands = { name: W.brand.name, domain: W.brand.domain, aliases: (W.brand.aliases || []).join(', '), ws: W.name || W.brand.name, comps: (W.competitors || []).map((c) => ({ ...c, aliases: (c.aliases || []).join(', ') })) };
      const b = d.brands;
      body = card('Your brand', 'Mentions are matched on the name, domain and any aliases, as whole words', `<div class="card-b stackv"><div class="grid2"><div class="field"><label for="b-name">Brand name</label><input id="b-name" class="input" data-draft="brands.name" value="${esc(b.name)}"></div><div class="field"><label for="b-dom">Domain</label><input id="b-dom" class="input" data-draft="brands.domain" value="${esc(b.domain)}" placeholder="example.com"></div><div class="field"><label for="b-al">Aliases (comma separated)</label><input id="b-al" class="input" data-draft="brands.aliases" value="${esc(b.aliases)}" placeholder="Acme AI, AcmeHQ"></div><div class="field"><label for="b-ws">Workspace name</label><input id="b-ws" class="input" data-draft="brands.ws" value="${esc(b.ws)}"></div></div></div>`)
        + card('Competitors', 'Up to 8 brands to compare against', `<div class="card-b stackv">${b.comps.map((c, i) => `<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr)) auto;align-items:end"><div class="field"><label for="c-n${i}">Name</label><input id="c-n${i}" class="input" data-draft="brands.comps.${i}.name" value="${esc(c.name)}"></div><div class="field"><label for="c-d${i}">Domain</label><input id="c-d${i}" class="input" data-draft="brands.comps.${i}.domain" value="${esc(c.domain)}"></div><div class="field"><label for="c-a${i}">Aliases</label><input id="c-a${i}" class="input" data-draft="brands.comps.${i}.aliases" value="${esc(c.aliases || '')}"></div><button class="iconbtn" data-act="rmComp" data-v="${i}" aria-label="Remove ${esc(c.name || 'competitor')}">${icon('trash')}</button></div>`).join('')}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-o btn-sm" data-act="addComp" ${b.comps.length >= 8 ? 'disabled' : ''}>${icon('plus', 's14')}Add competitor</button></div></div>`)
        + `<div style="display:flex;gap:8px"><button class="btn btn-p" data-act="saveBrands" ${ro() ? 'disabled' : ''}>Save brands</button><button class="btn btn-g" data-act="resetDraft" data-v="brands">Discard changes</button></div>`;
    }
    if (t === 'prompts') {
      const list = S.st.prompts;
      body = card('Tracked prompts', `${list.filter((p) => p.tracking !== false).length} tracked of ${list.length}. Runs use the first ${W.promptLimit || 10} tracked prompts.`, `<div class="card-b stackv"><div class="grid2" style="grid-template-columns:minmax(0,1fr) 160px auto;align-items:end"><div class="field"><label for="np-t">New prompt</label><input id="np-t" class="input" data-draft="newPrompt.text" value="${esc(d.newPrompt.text || '')}" placeholder="Best tools for …"></div><div class="field"><label for="np-c">Topic</label><input id="np-c" class="input" data-draft="newPrompt.topic" value="${esc(d.newPrompt.topic || '')}" placeholder="Tools" list="topics"><datalist id="topics">${topics().map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div><button class="btn btn-p" data-act="addPrompt" ${ro() ? 'disabled' : ''}>${icon('plus')}Add</button></div>
        ${list.length ? `<div class="list">${list.map((p) => `<div><label class="switch" title="Track"><input type="checkbox" data-act="trackPrompt" data-v="${esc(p.id)}" ${p.tracking !== false ? 'checked' : ''} ${ro() ? 'disabled' : ''} aria-label="Track this prompt"><span></span></label><span style="flex:1 1 240px;min-width:0"><span style="display:block;font-weight:500;line-height:1.35">${esc(p.text)}</span><span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center"><span class="badge b-out">${esc(p.topic || 'General')}</span><button class="badge ${S.isBranded(p) ? 'b-info' : 'b-neu'} badge-btn" data-act="brandPrompt" data-v="${esc(p.id)}" aria-pressed="${S.isBranded(p)}" ${ro() ? 'disabled' : ''} title="Prompts that name you are left out of share of voice by default. Tap to change.">${S.isBranded(p) ? 'Names you' + (p.branded === true ? ' (set by hand)' : '') : 'Unbranded' + (p.branded === false ? ' (set by hand)' : '')}</button></span></span><button class="iconbtn" data-act="rmPrompt" data-v="${esc(p.id)}" aria-label="Delete prompt" ${ro() ? 'disabled' : ''}>${icon('trash')}</button></div>`).join('')}</div>` : '<div class="empty">No prompts yet.</div>'}
        <button class="btn btn-o btn-sm" data-act="suggestMore" style="width:fit-content" ${ro() || ui.busy ? 'disabled' : ''}>${ui.busy ? icon('loader', 'spin s14') : icon('sparkle', 's14')}Suggest 5 more with Claude</button></div>`);
    }
    if (t === 'models') {
      if (!d.models) d.models = { models: (W.models || S.MODELS.map((m) => m.id)).slice(), web: W.webSearch !== false, limit: W.promptLimit || 10 };
      const m = d.models;
      body = card('Models tracked', 'Each run asks every prompt to each of these', `<div class="card-b stackv">${S.MODELS.map((x) => `<label class="check"><input type="checkbox" data-draft="models.models" value="${x.id}" ${m.models.includes(x.id) ? 'checked' : ''}><span style="flex:1"><span style="display:block;font-weight:500">${x.label}</span><span class="small muted mono">${x.id}</span></span><span class="small muted">${x.note}</span></label>`).join('')}</div>`)
        + card('Run settings', '', `<div class="card-b stackv"><label class="check"><span style="flex:1"><span style="display:block;font-weight:500">Web search on by default</span><span class="small muted">Answers cite real sources; runs take longer</span></span><span class="switch"><input type="checkbox" data-draft="models.web" ${m.web ? 'checked' : ''} aria-label="Web search on by default"><span></span></span></label><div class="field"><div style="display:flex;justify-content:space-between"><label for="lim" class="lbl">Prompts per run</label><span class="num small">${m.limit}</span></div><input id="lim" type="range" min="1" max="25" value="${m.limit}" data-draft="models.limit"><p class="small muted">A run of ${m.limit} prompts × ${m.models.length} models is ${m.limit * m.models.length} answers on the runner's Claude usage.</p></div></div>`)
        + `<div style="display:flex;gap:8px"><button class="btn btn-p" data-act="saveModels" ${ro() || !m.models.length ? 'disabled' : ''}>Save</button></div>`
        + card('Sharing', '', `<div class="card-b small muted" style="line-height:1.6">Everyone you share this artifact with sees the same workspace. Contributors and Editors can run prompts, audits and change settings; Viewers can only look. Share it from the artifact's Share menu on claude.ai.</div>`);
    }
    return `${roNote()}${tabs}<div class="stackv" style="max-width:920px">${body}</div>`;
  }

  // ---------- Onboarding: URL → Claude researches → review and approve ----------
  function onboarding() {
    const o = ui.draft.onb; const busy = ui.busy;
    const intro = `<div><p class="eyebrow">Set up your workspace</p><h1>Track how Claude talks about your brand</h1><p class="muted" style="margin-top:10px;font-size:16px">Viz asks Claude models the questions your buyers ask, then measures who gets mentioned and which sources they cite. Everyone you share this page with sees the same workspace.</p></div>`;
    if (o.step !== 'review') {
      return `<div class="onb stackv">${intro}${ro() ? roNote() : ''}
        <section class="card"><div class="card-b stackv" style="padding-top:24px"><div class="field"><label for="o-url">Your website</label><div class="edit-row"><input id="o-url" class="input" data-draft="onb.url" value="${esc(o.url || '')}" placeholder="acme.com" inputmode="url" autocapitalize="off" autocomplete="url"><button class="btn btn-p" data-act="research" ${busy || !U.cleanDomain(o.url || '').includes('.') ? 'disabled' : ''}>${busy ? icon('loader', 'spin') + '<span class="hide-m">Researching…</span>' : icon('sparkle') + 'Research'}</button></div></div>
          ${busy ? `<div class="notice info">${icon('loader', 's14 spin')}<span>Claude is reading about ${esc(U.cleanDomain(o.url))}${R.canSearch() ? ' on the web' : ''}: what it sells, who it competes with and what buyers ask. This takes up to a minute.</span></div>` : `<p class="small muted">Claude proposes your brand name, industry, competitors and starter prompts. You check and edit everything before anything is saved. Uses one Claude call on your account.</p>`}
          <button class="btn btn-g btn-sm" style="width:fit-content" data-act="onbManual">Skip and fill in by hand</button></div></section></div>`;
    }
    const comps = o.comps || []; const prompts = o.prompts || [];
    return `<div class="onb stackv"><div><p class="eyebrow">Step 2 of 2 · Review</p><h1>Here's what Claude found</h1><p class="muted" style="margin-top:10px;font-size:16px">${o.researched ? 'Check each part and edit anything that is off. Nothing is saved until you approve.' : 'Fill in your brand, competitors and the questions to track.'}</p></div>
      ${o.confidence === 'low' ? `<div class="notice warn">${icon('help', 's14')}<span>Claude couldn't find much about this site, so treat these as guesses and edit freely.</span></div>` : ''}
      ${card('Your brand', '', `<div class="card-b stackv"><div class="grid2"><div class="field"><label for="o-n">Brand name</label><input id="o-n" class="input" data-draft="onb.name" value="${esc(o.name || '')}" placeholder="Acme"></div><div class="field"><label for="o-d">Website domain</label><input id="o-d" class="input" data-draft="onb.domain" value="${esc(o.domain || '')}" placeholder="acme.com" inputmode="url" autocapitalize="off"></div></div><div class="field"><label for="o-i">Industry</label><input id="o-i" class="input" data-draft="onb.industry" value="${esc(o.industry || '')}" placeholder="Project management software for agencies"></div><div class="field"><label for="o-desc">What it does</label><textarea id="o-desc" class="input" data-draft="onb.description" style="min-height:70px" placeholder="One sentence on what you sell and to whom">${esc(o.description || '')}</textarea></div></div>`)}
      ${card('Competitors', `${comps.length} of up to 8`, `<div class="card-b stackv">${comps.map((c, i) => `<div class="edit-row"><input class="input" data-draft="onb.comps.${i}.name" value="${esc(c.name)}" placeholder="Name" aria-label="Competitor name"><input class="input" data-draft="onb.comps.${i}.domain" value="${esc(c.domain)}" placeholder="domain.com" aria-label="Competitor domain"><button class="iconbtn" data-act="onbRm" data-k="comps" data-v="${i}" aria-label="Remove ${esc(c.name || 'competitor')}">${icon('x')}</button></div>`).join('')}<button class="btn btn-o btn-sm" style="width:fit-content" data-act="onbAdd" data-k="comps" ${comps.length >= 8 ? 'disabled' : ''}>${icon('plus', 's14')}Add competitor</button></div>`)}
      ${card('Prompts to track', 'Questions buyers might ask an AI assistant. The first 10 run by default.', `<div class="card-b stackv">${prompts.map((p, i) => `<div class="edit-row wrap"><input class="input" data-draft="onb.prompts.${i}.text" value="${esc(p.text)}" placeholder="Question" aria-label="Prompt"><input class="input" style="max-width:130px" data-draft="onb.prompts.${i}.topic" value="${esc(p.topic || '')}" placeholder="Topic" aria-label="Topic"><button class="iconbtn" data-act="onbRm" data-k="prompts" data-v="${i}" aria-label="Remove prompt">${icon('x')}</button></div>`).join('')}<button class="btn btn-o btn-sm" style="width:fit-content" data-act="onbAdd" data-k="prompts">${icon('plus', 's14')}Add prompt</button></div>`)}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-p" data-act="createWs" ${!o.name || !o.domain || ro() ? 'disabled' : ''}>Looks good, create workspace</button><button class="btn btn-g" data-act="onbRestart">Start over</button></div></div>`;
  }

  // ---------- Recommendations ----------
  const HOW = {
    'Make robots.txt reachable': ['Make sure /robots.txt returns 200 or a clean 404, never a 5xx.', 'Check your CDN or firewall is not blocking it.'],
    'Serve the site over HTTPS': ['Install a certificate (most hosts do this free).', 'Redirect every http:// URL to https:// with a 301.'],
    'Make the homepage return 200': ['Load the homepage with no cookies and check it returns 200 directly.', 'Remove redirect chains and bot challenges on the homepage.'],
    'Server-render the main text': ['Render headings and body copy in the HTML the server sends (SSR or static export).', 'Check with "view source": your main copy should be there without JavaScript.'],
    'Fix the <title>': ['Write a 10–65 character title naming the brand and what it does, e.g. "Acme · Scheduling software for clinics".'],
    'Add a meta description': ['Add <meta name="description"> of 50–160 characters stating what you offer and for whom.'],
    'Add a canonical link': ['Add <link rel="canonical" href="https://yourdomain/"> to the homepage head.'],
    'Use exactly one <h1>': ['Keep one <h1> that states what the page is about; turn other big headings into <h2>.'],
    'Set <html lang>': ['Add lang="en" (or your language) to the <html> tag.'],
    'Publish a sitemap': ['Generate /sitemap.xml from your CMS or framework.', 'Add a "Sitemap: https://yourdomain/sitemap.xml" line to robots.txt.'],
    'Add JSON-LD structured data': ['Add a <script type="application/ld+json"> block to the homepage.', 'Validate it at validator.schema.org.'],
    'Complete Organization JSON-LD': ['In an Organization block, set name, url and logo (an absolute image URL).'],
    'Add sameAs links to Organization schema': ['Add a sameAs array with your LinkedIn, Crunchbase, G2, GitHub or Wikipedia URLs.'],
    'Add a WebSite entity': ['Add a WebSite block with name and url, ideally in the same @graph as Organization.'],
    'Add a page-type entity': ['Add the type that matches the page: SoftwareApplication, Product, Service, LocalBusiness or FAQPage.'],
    'Publish /llms.txt': ['Create a plain-text markdown file at /llms.txt (not an HTML page).', 'Start with "# Brand", a "> one-line summary", then "## Docs" etc. with links.'],
    'Start llms.txt with an H1 name': ['Make the first line "# Your brand".'], 'Add a > summary to llms.txt': ['Add a one or two sentence summary on a line starting with "> ".'],
    'Add ## sections with links to llms.txt': ['Group key pages under ## headings: Product, Pricing, Docs, Customers, each as [Title](URL): note.'],
    'Say what you are in the first 150 words': ['Open the homepage copy with "Brand is a [category] for [audience] that [outcome]."', 'Avoid slogans in the hero; assistants quote plain definitions.'],
    'Add more substantive text': ['Add at least 300 words: what it does, who it is for, key features, pricing model, proof.'],
    'Lead each section with a direct answer': ['Start each section with 1–3 sentences that answer the heading directly, then add detail.'],
    'Add specific facts': ['Add numbers and specifics: prices, plan limits, integrations, customer counts, locations, founding year.'],
    'Add descriptive subheadings': ['Use at least three h2/h3 headings phrased the way people ask, e.g. "How much does Acme cost?"'],
    'Add an FAQ section': ['Add 5–8 real buyer questions as headings with short answers, and mark them up with FAQPage JSON-LD.'],
    'Name an author or the organization': ['Attribute content to a named person or the company, with a byline or Organization schema.'],
    'Show published or updated dates': ['Show "Updated <date>" on key pages, or link a dated blog or changelog from the homepage.'],
    'Link to an About page': ['Link an About page from the header or footer that says who runs the company.'],
    'Show contact details': ['Show an email, contact page, phone or address in the footer.'],
    'Link official profiles': ['Link LinkedIn, X, GitHub or YouTube from the footer.']
  };
  const keyOf = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return 'k' + (h >>> 0).toString(36); };
  // What changed between the latest audit and the one before it: score, each category, and checks that flipped.
  function compareAudits(s, p, prev) {
    if (!s || !p || s.overall == null || p.overall == null) return '';
    const st = (k) => (k.ok === true ? 'pass' : k.ok === 'part' ? 'partial' : k.ok === false ? 'fail' : null);
    const rankOf = { pass: 2, partial: 1, fail: 0 };
    const up = [], down = [];
    for (const [id, c] of Object.entries(s.cats)) {
      const pc = p.cats && p.cats[id]; if (!pc) continue;
      c.checks.forEach((k) => { const o = (pc.checks || []).find((x) => x.label === k.label); if (!o) return; const a = st(k), b = st(o); if (a == null || b == null || a === b) return; (rankOf[a] > rankOf[b] ? up : down).push({ cat: c.name, label: k.label, from: b, to: a }); });
    }
    const catRows = Object.entries(s.cats).map(([id, c]) => { const pc = p.cats && p.cats[id]; const dv = c.score != null && pc && pc.score != null ? c.score - pc.score : null; return `<div class="catrow"><span style="font-size:13px;font-weight:500">${esc(c.name)}</span><span class="num small muted" style="text-align:right">${pc && pc.score != null ? pc.score : '—'} → <b style="color:var(--ink);font-weight:600">${c.score ?? '—'}</b></span><span class="num small" style="text-align:right;font-weight:600;color:${dv > 0 ? 'var(--up)' : dv < 0 ? 'var(--down)' : 'var(--muted)'}">${dv == null ? '' : dv > 0 ? '+' + dv : dv}</span></div>`; }).join('');
    const item = (x, good) => `<li style="display:flex;gap:10px;align-items:flex-start"><span class="badge ${good ? 'b-ok' : 'b-bad'}">${good ? 'fixed' : 'new'}</span><span style="min-width:0"><span style="display:block;font-weight:500">${esc(x.label)}</span><span class="small muted">${esc(x.cat)} · ${x.from} → ${x.to}</span></span></li>`;
    const dOverall = s.overall - p.overall;
    const lists = up.length || down.length ? `<ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px">${up.map((x) => item(x, true)).join('')}${down.map((x) => item(x, false)).join('')}</ul>` : '<p class="small muted">No check changed result between these two audits.</p>';
    return card('Since last audit', `${esc(fmtDate(prev.at, true))} → latest · ${up.length} fixed · ${down.length} new problem${down.length === 1 ? '' : 's'}`, `<div class="card-b cmp"><div><div style="display:flex;align-items:baseline;gap:10px;margin-bottom:12px"><b class="num" style="font-size:28px;font-weight:700">${p.overall} → ${s.overall}</b><span class="num" style="font-weight:600;color:${dOverall > 0 ? 'var(--up)' : dOverall < 0 ? 'var(--down)' : 'var(--muted)'}">${dOverall > 0 ? '+' : ''}${dOverall} pts</span></div><div class="cmp-cats">${catRows}</div></div><div>${lists}</div></div>`, '', 'cmp');
  }
  function auditResult(a) {
    if (!a) return null;
    if (a.result) return a.result;
    if (a.facts) { try { return A.score(A.fromPastedJson(JSON.stringify({ ciitedAudit: 1, ...a.facts }))); } catch (e) { return null; } }
    return null;
  }
  function buildRecs() {
    const W = ws(); const out = []; const me = S.brandsOf(W)[0];
    const a = S.st.audits[0]; const s = auditResult(a);
    if (s) (s.all || s.fixes || []).forEach((f) => out.push({ key: keyOf('a:' + f.title), kind: 'Site', area: f.catName || 'Site', title: f.title, why: f.detail + (f.check ? ` · failing check: ${f.check}` : ''), steps: HOW[f.title] || [], impact: f.impact, gain: f.gain }));
    const runs = S.doneRuns().sort((x, y) => y.startedAt - x.startedAt); const r = runs[0];
    if (r) {
      const pText = {}; S.st.prompts.forEach((p) => (pText[p.id] = p.text));
      for (const [pid, byM] of Object.entries(r.entries || {})) {
        if (!pText[pid]) continue; const ms = Object.values(byM); if (!ms.length) continue;
        const hit = ms.some((e) => (e.b || []).some((b) => b[0] === me.name)); if (hit) continue;
        const firsts = {}; ms.forEach((e) => { const f = (e.b || [])[0]; if (f) firsts[f[0]] = (firsts[f[0]] || 0) + 1; });
        const lead = Object.entries(firsts).sort((x, y) => y[1] - x[1])[0];
        out.push({ key: keyOf('p:' + pid), kind: 'Visibility', area: 'Content', title: `Get into answers for "${pText[pid]}"`, why: `${ms.length === 1 ? 'The model asked did not mention' : `None of the ${ms.length} models mentioned`} ${me.name}${lead ? `; ${lead[0]} came up first` : ''}.`, steps: ['Publish (or expand) a page that answers this exact question in its first paragraph.', `Include a short, fair comparison${lead ? ' with ' + lead[0] : ''} and specific facts assistants can quote.`, 'Link it from your homepage or docs and add it to llms.txt.'], impact: lead ? 'High' : 'Medium', gain: null });
      }
      const A2 = S.agg(r);
      Object.entries(A2.domains).map(([d, x]) => ({ d, ...x })).sort((x, y) => y.a - x.a).slice(0, 8).forEach((x) => {
        const [t] = S.domainType(x.d, W); const share = A2.withSources ? Math.round((x.a / A2.withSources) * 100) : 0; if (share < 20) return;
        if (t === 'Review') out.push({ key: keyOf('d:' + x.d), kind: 'Visibility', area: 'Off-site', title: `Build your presence on ${x.d}`, why: `Claude cited ${x.d} in ${share}% of answers with sources.`, steps: ['Claim and complete your profile, with current pricing and features.', 'Ask happy customers for recent reviews.'], impact: share >= 40 ? 'High' : 'Medium', gain: null });
        else if (t === 'UGC') out.push({ key: keyOf('d:' + x.d), kind: 'Visibility', area: 'Off-site', title: `Show up in discussions on ${x.d}`, why: `Claude cited ${x.d} in ${share}% of answers with sources.`, steps: ['Find the threads behind these answers (see Citations) and join genuinely, disclosing who you are.', 'Answer recurring questions with useful, non-promotional detail.'], impact: share >= 40 ? 'High' : 'Medium', gain: null });
        else if (t === 'Competitor') out.push({ key: keyOf('d:' + x.d), kind: 'Visibility', area: 'Content', title: `Answer what ${x.d} is cited for`, why: `A competitor's own site was cited in ${share}% of answers with sources.`, steps: ['Open Citations to see which of their pages are cited.', 'Publish your own, more specific pages on those topics: comparisons, pricing, guides.'], impact: 'Medium', gain: null });
        else if (t === 'Editorial' || t === 'Reference') out.push({ key: keyOf('d:' + x.d), kind: 'Visibility', area: 'Off-site', title: `Get covered by ${x.d}`, why: `Claude cited ${x.d} in ${share}% of answers with sources.`, steps: ['Check whether you are in their lists or articles; if not, pitch an update with fresh data.'], impact: 'Low', gain: null });
      });
      const byModel = (r.models || []).map((m) => ({ m, v: S.brandRow(S.agg(r, { model: m }), me.name).vis })).filter((x) => x.v != null);
      if (byModel.length > 1) { byModel.sort((x, y) => x.v - y.v); const lo = byModel[0], hi = byModel[byModel.length - 1]; if (hi.v - lo.v >= 15) out.push({ key: keyOf('m:' + lo.m), kind: 'Visibility', area: 'Content', title: `Close the gap in ${S.modelLabel(lo.m)}`, why: `${S.modelLabel(lo.m)} mentions you in ${Math.round(lo.v)}% of answers versus ${Math.round(hi.v)}% for ${S.modelLabel(hi.m)}. Smaller models lean harder on well-known, clearly stated facts.`, steps: ['Make your one-sentence definition consistent across your site, profiles and listings.', 'Get listed on the review and reference sites these answers cite.'], impact: 'Medium', gain: null }); }
    }
    const rank = { High: 0, Medium: 1, Low: 2 };
    return out.sort((x, y) => rank[x.impact] - rank[y.impact] || (y.gain || 0) - (x.gain || 0));
  }
  // Counts for the status line: open recommendations and the site-score upside.
  function recCounts() {
    const all = buildRecs(); const st = S.st.recState; const open = all.filter((x) => !(st[x.key] && st[x.key].status === 'done'));
    const s = auditResult(S.st.audits[0]);
    const gain = s ? Math.min(100 - (s.overall || 0), Math.round(open.filter((x) => x.kind === 'Site').reduce((t, x) => t + (x.gain || 0), 0))) : 0;
    return { open: open.length, gain };
  }
  function recsView() {
    const all = buildRecs(); const st = S.st.recState; const f = ui.recFilter || 'open'; const kind = ui.recKind || '';
    const statusOf = (k) => (st[k] && st[k].status) || 'todo';
    const list = all.filter((x) => (!kind || x.kind === kind) && (f === 'all' || (f === 'open' ? statusOf(x.key) !== 'done' : statusOf(x.key) === 'done')));
    const done = all.filter((x) => statusOf(x.key) === 'done').length;
    const s = auditResult(S.st.audits[0]); const potential = Math.min(100 - (s && s.overall || 0), Math.round(all.filter((x) => x.kind === 'Site' && statusOf(x.key) !== 'done').reduce((t, x) => t + (x.gain || 0), 0)));
    const plan = S.st.plan;
    const impactB = (i) => `<span class="badge ${i === 'High' ? 'b-bad' : i === 'Medium' ? 'b-warn' : 'b-neu'}">${i}</span>`;
    const head = `<div class="kpis"><div class="kpi"><p class="k">Open actions</p><p class="v">${all.length - done}</p><p class="s">${done} done</p></div><div class="kpi"><p class="k">Site score</p><p class="v">${s ? s.overall : '—'}</p><p class="s">${s ? esc(s.label) : '<a href="#audit">Run an audit</a>'}</p></div><div class="kpi"><p class="k">Potential gain</p><p class="v">${s ? '+' + potential : '—'}</p><p class="s">If every open site fix passes</p></div><div class="kpi"><p class="k">Visibility gaps</p><p class="v">${all.filter((x) => x.kind === 'Visibility').length}</p><p class="s">${S.doneRuns().length ? 'From the latest run' : '<a href="#runs">Run prompts</a>'}</p></div></div>`;
    const planCard = card(`${icon('sparkle')} Claude's action plan`, plan ? `Written ${esc(fmtDate(plan.at, true))} by ${esc(S.nameOf(plan.by))} from the audit and latest run` : 'A prioritised plan specific to your brand, written by Claude from your audit and visibility gaps',
      plan ? `<div class="card-b stackv">${plan.summary ? `<p style="font-size:15px">${esc(plan.summary)}</p>` : ''}<ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:14px">${plan.items.map((x, i) => `<li class="fix"><span class="n">${i + 1}</span><span style="flex:1;min-width:0"><span style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-weight:600">${esc(x.title)}</b>${impactB(x.impact)}<span class="badge b-out">${esc(x.area)}</span><span class="badge b-out">Effort ${esc(x.effort)}</span></span><span class="small muted" style="display:block;margin-top:2px">${esc(x.why)}</span>${x.steps.length ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.55">${x.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</span></li>`).join('')}</ol></div>` : `<div class="empty"><p>Uses one Claude call on your account.</p></div>`,
      `<button class="btn ${plan ? 'btn-o' : 'btn-p'} btn-sm" data-act="makePlan" ${ui.busy || ro() ? 'disabled' : ''}>${ui.busy ? icon('loader', 'spin s14') + 'Writing…' : icon(plan ? 'refresh' : 'sparkle', 's14') + (plan ? 'Rewrite plan' : 'Write plan')}</button>`);
    const seg = `<div class="seg" role="group" aria-label="Status">${[['open', 'To do'], ['done', 'Done'], ['all', 'All']].map(([k, l]) => `<button data-act="recFilter" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const chips = `<div class="seg" role="group" aria-label="Type">${[['', 'All types'], ['Site', 'Site'], ['Visibility', 'Visibility']].map(([k, l]) => `<button data-act="recKind" data-v="${k}" class="${kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const items = list.map((x) => { const stt = statusOf(x.key); const who = st[x.key] && st[x.key].by; if (who) S.names([who]); return `<div class="rec-w" data-swipe="${x.key}" data-done="${stt === 'done' ? 1 : 0}"><div class="rec-bg" aria-hidden="true">${icon('check', 's14')}<span>${stt === 'done' ? 'Undo' : 'Done'}</span></div><div class="rec ${stt === 'done' ? 'done' : ''}"><label class="check-c" title="Mark done"><input type="checkbox" data-act="recToggle" data-v="${x.key}" ${stt === 'done' ? 'checked' : ''} ${ro() ? 'disabled' : ''} aria-label="Mark done: ${esc(x.title)}"></label><div style="flex:1;min-width:0"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b class="rt">${esc(x.title)}</b>${impactB(x.impact)}<span class="badge b-out">${esc(x.area)}</span>${x.gain ? `<span class="badge b-ok">up to +${x.gain} pts</span>` : ''}</div><p class="small muted" style="margin-top:3px">${esc(x.why)}</p>${x.steps.length ? `<ul class="steps">${x.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${stt === 'done' && who ? `<p class="small muted" style="margin-top:4px">Done by ${esc(S.nameOf(who))} ${esc(ago(st[x.key].at))}</p>` : ''}</div></div></div>`; }).join('');
    const listCard = card('Recommendations', `From your latest site audit and prompt run. Tick them off as your team ships them${matchMedia('(pointer: coarse)').matches ? ' (or swipe one left)' : ''}; the next audit or run confirms the result.`, `<div class="card-b">${all.length ? (items || `<div class="empty">Nothing here. ${f === 'open' ? 'All done!' : ''}</div>`) : `<div class="empty"><p>Run a site audit and some prompts to get recommendations.</p><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><a class="btn btn-p" href="#audit">Run site audit</a><a class="btn btn-o" href="#runs">Run prompts</a></div></div>`}</div>`, `${chips}${seg}`);
    return `${roNote()}${head}${listCard}${planCard}`;
  }

  // ---------- Schedules (Claude Code scheduled tasks) ----------
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function scheduleCard(kind) {
    const sc = S.st.schedules[kind]; const d = (ui.draft.sched[kind] = ui.draft.sched[kind] || {});
    const cs = ui.sched; const label = kind === 'runs' ? 'prompt runs' : 'site audits';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const hourOpt = (h) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' });
    if (d.cadence == null) { d.cadence = sc ? sc.cadence : 'weekly'; d.hour = sc ? sc.hour : (kind === 'runs' ? 10 : 11); d.dow = sc ? sc.dow : 1; d.env = sc ? sc.envId : ''; }
    const mine = !sc || sc.createdBy === S.st.me;
    if (sc) S.names([sc.createdBy]);
    const tinfo = sc && ui.triggers[sc.triggerId];
    const req = S.st.schedReq[kind]; if (req) S.names([req.by]);
    const fields = (withEnv) => `<div class="grid2"><div class="field"><label for="sc-${kind}-c">How often</label><select id="sc-${kind}-c" class="input" data-draft="sched.${kind}.cadence"><option value="daily"${d.cadence === 'daily' ? ' selected' : ''}>Every day</option><option value="weekly"${d.cadence === 'weekly' ? ' selected' : ''}>Every week</option></select></div>
        ${d.cadence === 'weekly' ? `<div class="field"><label for="sc-${kind}-d">Day</label><select id="sc-${kind}-d" class="input" data-draft="sched.${kind}.dow">${DOW.map((n, i) => `<option value="${i}"${+d.dow === i ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label for="sc-${kind}-h">Time (${esc(tz)})</label><select id="sc-${kind}-h" class="input" data-draft="sched.${kind}.hour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}"${+d.hour === h ? ' selected' : ''}>${hourOpt(h)}</option>`).join('')}</select></div>
        ${withEnv ? `<div class="field"><label for="sc-${kind}-e">Cloud environment</label><select id="sc-${kind}-e" class="input" data-draft="sched.${kind}.env">${cs.state === 'loading' ? '<option>Loading…</option>' : (cs.envs || []).length ? cs.envs.map((e) => `<option value="${esc(e.id)}"${d.env === e.id ? ' selected' : ''}>${esc(e.name)}</option>`).join('') : '<option value="">None found</option>'}</select></div>` : ''}</div>`;
    const reqText = (x) => cadenceText({ ...x, tz: x.tz || tz });
    let body;
    if (sc && !mine) {
      // Teammates can't edit someone else's scheduled task, but they can suggest a change the creator applies in one tap.
      body = `<p style="font-weight:500">${esc(cadenceText(sc))}</p><p class="small muted">Set up by ${esc(S.nameOf(sc.createdBy))}. It runs on their Claude account, so only they can change or remove it.</p>
        ${req && req.by === S.st.me ? `<div class="notice info">${icon('clock', 's14')}<span>You suggested <b>${esc(reqText(req))}</b>${req.note ? ` · “${esc(req.note)}”` : ''}. ${esc(S.nameOf(sc.createdBy))} sees it next time they open this page.</span></div><button class="btn btn-g btn-sm" data-act="schedReqDrop" data-v="${kind}" style="width:fit-content">Withdraw suggestion</button>`
        : ro() ? '' : ui.reqOpen === kind ? `<p class="eyebrow" style="margin:4px 0 0">Suggest a change</p>${fields(false)}<div class="field"><label for="sc-${kind}-n">Note (optional)</label><input id="sc-${kind}-n" class="input" data-draft="sched.${kind}.note" maxlength="200" value="${esc(d.note || '')}" placeholder="Why the change helps"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-p btn-sm" data-act="schedReq" data-v="${kind}">Send suggestion</button><button class="btn btn-g btn-sm" data-act="schedReqOpen" data-v="">Cancel</button></div>`
        : `<button class="btn btn-o btn-sm" data-act="schedReqOpen" data-v="${kind}" style="width:fit-content">Suggest a change</button>`}`;
    } else if (cs.state === 'unavailable') body = `<div class="notice info">${icon('help', 's14')}<span>Scheduling needs the <b>Claude Code Remote</b> connector, which this view doesn't have. Open the page on claude.ai with Claude Code connected, or keep running ${label} by hand.</span></div>`;
    else {
      const envs = cs.envs || [];
      body = `${sc && req && req.by !== S.st.me ? `<div class="notice warn" style="flex-wrap:wrap">${icon('help', 's14')}<span style="flex:1 1 200px">${esc(S.nameOf(req.by))} suggests <b>${esc(reqText(req))}</b>${req.note ? ` · “${esc(req.note)}”` : ''}</span><span style="display:flex;gap:8px"><button class="btn btn-p btn-sm" data-act="schedReqApply" data-v="${kind}" ${ui.schedBusy || !envs.length ? 'disabled' : ''}>Apply</button><button class="btn btn-g btn-sm" data-act="schedReqDrop" data-v="${kind}">Dismiss</button></span></div>` : ''}${sc ? `<div class="notice ${tinfo && tinfo.last && tinfo.last.status && tinfo.last.status !== 'SUCCEEDED' ? 'warn' : 'info'}">${icon('clock', 's14')}<span><b>${esc(cadenceText(sc))}</b>${tinfo && tinfo.next ? ` · next ${esc(fmtDate(tinfo.next, true))}` : ''}${tinfo && tinfo.last ? ` · last ${esc((tinfo.last.status || '').toLowerCase())} ${esc(ago(tinfo.last.at))}` : ''}${tinfo && tinfo.gone ? ' · this scheduled task no longer exists. Save to make a new one.' : ''}</span></div>` : ''}
        ${fields(true)}
        ${kind === 'audits' ? '<p class="small muted">The audit session fetches your site directly, so pick an environment whose network can reach it.</p>' : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-p btn-sm" data-act="schedSave" data-v="${kind}" ${ui.schedBusy || ro() || !envs.length ? 'disabled' : ''}>${ui.schedBusy === kind ? icon('loader', 'spin s14') : icon('clock', 's14')}${sc ? 'Update schedule' : 'Turn on schedule'}</button>${sc ? `<button class="btn btn-o btn-sm" data-act="schedFire" data-v="${kind}" ${ui.schedBusy ? 'disabled' : ''}>${icon('play', 's14')}Run now</button><button class="btn btn-g btn-sm" data-act="schedOff" data-v="${kind}" ${ui.schedBusy ? 'disabled' : ''}>Turn off</button>` : ''}</div>`;
    }
    return card(`Scheduled ${label}`, `Runs in a Claude Code cloud session on the account of whoever sets it up, even when nobody has this page open. ${kind === 'runs' ? 'Answers are matched to brands the next time someone opens the page.' : 'Scored when it lands.'}`, `<div class="card-b stackv">${body}</div>`, '', 'sched-' + kind, 'colh');
  }
  const cadenceText = (sc) => `${sc.cadence === 'daily' ? 'Every day' : 'Every ' + DOW[sc.dow]} at ${new Date(2000, 0, 1, sc.hour).toLocaleTimeString(undefined, { hour: 'numeric' })} (${sc.tz})`;

  return { home, competitors, topics: topicsView, models: modelsView, prompts: promptsView, citations, runs: runsView, alerts: () => alertsCard(false), audit, settings, onboarding, recommendations: recsView, recCounts, scheduleCard, auditResult, computeAlerts };
})();
