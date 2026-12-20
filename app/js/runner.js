// Runs prompts against Claude models in the clicking viewer's browser and saves everything to the shared db.
window.R = (() => {
  let sample = null, limits = null, ready = null;
  const live = { running: false, ctl: null, notice: '', runId: null };

  function getSample() {
    if (!ready) ready = (async () => {
      sample = await claude.use('sample');
      if (sample) { try { limits = await sample.limits(); } catch (e) { limits = null; } }
      S.changed();
      return sample;
    })();
    return ready;
  }
  const canSearch = () => !!(limits && limits.webSearch);
  const FATAL = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'session_expired'];
  const errCopy = (e) => ({
    not_granted: 'Claude access was not allowed for this page.',
    sampling_disabled: 'Claude is not available for this account.',
    rate_limited: e && e.reason === 'usage_limit' ? 'You have reached your Claude usage limit. Try again later.' : 'Claude asked us to slow down. Try again in a minute.',
    session_expired: 'Please sign in to Claude again.',
    refused: 'Claude declined this request.',
    invalid_json: 'Claude did not return the expected format. Try again.',
    cancelled: 'Stopped.'
  }[e && e.code] || 'Something went wrong talking to Claude. Try again.');

  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Mentions: first appearance of the brand's name, domain or aliases, as whole words. Position = order of first appearance.
  function detect(text, brands) {
    const hits = [];
    for (const b of brands) {
      const terms = [b.name, b.domain, ...(b.aliases || [])].map((t) => String(t || '').trim()).filter((t) => t.length > 1);
      let idx = -1;
      for (const t of terms) {
        const m = new RegExp('(^|[^\\p{L}\\p{N}])' + reEsc(t) + '(?![\\p{L}\\p{N}])', 'iu').exec(text);
        if (m) { const i = m.index + m[1].length; if (idx < 0 || i < idx) idx = i; }
      }
      if (idx >= 0) hits.push({ name: b.name, idx, primary: b.primary });
    }
    hits.sort((a, b) => a.idx - b.idx);
    return hits.map((h, i) => ({ ...h, pos: i + 1 }));
  }

  async function sentiment(text, mentioned) {
    if (!mentioned.length) return {};
    const prompt = `You rate how an AI assistant's answer portrays brands.\nBrands: ${mentioned.map((m) => JSON.stringify(m.name)).join(', ')}\n\nAnswer to rate:\n"""\n${text.slice(0, 12000)}\n"""\n\nReply with only a JSON object mapping each brand name above to a number from -1 (very negative) to 1 (very positive); 0 is neutral or merely listed. Example: {"Acme": 0.4}`;
    try {
      const v = await sample.json(prompt, { modelTier: 'quick' });
      const out = {}; mentioned.forEach((m) => { const n = Number(v && v[m.name]); if (isFinite(n)) out[m.name] = Math.max(-1, Math.min(1, n)); });
      return out;
    } catch (e) { if (FATAL.includes(e.code)) throw e; return {}; }
  }

  async function ask(promptText, model, webSearch, signal) {
    const m = S.MODELS.find((x) => x.id === model);
    const opts = { model, modelTier: m ? m.tier : 'default', cache: false, signal };
    if (webSearch && canSearch()) opts.webSearch = true;
    for (let attempt = 0; ; attempt++) {
      try { return await sample(promptText, opts); }
      catch (e) {
        if (e.code === 'rate_limited' && e.reason !== 'usage_limit' && attempt < 3) {
          const wait = 20 * (attempt + 1);
          live.notice = `Claude asked us to slow down. Retrying ${m ? m.label : model} in ${wait}s. Nothing is lost.`; S.changed();
          await U.sleep(wait * 1000); live.notice = ''; S.changed();
          if (signal.aborted) throw { code: 'cancelled' };
          continue;
        }
        throw e;
      }
    }
  }

  // Phones suspend a page when the screen locks or Claude goes to the background, which stops a run.
  // Keep the screen awake while a run is going (where the browser allows it), and let anyone resume a stopped run.
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } }
  function letSleep() { try { wake && wake.release(); } catch (e) {} wake = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && live.running) { keepAwake(); live.beat && live.beat(); } });

  // What a run asked of Claude. The app cannot see tokens or plan usage, only calls and time.
  const newUsage = () => ({ answer: 0, search: 0, sentiment: 0, failed: 0, ms: 0, chars: 0, activeMs: 0, byModel: {} });
  function tally(u, model, { ms, chars, search, sentiment: rated }) {
    u.answer++; if (search) u.search++; if (rated) u.sentiment++;
    u.ms += ms; u.chars += chars;
    const b = u.byModel[model] || { n: 0, ms: 0, chars: 0 };
    u.byModel[model] = { n: b.n + 1, ms: b.ms + ms, chars: b.chars + chars };
  }
  // Average seconds per answer from earlier runs with the same web-search setting, per model.
  function secsPerAnswer(runs, model, web) {
    let n = 0, ms = 0;
    runs.forEach((r) => { if (!!r.webSearch !== !!web || !r.usage || !r.usage.byModel) return; const b = r.usage.byModel[model]; if (b && b.n) { n += b.n; ms += b.ms; } });
    return n >= 3 ? ms / n / 1000 : null;
  }

  // Pairs of a run that have no answer yet.
  const missingOf = (r) => { const out = []; (r.promptIds || []).forEach((pid) => (r.models || []).forEach((m) => { if (!(r.entries && r.entries[pid] && r.entries[pid][m])) out.push([pid, m]); })); return out; };

  async function start({ promptIds, models, webSearch, resumeId }) {
    const { db, me, ws } = S.st;
    if (live.running) return;
    if (!(await getSample())) { U.toast('Claude is not available in this view.', true); return; }
    const running = S.st.runs.find((r) => S.isLive(r));
    if (running) { U.toast('A run is already in progress.', true); return; }
    const lock = db.doc('locks/run');
    const holder = me || U.uid();
    let got;
    try { got = await lock.acquire({ holder, ttlMs: 90000 }); } catch (e) { got = { acquired: true }; }
    if (!got.acquired) { U.toast('Someone else just started a run.', true); return; }

    const brands = S.brandsOf(ws);
    let run, runId, tasks;
    if (resumeId) {
      const old = S.st.runs.find((r) => r.id === resumeId);
      if (!old) { U.toast('That run is gone.', true); return; }
      const pById = {}; S.st.prompts.forEach((p) => (pById[p.id] = p));
      tasks = missingOf(old).filter(([pid]) => pById[pid]).map(([pid, m]) => ({ p: pById[pid], m }));
      if (!tasks.length) { U.toast('Nothing left to run.'); return; }
      runId = old.id;
      const { id, ...data } = old;
      run = { ...data, entries: JSON.parse(JSON.stringify(data.entries || {})), status: 'running', heartbeat: Date.now(), failed: 0, error: null, resumedAt: Date.now(), resumedBy: me || null, webSearch: !!(old.webSearch && canSearch()), usage: { ...newUsage(), ...(old.usage || {}), byModel: { ...((old.usage && old.usage.byModel) || {}) } } };
      try { await db.collection('runs').doc(runId).update({ status: 'running', heartbeat: run.heartbeat, failed: 0, error: null, resumedAt: run.resumedAt, resumedBy: run.resumedBy }); } catch (e) { U.toast('Could not resume the run. You may not have edit access.', true); return; }
    } else {
      const prompts = S.st.prompts.filter((p) => promptIds.includes(p.id));
      tasks = []; prompts.forEach((p) => models.forEach((m) => tasks.push({ p, m })));
      runId = 'r' + Date.now().toString(36);
      const n0 = S.st.runs.length ? Math.max(...S.st.runs.map((r) => r.number || 0)) + 1 : 1;
      run = { number: n0, status: 'running', startedAt: Date.now(), heartbeat: Date.now(), startedBy: me || null, models, promptIds: prompts.map((p) => p.id), webSearch: !!(webSearch && canSearch()), total: tasks.length, done: 0, failed: 0, entries: {}, fallbacks: 0, usage: newUsage(), brands: brands.map((b) => b.name), primary: ws.brand.name };
      try { await db.collection('runs').doc(runId).set(run); } catch (e) { U.toast('Could not start the run. You may not have edit access.', true); return; }
    }
    const ref = db.collection('runs').doc(runId); const n = run.number;
    keepAwake();

    live.running = true; live.runId = runId; live.ctl = new AbortController(); live.notice = ''; S.changed();
    let chain = Promise.resolve();
    const save = (patch) => (chain = chain.then(() => ref.update({ ...patch, heartbeat: Date.now() })).catch((e) => console.warn(e)));
    live.beat = () => save({});
    const renew = setInterval(() => { lock.acquire({ holder, ttlMs: 90000 }).catch(() => {}); save({}); }, 30000);
    let fatal = null; let i = 0;

    async function worker() {
      while (i < tasks.length && !fatal && !live.ctl.signal.aborted) {
        const { p, m } = tasks[i++]; live.asking = m;
        try {
          const t0 = Date.now();
          const res = await ask(p.text, m, run.webSearch, live.ctl.signal);
          const askMs = Date.now() - t0;
          const text = res.text || '';
          const hits = detect(text, brands);
          const sent = await sentiment(text, hits);
          tally(run.usage, m, { ms: askMs, chars: text.length, search: run.webSearch, sentiment: hits.length > 0 });
          const sources = (res.sources || []).map((s) => ({ url: U.safeUrl(s.url) || '', title: String(s.title || '').slice(0, 200) })).filter((s) => s.url).slice(0, 20);
          const domains = sources.map((s) => U.domainOf(s.url)).filter(Boolean);
          // modelApplied is absent when another model answered (or the viewer's app can't say).
          const fellBack = !res.modelApplied;
          await db.collection('results').doc(`${runId}__${p.id}__${m}`).set({
            runId, promptId: p.id, model: m, modelApplied: res.modelApplied || null, tierApplied: res.modelTierApplied || null,
            answer: text.slice(0, 20000), truncated: !!res.truncated, sources,
            brands: hits.map((h) => ({ name: h.name, pos: h.pos, sent: sent[h.name] ?? null })), at: Date.now()
          });
          run.entries = { ...run.entries, [p.id]: { ...(run.entries[p.id] || {}), [m]: { b: hits.map((h) => [h.name, h.pos, sent[h.name] ?? null]), d: domains, n: sources.length } } };
          run.done++; if (fellBack) run.fallbacks++;
          save({ done: run.done, entries: run.entries, fallbacks: run.fallbacks, usage: run.usage });
        } catch (e) {
          if (e && e.code === 'cancelled') break;
          if (e && (FATAL.includes(e.code) || (e.code === 'rate_limited'))) { fatal = e; break; }
          run.failed++; run.usage.failed = (run.usage.failed || 0) + 1; save({ failed: run.failed, usage: run.usage });
          console.warn('task failed', p.id, m, e);
        }
      }
    }
    const pass0 = Date.now();
    await Promise.all([worker(), worker()]);
    run.usage.activeMs = (run.usage.activeMs || 0) + (Date.now() - pass0);
    clearInterval(renew); letSleep(); live.beat = null; live.asking = null;
    const cancelled = live.ctl.signal.aborted;
    // A resumed run can still end up complete; judge by what is saved, not only this pass.
    const complete = !missingOf(run).length;
    const status = cancelled ? 'cancelled' : complete ? 'completed' : fatal ? (run.done ? 'partial' : 'failed') : run.failed ? (run.done ? 'partial' : 'failed') : 'completed';
    save({ status, finishedAt: Date.now(), error: fatal ? errCopy(fatal) : null, usage: run.usage });
    await chain;
    live.running = false; live.ctl = null; live.notice = ''; S.changed();
    if (fatal) U.toast(errCopy(fatal), true);
    else if (!cancelled) U.toast(`Run #${n} finished: ${run.done} answers.`);
  }
  function cancel() { if (live.ctl) live.ctl.abort(); }

  // Onboarding helper: competitors + starter prompts for a brand.
  async function suggest({ brand, domain, industry, count }) {
    if (!(await getSample())) throw { code: 'not_granted' };
    const prompt = `${U.DATA_NOTE}\n\nYou help set up AI-visibility tracking for a company.\nCompany: ${brand}\nWebsite: ${U.cleanDomain(domain) || 'unknown'}\nIndustry or category: ${industry || 'unknown'}\n\n1. List up to 5 real direct competitors (name and main website domain). Only include companies you are confident exist.\n2. Write ${count} realistic questions a potential buyer might ask an AI assistant when researching this category. Do NOT name ${brand} in most of them: we want to see whether assistants bring it up on their own. Mix topics such as tools, comparisons, pricing, how-to, and problems. Give each a short topic label (one or two words).\n\nReply with only JSON: {"competitors":[{"name":"","domain":""}],"prompts":[{"text":"","topic":""}]}`;
    const opts = {};
    if (canSearch()) opts.webSearch = true;
    return sample.json(prompt, opts);
  }

  // Onboarding: research a company from its URL. One call, with web search when offered.
  async function research(url) {
    if (!(await getSample())) throw { code: 'not_granted' };
    const domain = U.cleanDomain(url);
    if (!domain) throw new Error('That website address is not a public site.');
    const prompt = `${U.DATA_NOTE}\n\nResearch the company whose website is https://${domain}/ so we can track how AI assistants talk about it.${canSearch() ? ' Search the web, including the site itself.' : ''}\n\nWork out:\n- name: the brand name as customers say it\n- industry: the category it competes in, in a few words (for example "Project management software for agencies")\n- description: one plain sentence on what it sells and to whom\n- audience: who buys it, in a few words\n- competitors: up to 6 real direct competitors with their main domains. Only companies you are confident exist.\n- prompts: 8 realistic questions a potential buyer would ask an AI assistant while researching this category. Do NOT name the brand in at least 6 of them. Mix topics such as best tools, comparisons, pricing, how-to and problems; give each a one or two word topic.\n- confidence: "high" if you found the site or solid sources, "low" if you are guessing.\n\nReply with only JSON: {"name":"","industry":"","description":"","audience":"","competitors":[{"name":"","domain":""}],"prompts":[{"text":"","topic":""}],"confidence":"high"}`;
    const opts = { model: 'claude-sonnet-5-5', modelTier: 'default' };
    if (canSearch()) opts.webSearch = true;
    const r = await sample.json(prompt, opts);
    const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    return {
      name: str(r && r.name, 80), domain, industry: str(r && r.industry, 160), description: str(r && r.description, 300), audience: str(r && r.audience, 120),
      comps: ((r && r.competitors) || []).filter((c) => c && c.name).slice(0, 8).map((c) => ({ name: str(c.name, 80), domain: U.cleanDomain(c.domain) })).filter((c) => U.cleanDomain(c.domain) !== domain),
      prompts: ((r && r.prompts) || []).filter((p) => p && p.text).slice(0, 10).map((p) => ({ text: str(p.text, 500), topic: str(p.topic, 40) || 'General' })),
      confidence: r && r.confidence === 'low' ? 'low' : 'high'
    };
  }

  // Recommendations: a short prioritised plan from the audit and visibility gaps.
  async function plan(ctx) {
    if (!(await getSample())) throw { code: 'not_granted' };
    const prompt = `${U.DATA_NOTE}\n\nYou are a GEO (generative engine optimisation) consultant. Write a prioritised action plan for ${ctx.brand} (${ctx.domain}), ${ctx.industry || 'industry unknown'}, to get mentioned and cited more by AI assistants.\n\nSite audit: ${ctx.score == null ? 'not run yet' : ctx.score + '/100'}. Failing checks: ${JSON.stringify(ctx.fails)}\nVisibility (latest run): share of voice ${ctx.sov == null ? 'unknown' : ctx.sov.toFixed(1) + '%'}, rank ${ctx.rank || 'unknown'}. Leader: ${ctx.leader || 'unknown'}.\nQuestions where no model mentioned ${ctx.brand}: ${JSON.stringify(ctx.gaps)}\nMost cited sources: ${JSON.stringify(ctx.sources)}\n\nGive 6 to 8 actions, most valuable first. Each needs concrete steps someone can do this month, specific to this company, not generic SEO advice. Reply with only JSON: {"summary":"one sentence","items":[{"title":"","why":"","steps":["",""],"effort":"S|M|L","impact":"High|Medium|Low","area":"Site|Content|Off-site|Technical"}]}`;
    const r = await sample.json(prompt, { model: 'claude-sonnet-5-5', modelTier: 'default' });
    const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    return {
      summary: str(r && r.summary, 300),
      items: ((r && r.items) || []).slice(0, 10).map((x) => ({ title: str(x.title, 140), why: str(x.why, 400), steps: (Array.isArray(x.steps) ? x.steps : []).slice(0, 6).map((t) => str(t, 300)).filter(Boolean), effort: ['S', 'M', 'L'].includes(x.effort) ? x.effort : 'M', impact: ['High', 'Medium', 'Low'].includes(x.impact) ? x.impact : 'Medium', area: str(x.area, 20) || 'Site' })).filter((x) => x.title)
    };
  }

  // Repair runs whose answers reached the results collection but not the run's totals
  // (for example a run stopped between the two writes). Checked once per run per visit.
  const healed = new Set(); let healing = false;
  async function heal() {
    const { db, canWrite } = S.st;
    if (!db || canWrite === false || healing || live.running) return;
    const todo = S.st.runs.filter((r) => !healed.has(r.id) && !S.isLive(r) && r.status !== 'imported' && R_missing(r) > 0 && (r.failed > 0 || ['partial', 'failed', 'cancelled', 'running'].includes(r.status)));
    if (!todo.length) return;
    healing = true;
    try {
      for (const r of todo) {
        healed.add(r.id);
        let res; try { const q = await db.collection('results').where('runId', '==', r.id).get(); res = q.docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); continue; }
        const add = (res || []).filter((x) => Array.isArray(x.brands) && !(r.entries && r.entries[x.promptId] && r.entries[x.promptId][x.model]) && (r.promptIds || []).includes(x.promptId) && (r.models || []).includes(x.model));
        if (!add.length) continue;
        const entries = JSON.parse(JSON.stringify(r.entries || {}));
        add.forEach((x) => { const src = x.sources || []; (entries[x.promptId] = entries[x.promptId] || {})[x.model] = { b: x.brands.map((h) => [h.name, h.pos, h.sent ?? null]), d: src.map((s) => U.domainOf(s.url)).filter(Boolean), n: src.length }; });
        const done = Object.values(entries).reduce((t, byM) => t + Object.keys(byM).length, 0);
        const left = missingOf({ ...r, entries }).length;
        const patch = { entries, done, failed: left, healedAt: Date.now() };
        if (r.status !== 'running') patch.status = left ? 'partial' : 'completed';
        try { await db.collection('runs').doc(r.id).update(patch); U.toast(`Recovered ${add.length} saved answer${add.length === 1 ? '' : 's'} for run #${r.number}.`); } catch (e) { console.warn(e); }
      }
    } finally { healing = false; }
  }
  const R_missing = (r) => missingOf(r).length;

  return { heal, missingOf, research, plan, live, getSample, canSearch, start, cancel, suggest, errCopy, detect, secsPerAnswer, limits: () => limits, sample: () => sample };
})();
