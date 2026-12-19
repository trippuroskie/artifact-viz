// Shared workspace state, kept live from the artifact's database.
// Documents: ws/main · prompts/{id} · runs/{id} · results/{run__prompt__model} · audits/{id} · locks/run
window.S = (() => {
  const st = {
    db: null, user: null, me: null, canWrite: null,
    ws: undefined, prompts: [], runs: [], audits: [], recState: {}, plan: null, schedules: {}, schedReq: {}, includeBranded: false,
    latestResults: [], latestResultsRun: null,
    loaded: { ws: false, prompts: false, runs: false, audits: false },
    slow: false, offline: false, names: {}
  };
  let onChange = () => {};
  let unResults = null;
  let raf = 0;
  const changed = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; onChange(); }); };

  const MODELS = [
    { id: 'claude-haiku-5-5', label: 'Haiku 5.5', tier: 'quick', note: 'fastest' },
    { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', tier: 'default', note: 'balanced' },
    { id: 'claude-opus-5-5', label: 'Opus 5.5', tier: 'complex', note: 'most capable' }
  ];
  const modelLabel = (id) => (MODELS.find((m) => m.id === id) || { label: id }).label;

  async function init(cb) {
    onChange = cb;
    const timer = setTimeout(() => { st.slow = true; changed(); }, 10000);
    const db = await claude.use('db');
    st.db = db;
    st.user = await claude.use('user');
    if (st.user) {
      try { st.me = await st.user.id(); } catch (e) {}
      try { st.canWrite = await st.user.can('data.write'); } catch (e) {}
    }
    if (!db) { clearTimeout(timer); st.offline = true; changed(); return; }
    const done = (k) => (snap) => { if (!snap.metadata || !snap.metadata.fromCache) { st.loaded[k] = true; if (Object.values(st.loaded).every(Boolean)) { clearTimeout(timer); st.slow = false; } } };
    const err = (e) => { console.warn('db', e); st.offline = e && e.code === 'revoked'; changed(); };
    db.doc('ws/main').onSnapshot((s) => { st.ws = s.exists ? s.data() : null; if (!s.exists && s.metadata.fromCache) st.ws = undefined; done('ws')(s); changed(); }, err);
    db.collection('prompts').onSnapshot((q) => { st.prompts = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); done('prompts')(q); changed(); }, err);
    db.collection('runs').orderBy('startedAt', 'desc').limit(60).onSnapshot((q) => { st.runs = q.docs.map((d) => ({ id: d.id, ...d.data() })); done('runs')(q); watchLatest(); changed(); }, err);
    db.collection('recstate').onSnapshot((q) => { const m = {}; q.docs.forEach((d) => { const v = d.data(); m[v.key] = v; }); st.recState = m; changed(); }, (e) => console.warn(e));
    db.doc('recs/plan').onSnapshot((s) => { st.plan = s.exists ? s.data() : null; changed(); }, (e) => console.warn(e));
    db.collection('schedules').onSnapshot((q) => { const m = {}; q.docs.forEach((d) => (m[d.id] = { id: d.id, ...d.data() })); st.schedules = m; changed(); }, (e) => console.warn(e));
    db.collection('schedreq').onSnapshot((q) => { const m = {}; q.docs.forEach((d) => (m[d.id] = { id: d.id, ...d.data() })); st.schedReq = m; changed(); }, (e) => console.warn(e));
    db.collection('audits').orderBy('at', 'desc').limit(20).onSnapshot((q) => { st.audits = q.docs.map((d) => ({ id: d.id, ...d.data() })); done('audits')(q); changed(); }, err);
  }

  // Results of the newest run stay live (progress feed + prompt detail).
  function watchLatest() {
    const r = st.runs[0]; const id = r ? r.id : null;
    if (id === st.latestResultsRun) return;
    st.latestResultsRun = id; st.latestResults = [];
    if (unResults) { unResults(); unResults = null; }
    if (!id || !st.db) return;
    unResults = st.db.collection('results').where('runId', '==', id).onSnapshot((q) => { st.latestResults = q.docs.map((d) => ({ id: d.id, ...d.data() })); changed(); }, (e) => console.warn(e));
  }
  const resultsCache = {};
  async function resultsFor(runId) {
    if (runId === st.latestResultsRun) return st.latestResults;
    if (resultsCache[runId]) return resultsCache[runId];
    const q = await st.db.collection('results').where('runId', '==', runId).get();
    return (resultsCache[runId] = q.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  async function names(ids) {
    const need = ids.filter((i) => i && !(i in st.names));
    if (need.length && st.user && st.user.profiles) {
      try { const ps = await st.user.profiles(need); need.forEach((i) => { st.names[i] = (ps && ps[i] && ps[i].name) || ''; }); changed(); } catch (e) { need.forEach((i) => (st.names[i] = '')); }
    }
  }
  const nameOf = (id) => (id && id === st.me ? 'You' : (st.names[id] || 'Someone'));

  // ---- metrics -------------------------------------------------------
  const brandsOf = (ws) => ws ? [{ name: ws.brand.name, domain: ws.brand.domain, aliases: ws.brand.aliases || [], primary: true }, ...(ws.competitors || []).map((c) => ({ ...c, primary: false }))] : [];
  // A scheduled session reports less often than a browser, so it gets longer before it counts as stopped.
  const isLive = (r) => r.status === 'running' && Date.now() - (r.heartbeat || r.startedAt) < (r.source === 'scheduled' ? 900000 : 180000);
  const statusOf = (r) => (r.status === 'running' && !isLive(r) ? 'interrupted' : r.status === 'imported' ? 'processing' : r.status);
  const doneRuns = () => st.runs.filter((r) => ['completed', 'partial'].includes(statusOf(r)) || (statusOf(r) === 'interrupted' && r.entries && Object.keys(r.entries).length));

  // Branded prompts name your own brand ("Skullcandy vs JLab"), so assistants mention you because the question did.
  // They are left out of share of voice and other totals unless the viewer includes them.
  // A prompt's branded field (true/false) overrides the automatic check.
  let brandedMemo = { key: '', set: new Set() };
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function namesYou(text, ws = st.ws) {
    if (!ws) return false;
    const names = [ws.brand.name, ...(ws.brand.aliases || [])].map((x) => String(x || '').trim()).filter((x) => x.length >= 2);
    if (!names.length) return false;
    return new RegExp(`(^|[^\\p{L}\\p{N}])(${names.map(reEsc).join('|')})(?=$|[^\\p{L}\\p{N}])`, 'iu').test(String(text || ''));
  }
  const isBranded = (p) => (p.branded === true ? true : p.branded === false ? false : namesYou(p.text));
  function brandedIds() {
    const ws = st.ws; if (!ws) return new Set();
    const key = JSON.stringify([ws.brand.name, ws.brand.aliases || [], st.prompts.map((p) => [p.id, p.text, p.branded])]);
    if (key !== brandedMemo.key) brandedMemo = { key, set: new Set(st.prompts.filter(isBranded).map((p) => p.id)) };
    return brandedMemo.set;
  }

  // Aggregate a run's entries ({promptId: {model: {b:[[name,pos,sent]], d:[domains], n}}}) under filters.
  function agg(run, f = {}) {
    const a = { answers: 0, withSources: 0, brands: {}, domains: {}, totalMentions: 0 };
    if (!run || !run.entries) return a;
    const topicOf = {}; st.prompts.forEach((p) => (topicOf[p.id] = p.topic || 'General'));
    const skip = (f.branded != null ? f.branded : st.includeBranded) || f.prompt ? null : brandedIds();
    for (const [pid, byModel] of Object.entries(run.entries)) {
      if (skip && skip.has(pid)) continue;
      if (f.topic && (topicOf[pid] || 'General') !== f.topic) continue;
      if (f.prompt && pid !== f.prompt) continue;
      for (const [model, e] of Object.entries(byModel)) {
        if (f.model && model !== f.model) continue;
        a.answers++;
        (e.b || []).forEach(([name, pos, sent]) => {
          const b = a.brands[name] || (a.brands[name] = { m: 0, ps: 0, pc: 0, ss: 0, sc: 0 });
          b.m++; a.totalMentions++;
          if (pos) { b.ps += pos; b.pc++; }
          if (typeof sent === 'number') { b.ss += sent; b.sc++; }
        });
        const ds = Array.from(new Set(e.d || []));
        if (ds.length) a.withSources++;
        (e.d || []).forEach((d) => { const x = a.domains[d] || (a.domains[d] = { c: 0, a: 0 }); x.c++; });
        ds.forEach((d) => a.domains[d].a++);
      }
    }
    return a;
  }
  function brandRow(a, name) {
    const b = a.brands[name];
    if (!b) return { sov: a.totalMentions ? 0 : null, vis: a.answers ? 0 : null, pos: null, sent: null, m: 0 };
    return { sov: a.totalMentions ? (b.m / a.totalMentions) * 100 : null, vis: a.answers ? (b.m / a.answers) * 100 : null, pos: b.pc ? b.ps / b.pc : null, sent: b.sc ? b.ss / b.sc : null, m: b.m };
  }
  const OWN = (d, ws) => ws && d === U.cleanDomain(ws.brand.domain);
  function domainType(d, ws) {
    if (OWN(d, ws)) return ['Owned', 'b-ok'];
    if (ws && (ws.competitors || []).some((c) => U.cleanDomain(c.domain) === d)) return ['Competitor', 'b-bad'];
    if (/(^|\.)(reddit|quora|youtube|stackexchange|stackoverflow|medium|substack|x|twitter|linkedin|facebook|news\.ycombinator)\./.test(d + '.') || /ycombinator\.com$/.test(d)) return ['UGC', 'b-info'];
    if (/(^|\.)(g2|capterra|trustpilot|trustradius|getapp|softwareadvice|producthunt|yelp)\./.test(d + '.')) return ['Review', 'b-warn'];
    if (/wikipedia\.org$|wikidata|britannica/.test(d)) return ['Reference', 'b-neu'];
    return ['Editorial', 'b-out'];
  }

  // Pull to refresh: read everything once more, in case a phone's live connection went quiet in the background.
  async function refresh() {
    const db = st.db; if (!db) return;
    const [w, p, r, a] = await Promise.all([db.doc('ws/main').get(), db.collection('prompts').get(), db.collection('runs').orderBy('startedAt', 'desc').limit(60).get(), db.collection('audits').orderBy('at', 'desc').limit(20).get()]);
    st.ws = w.exists ? w.data() : null;
    st.prompts = p.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
    st.runs = r.docs.map((d) => ({ id: d.id, ...d.data() }));
    st.audits = a.docs.map((d) => ({ id: d.id, ...d.data() }));
    watchLatest(); changed();
  }
  return { namesYou, isBranded, brandedIds, refresh, st, init, MODELS, modelLabel, resultsFor, names, nameOf, brandsOf, isLive, statusOf, doneRuns, agg, brandRow, domainType, changed };
})();
