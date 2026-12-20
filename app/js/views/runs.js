// Viz · Runs: start, progress, resume, history
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const ws = (...a) => VX.ws(...a);
  const card = (...a) => VX.card(...a);
  const help = (...a) => VX.help(...a);
  const ro = (...a) => VX.ro(...a);
  const roNote = (...a) => VX.roNote(...a);
  const badgeRun = (...a) => VX.badgeRun(...a);
  const sources = (...a) => VX.sources(...a);
  const alertsCard = (...a) => VX.alertsCard(...a);
  const scheduleCard = (...a) => VX.scheduleCard(...a);
  // ---------- Runs ----------
  function runsView() {
    const W = ws(); const d = ui.draft.run;
    const tracked = S.st.prompts.filter((p) => p.tracking !== false);
    const limit = Math.min(W.promptLimit || 10, tracked.length);
    if (d.count == null || d.count > limit) d.count = limit;
    if (!d.models) d.models = (W.models || S.MODELS.map((m) => m.id)).slice();
    if (d.web == null) d.web = W.webSearch !== false;
    const answers = d.count * d.models.length;
    // Two answers are asked at a time. Use measured speed from earlier runs where there is some.
    const measured = d.models.map((m) => R.secsPerAnswer(S.st.runs, m, d.web));
    const secs = d.models.reduce((t, m, i) => t + d.count * (measured[i] != null ? measured[i] : (d.web ? 28 : 14)), 0) / 2;
    const fromRuns = measured.some((x) => x != null);
    const sentEst = Math.round(answers * 0.85);
    const live = S.st.runs.find((r) => S.isLive(r));
    const searchOk = R.canSearch();
    const form = `<section class="card colh"><div class="card-h"><div><h2 class="card-t">New run</h2><p class="card-d">Each prompt is asked to each model, then a quick second call rates sentiment</p></div></div><div class="card-b stackv">
      <div class="field"><div style="display:flex;justify-content:space-between"><label for="pcount" class="lbl">Prompts</label><span class="num small">${d.count} of ${tracked.length}</span></div><input id="pcount" type="range" min="1" max="${Math.max(1, limit)}" value="${d.count}" data-draft="run.count" ${limit ? '' : 'disabled'}><p class="small muted">Runs the first ${d.count} tracked prompts. Limit ${W.promptLimit || 10} per run.</p></div>
      <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:8px"><legend class="lbl" style="margin-bottom:8px;padding:0">Claude models</legend>${S.MODELS.map((m) => `<label class="check"><input type="checkbox" data-draft="run.models" value="${m.id}" ${d.models.includes(m.id) ? 'checked' : ''}><span style="flex:1;font-weight:500">${m.label}</span><span class="small muted">${m.note}</span></label>`).join('')}</fieldset>
      <label class="check" style="background:var(--wash);border-color:transparent"><span style="flex:1"><span style="display:block;font-weight:500">Web search</span><span class="small muted">${searchOk || !R.sample() ? 'Gives real sources for Citations; slower' : 'Not available in this view, answers come from memory'}</span></span><span class="switch"><input type="checkbox" role="switch" data-draft="run.web" ${d.web ? 'checked' : ''} aria-label="Web search"><span></span></span></label>
      <div style="border-top:1px solid var(--line2);padding-top:14px;display:flex;flex-direction:column;gap:4px;font-size:13px"><div style="display:flex;justify-content:space-between"><span class="muted">Answers</span><b class="num" style="font-weight:500">${answers}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">Web search</span><b style="font-weight:500">${d.web && (searchOk || !R.sample()) ? 'on for all ' + answers : 'off'}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">Sentiment calls (Haiku, small)</span><b class="num" style="font-weight:500">about ${sentEst}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">Estimated time</span><b style="font-weight:500">about ${Math.max(1, Math.round(secs / 60))} min${fromRuns ? ' (from past runs)' : ''}</b></div></div>
      <button class="btn btn-p" data-act="startRun" ${live || !answers || ro() ? 'disabled' : ''}>${icon('play')}Start run</button>
      <p class="small muted" style="margin-top:-8px">Uses the Claude usage of whoever starts the run. To measure it, check your usage in Claude's settings before and after. Keep this tab open until it finishes. One run at a time per workspace.</p></div></section>`;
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
      ${usageBlock(r)}
      ${r.error ? `<div class="notice bad">${esc(r.error)}</div>` : ''}
      ${feed ? `<div><p class="eyebrow">${s === 'running' ? 'Just finished' : 'Latest answers'}</p><div class="list">${feed}</div></div>` : ''}</div></section>`;
  }
  // Calls and time a run used. Runs from before this was recorded have no usage.
  function usageBlock(r) {
    const u = r.usage; if (!u || !u.answer) return '';
    const per = Object.entries(u.byModel || {}).map(([m, b]) => `<span><b style="font-weight:500">${esc(S.modelLabel(m))}:</b> ${b.n} answer${b.n === 1 ? '' : 's'}, ${Math.round(b.ms / b.n / 1000)}s each, ${(b.chars / b.n / 1000).toFixed(1)}k characters</span>`).join('');
    const wall = u.activeMs || (r.finishedAt ? r.finishedAt - r.startedAt : 0);
    return `<div class="usage"><p class="eyebrow">What this run asked of Claude</p><div class="usage-g"><div><b class="num">${u.answer}</b><span>answer calls</span></div><div><b class="num">${u.search}</b><span>with web search</span></div><div><b class="num">${u.sentiment}</b><span>sentiment calls</span></div><div><b class="num">${wall ? dur(wall) : '—'}</b><span>active time</span></div></div><div class="usage-m small muted">${per}</div><p class="small muted">Calls and time only. Claude doesn't tell apps how much of your plan a call used.</p></div>`;
  }
  const sizeOf = (r) => `${(r.promptIds || []).length} × ${(r.models || []).length}${r.webSearch ? ' · web' : ' · no web'}`;
  function history() {
    const runs = S.st.runs.slice(0, 20); S.names(runs.map((r) => r.startedBy));
    const me = S.brandsOf(ws())[0];
    return card('Run history', '', runs.length ? `<div class="tw"><table class="tbl stack"><thead><tr><th>Run</th><th>Started by</th><th>Size</th><th>Status</th><th class="r">Your SoV</th><th class="r">Duration</th></tr></thead><tbody>${runs.map((r) => { const s = S.statusOf(r); const sov = ['completed', 'partial', 'interrupted'].includes(s) ? S.brandRow(S.agg(r), me.name).sov : null; return `<tr><td class="lead"><b style="font-weight:500">#${r.number || '—'}</b> <span class="small muted">${esc(fmtDate(r.startedAt, true))}</span></td><td data-l="Started by">${r.source === 'scheduled' ? 'Schedule' : esc(S.nameOf(r.startedBy))}</td><td data-l="Size" class="num">${sizeOf(r)}${r.usage && r.usage.answer ? `<span class="small muted" style="display:block">${r.usage.answer + r.usage.sentiment} calls</span>` : ''}</td><td data-l="Status"><span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="badge ${badgeRun(s)}">${s}</span>${resumable(r) ? `<button class="btn btn-o btn-sm" data-act="resumeRun" data-v="${esc(r.id)}" aria-label="Resume run ${r.number}">Resume</button>` : ''}</span></td><td class="r num" data-l="Your SoV" style="font-weight:500">${pct(sov)}</td><td class="r num muted" data-l="Duration">${r.finishedAt ? dur(r.finishedAt - r.startedAt) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">No runs yet.</div>', '', '', 'col2');
  }

  Object.assign(VX, { runsView, resumable, runCard, history, usageBlock });
}
