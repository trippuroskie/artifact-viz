// Viz · Schedules (Claude Code scheduled tasks)
{
  const { esc, icon, pct, fix, delta, fmtDate, ago, dur } = U;
  const VX = (window.VX = window.VX || {});
  const { ui } = VX;
  const card = (...a) => VX.card(...a);
  const help = (...a) => VX.help(...a);
  const ro = (...a) => VX.ro(...a);
  const audit = (...a) => VX.audit(...a);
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

  Object.assign(VX, { DOW, scheduleCard, cadenceText });
}
