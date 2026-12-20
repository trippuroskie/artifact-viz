// Viz · Settings
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const card = (...a) => VX.card(...a);
  const ro = (...a) => VX.ro(...a);
  const roNote = (...a) => VX.roNote(...a);
  const topics = (...a) => VX.topics(...a);
  const sources = (...a) => VX.sources(...a);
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
        + card('Run settings', '', `<div class="card-b stackv"><label class="check"><span style="flex:1"><span style="display:block;font-weight:500">Web search on by default</span><span class="small muted">Answers cite real sources; runs take longer</span></span><span class="switch"><input type="checkbox" data-draft="models.web" ${m.web ? 'checked' : ''} aria-label="Web search on by default"><span></span></span></label><div class="field"><div style="display:flex;justify-content:space-between"><label for="lim" class="lbl">Prompts per run</label><span class="num small">${m.limit}</span></div><input id="lim" type="range" min="1" max="50" value="${m.limit}" data-draft="models.limit"><p class="small muted">A run of ${m.limit} prompts × ${m.models.length} models is ${m.limit * m.models.length} answers on the runner's Claude usage.</p></div></div>`)
        + `<div style="display:flex;gap:8px"><button class="btn btn-p" data-act="saveModels" ${ro() || !m.models.length ? 'disabled' : ''}>Save</button></div>`
        + card('Sharing', '', `<div class="card-b small muted" style="line-height:1.6">Everyone you share this artifact with sees the same workspace. Contributors and Editors can run prompts, audits and change settings; Viewers can only look. Share it from the artifact's Share menu on claude.ai.</div>`);
    }
    return `${roNote()}${tabs}<div class="stackv" style="max-width:920px">${body}</div><a class="ghlink" href="${U.REPO_URL}" target="_blank" rel="noopener noreferrer" aria-label="Viz source code on GitHub, MIT License">${U.GH_ICON}<span>Open source on GitHub · MIT License</span></a>`;
  }

  Object.assign(VX, { settings });
}
