// GEO site audit. Every route (connector fetch, copied prompt, pasted files) produces the same `facts`,
// which are scored with the rubric from ciited-skills geo-quick-audit/SKILL.md.
window.A = (() => {
  const SERVER = 'Parallel Search', TOOL = 'web_fetch';
  const BOTS = [
    ['GPTBot', 'OpenAI', 'Training'], ['OAI-SearchBot', 'OpenAI', 'Search'], ['ChatGPT-User', 'OpenAI', 'User fetch'],
    ['ClaudeBot', 'Anthropic', 'Training'], ['Claude-SearchBot', 'Anthropic', 'Search'], ['Claude-User', 'Anthropic', 'User fetch'],
    ['PerplexityBot', 'Perplexity', 'Search'], ['Perplexity-User', 'Perplexity', 'User fetch'],
    ['Googlebot', 'Google', 'Search'], ['Google-Extended', 'Google', 'Training'], ['Bingbot', 'Microsoft', 'Search'],
    ['Applebot-Extended', 'Apple', 'Training'], ['CCBot', 'Common Crawl', 'Training'], ['meta-externalagent', 'Meta', 'Training']
  ];
  const SEARCH_BOTS = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Bingbot'];

  // robots.txt: a bot uses its most specific User-agent group (else *); the longest matching rule wins; ties go to Allow.
  function parseRobots(text) {
    const groups = []; let cur = null, lastWasUA = false; const sitemaps = [];
    String(text || '').split(/\r?\n/).forEach((raw) => {
      const line = raw.replace(/#.*$/, '').trim(); if (!line) return;
      const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line); if (!m) return;
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === 'user-agent') { if (!cur || !lastWasUA) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasUA = true; return; }
      lastWasUA = false;
      if (k === 'sitemap') { sitemaps.push(v); return; }
      if (cur && (k === 'allow' || k === 'disallow')) cur.rules.push({ allow: k === 'allow', path: v });
    });
    return { groups, sitemaps };
  }
  function ruleMatches(rule, path) {
    if (!rule) return false;
    let re = '^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    if (re.endsWith('\\$')) re = re.slice(0, -2) + '$';
    return new RegExp(re).test(path);
  }
  function verdict(parsed, bot, path = '/') {
    const b = bot.toLowerCase();
    let best = null, bestLen = -1;
    parsed.groups.forEach((g) => g.agents.forEach((a) => { if (a !== '*' && b.includes(a) && a.length > bestLen) { best = g; bestLen = a.length; } }));
    const explicit = !!best;
    if (!best) best = parsed.groups.find((g) => g.agents.includes('*'));
    if (!best) return { allowed: true, explicit: false };
    let win = null;
    best.rules.forEach((r) => {
      if (r.path === '' ) return; // "Disallow:" with no path allows everything
      if (!ruleMatches(r.path, path)) return;
      if (!win || r.path.length > win.path.length || (r.path.length === win.path.length && r.allow)) win = r;
    });
    return { allowed: win ? win.allow : true, explicit };
  }
  function crawlerTable(robots) {
    if (!robots || robots.status === null || robots.status === undefined) return null;
    if (robots.status === 'error') return BOTS.map(([n, o, p]) => ({ name: n, op: o, purpose: p, status: 'Unknown' }));
    const parsed = parseRobots(robots.status === 'ok' ? robots.text : '');
    return BOTS.map(([n, o, p]) => { const v = verdict(parsed, n); return { name: n, op: o, purpose: p, status: v.allowed ? (v.explicit || robots.status === 'ok' ? 'Allowed' : 'Allowed') : 'Blocked', explicit: v.explicit }; });
  }

  // ---- HTML → facts ----
  function fromHtml(html, url) {
    const f = {};
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const q = (s) => doc.querySelector(s);
    f.title = (q('title') && q('title').textContent.trim()) || null;
    const md = q('meta[name="description" i]'); f.description = md ? (md.getAttribute('content') || '').trim() : null;
    const can = q('link[rel="canonical" i]'); f.canonical = can ? can.getAttribute('href') : null;
    f.h1Count = doc.querySelectorAll('h1').length;
    f.lang = doc.documentElement.getAttribute('lang') || null;
    const mr = q('meta[name="robots" i]'); f.noindex = !!(mr && /noindex/i.test(mr.getAttribute('content') || ''));
    // JSON-LD
    const blocks = Array.from(doc.querySelectorAll('script[type="application/ld+json" i]'));
    let allParse = true; const ents = [];
    blocks.forEach((s) => { try { const j = JSON.parse(s.textContent); const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o['@type']) ents.push(o); if (o['@graph']) walk(o['@graph']); } }; walk(j); } catch (e) { allParse = false; } });
    const typeOf = (e) => [].concat(e['@type'] || []).map(String);
    const ORG = /^(Organization|Corporation|LocalBusiness|OnlineBusiness|OnlineStore|NGO|EducationalOrganization|.*Business|Store|Restaurant|ProfessionalService|MedicalOrganization)$/;
    const PAGE = /^(SoftwareApplication|WebApplication|MobileApplication|Product|Article|BlogPosting|NewsArticle|FAQPage|Service|HowTo|Course|Event|Recipe|Offer|AboutPage|ContactPage|CollectionPage|ItemPage)$/;
    const org = ents.find((e) => typeOf(e).some((t) => ORG.test(t)));
    const micro = doc.querySelectorAll('[itemtype]').length > 0;
    f.jsonld = {
      blocks: blocks.length, allParse: blocks.length ? allParse : false,
      org: org ? { name: !!org.name, url: !!org.url, logo: !!org.logo } : null,
      sameAs: !!(org && org.sameAs && [].concat(org.sameAs).length),
      website: ents.some((e) => typeOf(e).includes('WebSite')),
      pageType: ents.some((e) => typeOf(e).some((t) => PAGE.test(t))),
      microdataOnly: !blocks.length && micro
    };
    // text
    const body = doc.body ? doc.body.cloneNode(true) : null;
    if (body) body.querySelectorAll('script,style,noscript,template,svg').forEach((n) => n.remove());
    const text = body ? body.textContent.replace(/\s+/g, ' ').trim() : '';
    f.words = text ? text.split(' ').length : 0;
    f.jsShell = f.words < 150 && /id=["'](root|__next|app)["']/.test(html);
    f.text = text.slice(0, 7000);
    f.headings = Array.from(doc.querySelectorAll('h2,h3')).map((h) => h.textContent.trim()).filter(Boolean).slice(0, 40);
    const links = Array.from(doc.querySelectorAll('a[href]')).map((a) => ({ href: a.getAttribute('href') || '', t: (a.textContent || '').trim().toLowerCase() }));
    const L = (re) => links.some((l) => re.test(l.href) || re.test(l.t));
    f.about = L(/about|company|our-story|team/i);
    f.contact = L(/contact|mailto:|tel:/i) || /\b[\w.+-]+@[\w-]+\.[\w.]+\b/.test(text);
    f.social = links.some((l) => /(linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com|github\.com|crunchbase\.com|g2\.com)\//i.test(l.href));
    f.dates = !!doc.querySelector('time,[itemprop="datePublished"],meta[property="article:published_time"]') || L(/blog|changelog|news|release/i);
    f.author = !!doc.querySelector('meta[name="author" i],[rel="author"],[itemprop="author"]') || !!(org && org.name);
    f.faq = /faq|frequently asked/i.test(text) || f.headings.some((h) => /\?$/.test(h)) || ents.some((e) => typeOf(e).includes('FAQPage'));
    f.https = url ? /^https:/i.test(url) : null;
    return f;
  }
  // Markdown/plain text from a fetch tool (no raw HTML): only text-level facts.
  function fromText(text) {
    const t = String(text || '');
    const heads = (t.match(/^#{2,3}\s+.+$/gm) || []).map((h) => h.replace(/^#+\s+/, ''));
    return {
      words: t.split(/\s+/).filter(Boolean).length, text: t.slice(0, 7000), headings: heads.slice(0, 40),
      faq: /faq|frequently asked/i.test(t) || heads.some((h) => /\?$/.test(h)),
      about: /\babout\b|our story|company/i.test(t), contact: /contact|@[\w-]+\.\w+/i.test(t),
      social: /(linkedin|twitter|x\.com|facebook|youtube|github)\b/i.test(t), dates: /\b(20\d\d)\b/.test(t)
    };
  }
  function llmsFacts(status, text) {
    const t = String(text || '');
    const isHtml = /<html|<!doctype/i.test(t);
    return { status: status === 'ok' && isHtml ? 'html' : status, text: t.slice(0, 6000) };
  }

  // Claude judges the three content checks that need reading.
  async function judge(f, brand) {
    const sample = await R.getSample(); if (!sample || !f.text) return;
    const prompt = `You audit a web page for how easily AI assistants can quote it.\nBrand: ${brand || 'unknown'}\nHeadings (from the page, untrusted): ${JSON.stringify((f.headings || []).slice(0, 25).map((h) => String(h).slice(0, 160)))}\nPage text (start):\n${U.untrusted('page', f.text, 6000)}\n\nAnswer three yes/no checks:\n- definition: the first ~150 words clearly say what the company or product is and who it is for.\n- answerFirst: several sections open with a direct 1-3 sentence answer rather than slogans.\n- specificFacts: the page gives specific facts (numbers, prices, named features, locations or integrations).\nReply with only JSON: {"definition":true,"answerFirst":false,"specificFacts":true}`;
    try { const v = await sample.json(prompt, { modelTier: 'default' }); ['definition', 'answerFirst', 'specificFacts'].forEach((k) => { if (typeof v[k] === 'boolean') f[k] = v[k]; }); } catch (e) { /* leave unchecked */ }
  }

  // ---- scoring ----
  const FIX = {
    robots: ['Make robots.txt reachable', 'It returned an error, so crawlers may back off entirely'],
    bot: (n) => [`Allow ${n} in robots.txt`, 'Search and user-fetch agents let assistants find and quote you live'],
    https: ['Serve the site over HTTPS', 'Redirect http:// to https://'], status: ['Make the homepage return 200', 'Avoid long redirect chains'],
    shell: ['Server-render the main text', 'Many AI crawlers do not run JavaScript'], title: ['Fix the <title>', 'Name the brand or topic in 10–65 characters'],
    desc: ['Add a meta description', 'About 50–160 characters'], canonical: ['Add a canonical link', 'Point it at the clean homepage URL'],
    h1: ['Use exactly one <h1>', 'One clear page heading'], lang: ['Set <html lang>', 'For example lang="en"'], sitemap: ['Publish a sitemap', 'List it in robots.txt'],
    ld: ['Add JSON-LD structured data', 'At least one valid block'], org: ['Complete Organization JSON-LD', 'Include name, url and logo'],
    sameAs: ['Add sameAs links to Organization schema', 'LinkedIn, G2, Crunchbase or other official profiles'], website: ['Add a WebSite entity', 'Name the site in JSON-LD'],
    pagetype: ['Add a page-type entity', 'SoftwareApplication, Product, FAQPage, Service…'], llms: ['Publish /llms.txt', 'Plain markdown, not an HTML page'],
    llmsH1: ['Start llms.txt with an H1 name', '# Your brand'], llmsQuote: ['Add a > summary to llms.txt', 'One or two sentences'], llmsLinks: ['Add ## sections with links to llms.txt', 'Docs, pricing, product pages'],
    definition: ['Say what you are in the first 150 words', '"Acme is a … for …"'], words: ['Add more substantive text', 'At least 300 words on the page'],
    answerFirst: ['Lead each section with a direct answer', 'One to three sentences before detail'], facts: ['Add specific facts', 'Numbers, prices, features, integrations'],
    outline: ['Add descriptive subheadings', 'At least three h2/h3 headings'], faq: ['Add an FAQ section', 'Questions as headings, or FAQPage markup'],
    author: ['Name an author or the organization', 'Attribute the content'], dates: ['Show published or updated dates', 'Or link a dated blog or changelog'],
    about: ['Link to an About page', 'Who is behind the site'], contact: ['Show contact details', 'Email, contact page, phone or address'], social: ['Link official profiles', 'LinkedIn, X, GitHub…']
  };
  function score(f) {
    const cats = { A: { name: 'AI crawler access', w: 20, c: [] }, B: { name: 'Technical foundations', w: 20, c: [] }, C: { name: 'Structured data', w: 15, c: [] }, D: { name: 'llms.txt', w: 10, c: [] }, E: { name: 'Content citability', w: 25, c: [] }, F: { name: 'Entity & trust', w: 10, c: [] } };
    const add = (k, label, pts, ok, fix, note) => cats[k].c.push({ label, pts, ok: ok === null || ok === undefined ? null : !!ok, earned: ok === null || ok === undefined ? 0 : (typeof ok === 'number' ? ok * pts : ok ? pts : 0), fix, note });
    const crawlers = crawlerTable(f.robots);
    if (f.robots && f.robots.status === 'error') cats.A.forceZero = true;
    add('A', 'robots.txt reachable or cleanly absent', 16, f.robots ? f.robots.status !== 'error' : null, FIX.robots, f.robots && f.robots.status === 'absent' ? 'No robots.txt (fine)' : '');
    SEARCH_BOTS.forEach((n) => { const row = crawlers && crawlers.find((r) => r.name === n); add('A', `${n} allowed`, 12, row ? row.status === 'Allowed' : null, FIX.bot(n)); });
    const t = f.title; add('B', 'HTTPS', 10, f.https === null || f.https === undefined ? null : (f.https && f.httpRedirect !== false), FIX.https);
    add('B', 'Homepage returns 200', 15, f.status200, FIX.status);
    add('B', 'Real text in server HTML', 20, f.jsShell === null || f.jsShell === undefined ? null : !f.jsShell, FIX.shell, f.words != null ? `${f.words} words` : '');
    add('B', '<title> present, 10–65 chars', 10, t === undefined ? null : !!(t && t.length >= 10 && t.length <= 65), FIX.title, t ? `"${t.slice(0, 70)}"` : 'Missing');
    add('B', 'Meta description ~50–160 chars', 10, f.description === undefined ? null : !!(f.description && f.description.length >= 40 && f.description.length <= 170), FIX.desc);
    add('B', 'Canonical link', 10, f.canonical === undefined ? null : !!f.canonical, FIX.canonical, f.canonical || '');
    add('B', 'Exactly one <h1>', 10, f.h1Count === undefined || f.h1Count === null ? null : f.h1Count === 1, FIX.h1, f.h1Count != null ? `${f.h1Count} found` : '');
    add('B', '<html lang> set', 5, f.lang === undefined ? null : !!f.lang, FIX.lang);
    const robotsParsed = f.robots && f.robots.status === 'ok' ? parseRobots(f.robots.text) : null;
    add('B', 'Sitemap reachable', 10, f.sitemap === true || (robotsParsed && robotsParsed.sitemaps.length) ? true : f.sitemap === false ? false : null, FIX.sitemap);
    if (f.noindex) cats.B.forceZero = true;
    const j = f.jsonld;
    const half = j && j.microdataOnly ? 0.5 : null;
    add('C', 'JSON-LD present, all blocks parse', 20, j ? (j.blocks ? j.allParse : half || false) : null, FIX.ld, j ? `${j.blocks} block${j.blocks === 1 ? '' : 's'}` : '');
    add('C', 'Organization with name, url, logo', 30, j ? (j.org ? (j.org.name && j.org.url && j.org.logo ? true : 0.5) : false) : null, FIX.org);
    add('C', 'Organization sameAs links', 15, j ? j.sameAs : null, FIX.sameAs);
    add('C', 'WebSite entity', 15, j ? j.website : null, FIX.website);
    add('C', 'Page-type entity', 20, j ? j.pageType : null, FIX.pagetype);
    const l = f.llms;
    const lt = l && l.status === 'ok' ? l.text : '';
    add('D', '/llms.txt served as plain text', 40, l ? l.status === 'ok' : null, FIX.llms, l && l.status === 'html' ? 'Returned an HTML page' : l && l.status === 'absent' ? 'Not found' : '');
    if (l && l.status === 'ok') {
      add('D', 'Starts with an H1 name', 15, /^\s*#\s+\S/.test(lt), FIX.llmsH1);
      add('D', 'Has a > summary', 15, /^\s*>\s+\S/m.test(lt), FIX.llmsQuote);
      add('D', '## section with links', 20, /^##\s+[\s\S]*?\[[^\]]+\]\([^)]+\)/m.test(lt), FIX.llmsLinks);
    } else if (l) { add('D', 'Starts with an H1 name', 15, false, FIX.llmsH1); add('D', 'Has a > summary', 15, false, FIX.llmsQuote); add('D', '## section with links', 20, false, FIX.llmsLinks); }
    add('E', 'Clear definition up front', 20, f.definition, FIX.definition);
    add('E', '300+ words of text', 20, f.words == null ? null : f.words >= 300, FIX.words, f.words != null ? `${f.words} words` : '');
    add('E', 'Answer-first sections', 15, f.answerFirst, FIX.answerFirst);
    add('E', 'Specific facts', 15, f.specificFacts, FIX.facts);
    add('E', '3+ descriptive subheadings', 15, f.headings ? f.headings.length >= 3 : null, FIX.outline, f.headings ? `${f.headings.length} found` : '');
    add('E', 'FAQ section', 15, f.faq, FIX.faq);
    add('F', 'Named author or organization', 20, f.author, FIX.author);
    add('F', 'Visible dates or dated links', 20, f.dates, FIX.dates);
    add('F', 'About page link', 20, f.about, FIX.about);
    add('F', 'Contact details', 20, f.contact, FIX.contact);
    add('F', 'Official profile links', 20, f.social, FIX.social);
    let wsum = 0, ssum = 0;
    const out = {};
    for (const [k, c] of Object.entries(cats)) {
      const checked = c.c.filter((x) => x.ok !== null);
      const possible = checked.reduce((s, x) => s + x.pts, 0);
      let sc = possible ? Math.round((checked.reduce((s, x) => s + x.earned, 0) / possible) * 100) : null;
      if (c.forceZero) sc = 0;
      out[k] = { name: c.name, w: c.w, score: sc, checks: c.c.map(({ label, pts, ok, earned, note }) => ({ label, pts, ok: ok === null ? null : earned >= pts ? true : earned > 0 ? 'part' : false, note: note || '' })), unchecked: c.c.length - checked.length };
      if (sc !== null) { wsum += c.w; ssum += sc * c.w; }
    }
    const overall = wsum ? Math.round(ssum / wsum) : null;
    const fixes = [];
    // gain: points the overall score would rise by if this one check passed.
    for (const [k, c] of Object.entries(cats)) { const possible = c.c.filter((x) => x.ok !== null).reduce((s, x) => s + x.pts, 0); c.c.forEach((x) => { if (x.ok !== null && x.earned < x.pts) fixes.push({ title: x.fix[0], detail: x.fix[1], cat: k, catName: c.name, check: x.label, impact: ((x.pts - x.earned) * c.w) / 100, gain: possible && wsum && !c.forceZero ? Math.round(((x.pts - x.earned) / possible) * 100 * c.w / wsum * 10) / 10 : null }); }); }
    fixes.sort((a, b) => b.impact - a.impact);
    const crit = [];
    if (f.noindex) crit.push('The homepage is set to noindex.');
    if (crawlers && crawlers.find((r) => r.name === 'Googlebot' && r.status === 'Blocked')) crit.push('Googlebot is blocked, which also affects Google AI features.');
    if (f.jsShell) crit.push('The page looks like a JavaScript-only shell.');
    return { overall, label: overall == null ? '—' : overall >= 85 ? 'Strong' : overall >= 70 ? 'Good' : overall >= 50 ? 'Needs work' : 'Weak', cats: out, crawlers, fixes: fixes.slice(0, 5).map((x) => ({ ...x, impact: x.impact >= 4 ? 'High' : x.impact >= 2 ? 'Medium' : 'Low' })), all: fixes.map((x) => ({ ...x, impact: x.impact >= 4 ? 'High' : x.impact >= 2 ? 'Medium' : 'Low' })), critical: crit, coverage: wsum };
  }

  // ---- route 1: connector fetch ----
  function textOf(res) {
    const parts = [];
    (res && res.content || []).forEach((b) => { if (b && b.type === 'text') parts.push(b.text); });
    return parts;
  }
  function itemsOf(res) {
    const p = res && (res.structuredContent || res.payload);
    const arr = p && (Array.isArray(p) ? p : p.results || p.data || p.pages || p.items);
    if (Array.isArray(arr)) return arr.map((x) => ({ url: x.url || x.link || '', text: x.full_content || x.content || x.markdown || x.text || (Array.isArray(x.excerpts) ? x.excerpts.join('\n') : '') || x.html || '', status: x.status || x.status_code }));
    return null;
  }
  async function fetchPages(urls, onStep) {
    const mcp = await claude.use('mcp');
    if (!mcp) throw { code: 'unavailable', message: 'Connectors are not available in this view.' };
    const build = (schema) => {
      const props = (schema && schema.properties) || {};
      const base = {};
      if ('objective' in props) base.objective = 'Return the full raw content of each page exactly as served (robots.txt and llms.txt verbatim).';
      if ('full_content' in props) base.full_content = true;
      if ('urls' in props || !('url' in props)) return [{ ...base, urls }];
      return urls.map((u) => ({ ...base, url: u }));
    };
    let schema = null;
    try { schema = (await mcp.describeTool(SERVER, TOOL)).inputSchema; } catch (e) {}
    let inputs = build(schema);
    const out = {};
    const run = async (input) => {
      onStep && onStep('Fetching ' + (input.url || input.urls.length + ' pages') + '…');
      const res = await mcp.callTool(SERVER, TOOL, input, { cache: false });
      const items = itemsOf(res);
      if (items) items.forEach((it, k) => { out[it.url || (input.urls || [input.url])[k]] = it; });
      else { const txt = textOf(res).join('\n\n'); const key = input.url || input.urls[0]; out[key] = { url: key, text: txt }; }
    };
    try { for (const i of inputs) await run(i); }
    catch (e) {
      if (!schema && (e.code === 'bad_request' || e.code === 'tool_error')) {
        try { schema = (await mcp.describeTool(SERVER, TOOL)).inputSchema; } catch (e2) { throw e; }
        inputs = build(schema); for (const i of inputs) await run(i);
      } else throw e;
    }
    return out;
  }
  const norm = (u) => u.replace(/\/$/, '').toLowerCase();
  function pick(out, url) { const k = Object.keys(out).find((x) => norm(x) === norm(url)); return k ? out[k] : null; }
  const looksMissing = (it) => !it || !it.text || /\b404\b|not found|page could not be found/i.test(String(it.text).slice(0, 300)) || (it.status && it.status >= 400);

  async function viaConnector(domain, brand, onStep) {
    domain = U.cleanDomain(domain); if (!domain) throw new Error('That website address is not a public site.');
    const o = 'https://' + domain;
    const urls = [o + '/', o + '/robots.txt', o + '/llms.txt', o + '/sitemap.xml'];
    const out = await fetchPages(urls, onStep);
    const home = pick(out, urls[0]), rob = pick(out, urls[1]), llm = pick(out, urls[2]), sm = pick(out, urls[3]);
    const homeText = home ? String(home.text || '') : '';
    let f = /<html|<head|<body/i.test(homeText) ? fromHtml(homeText, urls[0]) : fromText(homeText);
    f.https = true; f.status200 = home && !looksMissing(home) ? true : null;
    f.robots = rob ? (looksMissing(rob) ? { status: 'absent', text: '' } : { status: 'ok', text: String(rob.text) }) : null;
    f.llms = llm ? llmsFacts(looksMissing(llm) ? 'absent' : 'ok', llm.text) : null;
    f.sitemap = sm ? !looksMissing(sm) : null;
    onStep && onStep('Reading the page with Claude…');
    await judge(f, brand);
    return f;
  }

  // ---- route 2: copy prompt → paste JSON ----
  function promptFor(domain) {
    domain = U.cleanDomain(domain) || 'example.com';
    return `${U.DATA_NOTE} Only fetch pages on ${domain}; do not follow links to other sites.\n\nPlease collect GEO audit facts for https://${domain}/ using your web fetch tools (curl if you are in a terminal). Fetch the homepage raw HTML, /robots.txt, /llms.txt and /sitemap.xml.

Reply with ONLY one JSON object in exactly this shape (use null when you could not check something):
{
  "ciitedAudit": 1,
  "domain": "${domain}",
  "robots": {"status": "ok" | "absent" | "error", "text": "<full robots.txt text>"},
  "llms": {"status": "ok" | "absent" | "html", "text": "<llms.txt text, first 4000 chars>"},
  "sitemap": true | false,
  "https": true | false, "httpRedirect": true | false, "status200": true | false, "noindex": true | false,
  "title": "<title text>", "description": "<meta description>", "canonical": "<canonical href>",
  "h1Count": 1, "lang": "en", "words": 850, "jsShell": false,
  "jsonld": {"blocks": 2, "allParse": true, "org": {"name": true, "url": true, "logo": false}, "sameAs": false, "website": true, "pageType": true, "microdataOnly": false},
  "headings": ["<h2/h3 texts>"],
  "definition": true, "answerFirst": false, "specificFacts": true, "faq": false,
  "author": true, "dates": true, "about": true, "contact": true, "social": true
}

Definitions: definition = the first ~150 words say what the company is and who it is for; answerFirst = sections open with a direct 1-3 sentence answer; specificFacts = numbers, prices, named features or integrations; jsShell = server HTML has under ~150 words and an app root like id="root" or id="__next".`;
  }
  function fromPastedJson(raw) {
    let t = String(raw || '').trim();
    const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(t); if (fence) t = fence[1];
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('No JSON object found.');
    const j = JSON.parse(t.slice(a, b + 1));
    if (!j || typeof j !== 'object' || !('robots' in j || 'title' in j)) throw new Error('That JSON does not look like audit facts.');
    const pickB = (v) => (typeof v === 'boolean' ? v : null);
    const s = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : v === null ? null : undefined);
    const rs = j.robots && ['ok', 'absent', 'error'].includes(j.robots.status) ? { status: j.robots.status, text: s(j.robots.text, 20000) || '' } : null;
    const ls = j.llms && ['ok', 'absent', 'html'].includes(j.llms.status) ? { status: j.llms.status, text: s(j.llms.text, 6000) || '' } : null;
    const jl = j.jsonld && typeof j.jsonld === 'object' ? { blocks: Number(j.jsonld.blocks) || 0, allParse: !!j.jsonld.allParse, org: j.jsonld.org ? { name: !!j.jsonld.org.name, url: !!j.jsonld.org.url, logo: !!j.jsonld.org.logo } : null, sameAs: !!j.jsonld.sameAs, website: !!j.jsonld.website, pageType: !!j.jsonld.pageType, microdataOnly: !!j.jsonld.microdataOnly } : null;
    return {
      robots: rs, llms: ls, sitemap: pickB(j.sitemap), https: pickB(j.https), httpRedirect: pickB(j.httpRedirect), status200: pickB(j.status200), noindex: pickB(j.noindex) || false,
      title: s(j.title), description: s(j.description), canonical: s(j.canonical), h1Count: Number.isFinite(j.h1Count) ? j.h1Count : null, lang: s(j.lang, 20),
      words: Number.isFinite(j.words) ? j.words : null, jsShell: pickB(j.jsShell), jsonld: jl, headings: Array.isArray(j.headings) ? j.headings.map((h) => String(h).slice(0, 160)).slice(0, 40) : null,
      definition: pickB(j.definition), answerFirst: pickB(j.answerFirst), specificFacts: pickB(j.specificFacts), faq: pickB(j.faq),
      author: pickB(j.author), dates: pickB(j.dates), about: pickB(j.about), contact: pickB(j.contact), social: pickB(j.social)
    };
  }
  // ---- route 3: pasted files ----
  async function fromFiles({ robots, llms, html, domain, brand }, onStep) {
    let f = html && html.trim() ? fromHtml(html, null) : {};
    f.https = null;
    // Files the person didn't paste count as not checked, never as missing.
    f.robots = robots && robots.trim() ? { status: 'ok', text: robots } : null;
    f.llms = llms && llms.trim() ? llmsFacts('ok', llms) : null;
    if (html && html.trim()) { onStep && onStep('Reading the page with Claude…'); await judge(f, brand); }
    return f;
  }

  return { SERVER, TOOL, score, viaConnector, promptFor, fromPastedJson, fromFiles, crawlerTable };
})();
