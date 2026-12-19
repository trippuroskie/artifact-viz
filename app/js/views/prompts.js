// Viz · Prompts: table, answer detail, highlighted mentions
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const card = (...a) => VX.card(...a);
  const chipSel = (...a) => VX.chipSel(...a);
  const topics = (...a) => VX.topics(...a);
  const sources = (...a) => VX.sources(...a);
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
        <div><p class="eyebrow">Sources Claude cited</p>${(r.sources || []).length ? `<div class="list">${r.sources.slice(0, 10).map((s) => { const d = U.domainOf(s.url); const [t, c] = S.domainType(d, ws()); const u = U.safeUrl(s.url); return `<div><div style="flex:1;min-width:0"><p class="trunc" style="font-weight:500;font-size:13px">${U.extLink(u, esc(s.title || d), ' style="color:inherit"')}</p><p class="small muted">${esc(d)}</p></div><span class="badge ${c}">${t}</span></div>`; }).join('')}</div>` : '<p class="small muted">No sources for this answer.</p>'}</div>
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

  Object.assign(VX, { promptsView, detail, highlight });
}
