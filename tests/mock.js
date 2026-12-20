// Stand-in for the artifact runtime, for local checks only.
(() => {
  const store = new Map(); const subs = new Set();
  const notify = () => setTimeout(() => subs.forEach((f) => f()), 0);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  // Like the real runtime may, hand out read-only data so code that edits it in place fails here too (opt out with ?mutable).
  const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
  const ro = (x) => (location.search.includes('mutable') ? clone(x) : freeze(clone(x)));
  const docRef = (path) => ({
    id: path.split('/').pop(), path,
    get: async () => snapDoc(path),
    set: async (d) => { store.set(path, clone(d)); notify(); },
    update: async (d) => { if (!store.has(path)) throw { code: 'not_found' }; store.set(path, { ...store.get(path), ...clone(d) }); notify(); },
    delete: async () => { store.delete(path); notify(); },
    onSnapshot: (cb) => { const f = () => cb(snapDoc(path)); subs.add(f); f(); return () => subs.delete(f); },
    acquire: async () => ({ acquired: true })
  });
  const snapDoc = (path) => ({ id: path.split('/').pop(), exists: store.has(path), data: () => ro(store.get(path)), metadata: { fromCache: false } });
  const coll = (name, q = { w: [], o: null, l: 0 }) => ({
    doc: (id) => docRef(name + '/' + id),
    where: (f, op, v) => coll(name, { ...q, w: [...q.w, [f, v]] }),
    orderBy: (f, dir) => coll(name, { ...q, o: [f, dir] }),
    limit: (n) => coll(name, { ...q, l: n }),
    get: async () => run(name, q),
    onSnapshot: (cb) => { const f = () => cb(run(name, q)); subs.add(f); f(); return () => subs.delete(f); }
  });
  const run = (name, q) => {
    let docs = [...store.entries()].filter(([k]) => k.startsWith(name + '/') && k.split('/').length === 2).map(([k, v]) => ({ id: k.split('/')[1], v }));
    q.w.forEach(([f, v]) => (docs = docs.filter((d) => d.v[f] === v)));
    if (q.o) docs.sort((a, b) => (a.v[q.o[0]] > b.v[q.o[0]] ? 1 : -1) * (q.o[1] === 'desc' ? -1 : 1));
    if (q.l) docs = docs.slice(0, q.l);
    return { docs: docs.map((d) => ({ id: d.id, data: () => ro(d.v) })), metadata: { fromCache: false } };
  };
  const db = { doc: (p) => docRef(p), collection: (n) => coll(n) };
  window.__store = store;
  const brands = ['Northwind', 'Contoso', 'Fabrikam', 'Litware'];
  const sample = async (input, opts) => {
    await new Promise((r) => setTimeout(r, 150));
    const order = brands.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    return { text: `For this, many teams look at ${order.join(', then ')}. ${order[0]} is popular for its reporting.\n\nIt depends on budget.`, sources: [{ url: 'https://www.g2.com/x', title: 'G2 reviews' }, { url: 'https://reddit.com/r/x', title: 'Reddit thread' }, { url: 'https://northwind.example/blog', title: 'Northwind blog' }], modelApplied: opts.model };
  };
  sample.json = async (input) => input.includes('Research the company') ? { name: 'Northwind', industry: 'Product analytics for SaaS teams', description: 'Northwind sells self-serve product analytics to startups.', audience: 'Product managers', competitors: [{ name: 'Contoso', domain: 'contoso.example' }, { name: 'Fabrikam', domain: 'https://www.fabrikam.example/' }], prompts: [{ text: 'Best product analytics tool for a seed-stage startup?', topic: 'Tools' }, { text: 'Contoso alternatives', topic: 'Comparisons' }], confidence: 'high' } : input.includes('action plan') ? { summary: 'Fix structured data, then win review sites.', items: [{ title: 'Publish a comparison page', why: 'You are missing from comparison prompts.', steps: ['Write it', 'Link it'], effort: 'M', impact: 'High', area: 'Content' }] } : input.includes('competitors') ? { competitors: [{ name: 'Contoso', domain: 'contoso.example' }], prompts: [{ text: 'Best analytics tool?', topic: 'Tools' }] } : input.includes('definition') ? { definition: true, answerFirst: false, specificFacts: true } : Object.fromEntries(brands.map((b) => [b, 0.3]));
  sample.limits = async () => ({ webSearch: true });
  const user = { id: async () => 'u1', can: async () => true, profiles: async (ids) => Object.fromEntries(ids.map((i) => [i, { name: i === 'u1' ? 'Sam Lee' : 'Alex Kim' }])) };
  const trig = {};
  const remote = (tool, inp) => { if (tool === 'list_environments') return { environments: [{ environment_id: 'env_1', name: 'Default', state: 'active' }] }; if (tool === 'create_trigger') { const id = 'trig_' + Math.random().toString(36).slice(2, 8); trig[id] = inp; window.__lastTrigger = inp; return { trigger: { id, next_run_at: '2026-12-21T15:07:00Z' } }; } if (tool === 'list_triggers') return { data: Object.keys(trig).map((id) => ({ id, next_run_at: '2026-12-21T15:07:00Z' })) }; if (tool === 'update_trigger') { window.__lastTrigger = inp; return { trigger: { id: inp.trigger_id } }; } if (tool === 'delete_trigger') { delete trig[inp.trigger_id]; return { ok: true }; } return { ok: true }; };
  const mcp = { describeTool: async () => ({ inputSchema: { properties: { urls: {}, objective: {} } } }), callTool: async (s, t, inp) => s === 'Claude Code Remote' ? { content: [{ type: 'text', text: JSON.stringify(remote(t, inp)) + 'warning: note' }] } : ({ structuredContent: { results: inp.urls.map((u) => ({ url: u, full_content: u.endsWith('robots.txt') ? 'User-agent: *\nAllow: /\nUser-agent: GPTBot\nDisallow: /' : u.endsWith('llms.txt') ? '# Northwind\n> Analytics\n## Docs\n- [Guide](https://x/guide)' : u.endsWith('sitemap.xml') ? '<urlset></urlset>' : '<html lang="en"><head><title>Northwind analytics for teams</title><meta name="description" content="x"><script type="application/ld+json">{"@type":"Organization","name":"N","url":"u"}</script></head><body><h1>Northwind</h1><p>' + 'word '.repeat(400) + '</p><a href="/about">About</a></body></html>' })) } }) };
  window.claude = { use: async (n) => ({ db, user, sample, mcp }[n] || null) };
  // seed
  if (!location.hash.includes('empty') && !window.__noSeed) {
    const now = Date.now();
    store.set('ws/main', { name: 'Northwind', brand: { name: 'Northwind', domain: 'northwind.example', aliases: [] }, competitors: [{ id: 'c1', name: 'Contoso', domain: 'contoso.example' }, { id: 'c2', name: 'Fabrikam', domain: 'fabrikam.example' }, { id: 'c3', name: 'Litware', domain: 'litware.example' }], industry: 'Analytics', models: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'], webSearch: true, promptLimit: 10, createdAt: now });
    const ps = ['What is the best product analytics tool for startups?', 'Northwind vs Contoso for dashboards', 'How much does a BI tool cost?', 'Which analytics tools integrate with Slack?', 'Easiest way to build a KPI dashboard'];
    const tp = ['Tools', 'Comparisons', 'Pricing', 'Integrations', 'How-to'];
    ps.forEach((t, i) => store.set('prompts/p' + i, { text: t, topic: tp[i], tracking: true, createdAt: now + i }));
    const models = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'];
    for (let r = 0; r < 4; r++) {
      const entries = {};
      ps.forEach((t, i) => { entries['p' + i] = {}; models.forEach((m, j) => { const ord = brands.slice((i + j + r) % 4).concat(brands.slice(0, (i + j + r) % 4)).slice(0, 2 + ((i + r) % 3)); entries['p' + i][m] = { b: ord.map((b, k) => [b, k + 1, 0.2 + k * 0.1]), d: ['g2.com', 'reddit.com', i % 2 ? 'northwind.example' : 'contoso.example'], n: 3 }; if (r === 3) store.set(`results/r${r}__p${i}__${m}`, { runId: 'r' + r, promptId: 'p' + i, model: m, modelApplied: m, answer: `Good options include ${ord.join(', ')}. ${ord[0]} stands out for teams that want quick dashboards.`, sources: [{ url: 'https://www.g2.com/categories/analytics', title: 'Best analytics software' }, { url: 'https://reddit.com/r/analytics', title: 'r/analytics thread' }], brands: ord.map((b, k) => ({ name: b, pos: k + 1, sent: 0.3 })), at: now - (3 - r) * 86400000 }); }); });
      store.set('runs/r' + r, { number: r + 1, status: r === 2 ? 'partial' : 'completed', startedAt: now - (3 - r) * 86400000 - 3600000, finishedAt: now - (3 - r) * 86400000 - 3000000, heartbeat: 0, startedBy: r % 2 ? 'u1' : 'u2', models, promptIds: ps.map((_, i) => 'p' + i), webSearch: true, total: 15, done: 15, failed: 0, entries, fallbacks: 0, usage: { answer: 15, search: 15, sentiment: 12, failed: 0, ms: 360000, chars: 33000, activeMs: 190000, byModel: { 'claude-haiku-5-5': { n: 5, ms: 90000, chars: 10500 }, 'claude-sonnet-5-5': { n: 5, ms: 120000, chars: 10800 }, 'claude-opus-5-5': { n: 5, ms: 150000, chars: 11700 } } } });
    }
    store.set('runs/simp', { number: 5, status: 'imported', source: 'scheduled', startedAt: now - 600000, heartbeat: now - 60000, importedAt: now - 60000, startedBy: null, models: ['claude-haiku-5-5'], promptIds: ['p0', 'p1'], webSearch: true, total: 2, done: 2, failed: 0, entries: {}, fallbacks: 0, usage: { answer: 2, search: 2, sentiment: 2, failed: 0, ms: 40000, chars: 4200, activeMs: 21000, byModel: { 'claude-haiku-5-5': { n: 2, ms: 40000, chars: 4200 } } } });
    store.set('results/simp__p0__claude-haiku-5-5', { runId: 'simp', promptId: 'p0', model: 'claude-haiku-5-5', modelApplied: null, answer: 'Try Contoso or Northwind. Fabrikam too.', sources: [{ url: 'https://www.g2.com/x', title: 'G2' }], brands: null, pending: true, at: now - 100000 });
    store.set('results/simp__p1__claude-haiku-5-5', { runId: 'simp', promptId: 'p1', model: 'claude-haiku-5-5', modelApplied: null, answer: 'Litware is the usual pick.', sources: [], brands: null, pending: true, at: now - 90000 });
    // Phone scenario: a run that stopped when the screen locked, schedules owned by different people, an older audit.
    { const e = {}; ['p0', 'p1'].forEach((pid) => { e[pid] = {}; ['claude-haiku-5-5', 'claude-sonnet-5-5'].forEach((m) => (e[pid][m] = { b: [['Contoso', 1, 0.4], ['Northwind', 2, 0.3]], d: ['g2.com'], n: 1 })); }); e.p2 = { 'claude-haiku-5-5': { b: [['Litware', 1, 0.2]], d: [], n: 0 } };
      store.set('runs/rstop', { number: 6, status: 'running', startedAt: now - 1500000, heartbeat: now - 1440000, startedBy: 'u1', models: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'], promptIds: ['p0', 'p1', 'p2'], webSearch: true, total: 9, done: 5, failed: 0, entries: e, fallbacks: 0 }); }
    store.set('runs/rheal', { number: 4, status: 'partial', startedAt: now - 3 * 86400000 + 1000, finishedAt: now - 3 * 86400000 + 60000, heartbeat: 0, startedBy: 'u1', models: ['claude-haiku-5-5'], promptIds: ['p0', 'p1'], webSearch: true, total: 2, done: 0, failed: 2, entries: {}, fallbacks: 0 });
    ['p0', 'p1'].forEach((pid) => store.set(`results/rheal__${pid}__claude-haiku-5-5`, { runId: 'rheal', promptId: pid, model: 'claude-haiku-5-5', modelApplied: 'claude-haiku-5-5', answer: 'Contoso and Northwind both work.', sources: [{ url: 'https://www.g2.com/a', title: 'G2' }], brands: [{ name: 'Contoso', pos: 1, sent: 0.2 }, { name: 'Northwind', pos: 2, sent: 0.3 }], at: now - 3 * 86400000 + 30000 }));
    store.set('schedules/runs', { triggerId: 'trig_other', cadence: 'weekly', hour: 10, dow: 1, envId: 'env_1', envName: 'Default', tz: 'America/New_York', createdBy: 'u2', at: now - 86400000 });
    store.set('schedules/audits', { triggerId: 'trig_mine', cadence: 'weekly', hour: 11, dow: 1, envId: 'env_1', envName: 'Default', tz: 'America/New_York', createdBy: 'u1', at: now - 86400000 });
    store.set('schedreq/audits', { kind: 'audits', cadence: 'daily', dow: 1, hour: 8, tz: 'America/New_York', note: 'We ship site changes daily', by: 'u2', at: now - 3600000 });
    store.set('audits/a0', { domain: 'northwind.example', at: now - 8 * 86400000, by: 'u2', route: 'files', facts: { robots: { status: 'ok', text: 'User-agent: GPTBot\nDisallow: /' }, llms: { status: 'absent', text: '' }, sitemap: false, https: true, status200: true, title: 'Northwind', description: null, canonical: null, h1Count: 0, lang: null, words: 120, jsShell: false, jsonld: null, headings: [], definition: false, answerFirst: false, specificFacts: false, faq: false, author: false, dates: false, about: true, contact: false, social: false } });
    store.set('audits/s1', { domain: 'northwind.example', at: now - 200000, by: null, route: 'scheduled', facts: { robots: { status: 'ok', text: 'User-agent: *\nAllow: /' }, llms: { status: 'absent', text: '' }, sitemap: true, https: true, status200: true, title: 'Northwind analytics', description: null, canonical: null, h1Count: 2, lang: 'en', words: 220, jsShell: false, jsonld: null, headings: ['A'], definition: false, answerFirst: false, specificFacts: true, faq: false, author: true, dates: false, about: true, contact: false, social: true } });
  }
})();
