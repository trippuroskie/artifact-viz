// Viz · Onboarding: URL → Claude researches → review and approve
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const card = (...a) => VX.card(...a);
  const help = (...a) => VX.help(...a);
  const ro = (...a) => VX.ro(...a);
  const roNote = (...a) => VX.roNote(...a);
  const sources = (...a) => VX.sources(...a);
  const competitors = (...a) => VX.competitors(...a);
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

  Object.assign(VX, { onboarding });
}
