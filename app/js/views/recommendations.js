// Viz · Recommendations and audit comparison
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
  const detail = (...a) => VX.detail(...a);
  const audit = (...a) => VX.audit(...a);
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

  Object.assign(VX, { HOW, keyOf, compareAudits, auditResult, buildRecs, recCounts, recsView });
}
