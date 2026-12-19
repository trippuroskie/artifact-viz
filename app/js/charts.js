// Hand-drawn SVG charts that size to their container and show a tooltip on hover or tap.
window.C = (() => {
  const observers = new WeakMap();
  // series: [{name, color, values:[number|null], bold}], labels: [string]
  function steps(el, { series, labels, max, suffix = '%', step = true }) {
    const draw = () => {
      const W = Math.max(280, el.clientWidth), H = W < 520 ? 220 : 300;
      const L = 40, Rm = 12, T = 12, B = 28, pw = W - L - Rm, ph = H - T - B;
      const all = series.flatMap((s) => s.values).filter((v) => v != null);
      const top = max || Math.max(10, Math.ceil((Math.max(0, ...all) + 5) / 10) * 10);
      const n = labels.length;
      const x = (i) => L + (n <= 1 ? pw / 2 : (i * pw) / (n - 1));
      const y = (v) => T + ph - (v / top) * ph;
      let g = '';
      for (let k = 0; k <= 4; k++) { const v = (top / 4) * k; g += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="3 3"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}${suffix}</text>`; }
      // Keep x labels apart: pick from the left, always keep the last, drop any that would touch.
      const lw = Math.max(...labels.map((l) => String(l).length), 1) * 6.4 + 14;
      let lastX = -1e9;
      labels.forEach((l, i) => { const xi = x(i); const last = i === n - 1; if (!last && (xi - lastX < lw || x(n - 1) - xi < lw)) return; if (last && n > 1 && xi - lastX < lw && lastX > -1e9 && i !== 0) return; lastX = xi; g += `<text x="${xi}" y="${H - 8}" text-anchor="${n === 1 ? 'middle' : i === 0 ? 'start' : last ? 'end' : 'middle'}">${U.esc(l)}</text>`; });
      const ordered = [...series].sort((a, b) => (a.bold ? 1 : 0) - (b.bold ? 1 : 0));
      ordered.forEach((s) => {
        let d = '', started = false, first = null, last = null;
        s.values.forEach((v, i) => {
          if (v == null) return;
          if (!started) { d += `M${x(i)} ${y(v)}`; started = true; first = i; }
          else d += step ? ` H${x(i)} V${y(v)}` : ` L${x(i)} ${y(v)}`;
          last = i;
        });
        if (!started) return;
        if (s.bold && first !== last) g += `<path d="${d} V${y(0)} H${x(first)} Z" fill="${s.color}" fill-opacity=".10"/>`;
        g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.bold ? 3 : 2}"/>`;
        s.values.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="${s.bold ? 3.5 : 3}" fill="${s.color}" stroke="var(--card)" stroke-width="1.5"/>`; });
      });
      g += `<line class="cursor" x1="0" x2="0" y1="${T}" y2="${T + ph}" stroke="var(--hair)" visibility="hidden"/><rect class="hit" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent"/>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${U.esc(series.map((s) => s.name + ' ' + (s.values.filter((v) => v != null).slice(-1)[0] ?? 0).toFixed(1) + suffix).join(', '))}">${g}</svg><div class="tip" hidden></div>`;
      const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cur = el.querySelector('.cursor');
      const show = (ev) => {
        const r = svg.getBoundingClientRect(); const px = ((ev.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(n - 1, Math.round(n <= 1 ? 0 : ((px - L) / pw) * (n - 1))));
        cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible');
        const rows = series.map((s) => ({ s, v: s.values[i] })).filter((o) => o.v != null).sort((a, b) => b.v - a.v);
        tip.innerHTML = `<b>${U.esc(labels[i])}</b>` + rows.map((o) => `<div><span style="display:inline-flex;align-items:center;gap:6px"><span class="dot r" style="background:${o.s.color}"></span>${U.esc(o.s.name)}</span><span class="num" style="font-weight:600">${o.v.toFixed(1)}${suffix}</span></div>`).join('');
        tip.hidden = false;
        const left = (x(i) / W) * r.width; const tw = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(r.width - tw, left + 12 > r.width - tw ? left - tw - 12 : left + 12)) + 'px';
        tip.style.top = '8px';
      };
      const hide = () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); };
      const hit = el.querySelector('.hit');
      hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hide);
    };
    draw();
    if (observers.has(el)) observers.get(el).disconnect();
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 4) { w = el.clientWidth; draw(); } });
    ro.observe(el); observers.set(el, ro);
  }
  function donut(items, total, label) {
    const cx = 110, cy = 110, R = 92, r = 62; let a = -Math.PI / 2; let out = '';
    const sum = items.reduce((s, i) => s + i.v, 0) || 1;
    if (items.length === 1) out = `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${items[0].color}" stroke-width="${R - r}"/>`;
    else items.forEach((it) => {
      const gap = 0.012; const b = a + (2 * Math.PI * it.v) / sum - gap; const la = b - a > Math.PI ? 1 : 0;
      const p = (ang, rad) => [(cx + rad * Math.cos(ang)).toFixed(2), (cy + rad * Math.sin(ang)).toFixed(2)];
      const [x1, y1] = p(a, R), [x2, y2] = p(b, R), [x3, y3] = p(b, r), [x4, y4] = p(a, r);
      if (b > a) out += `<path d="M${x1} ${y1} A${R} ${R} 0 ${la} 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 ${la} 0 ${x4} ${y4} Z" fill="${it.color}"><title>${U.esc(it.name)}: ${it.v}</title></path>`;
      a = b + gap;
    });
    return `<div class="donut"><svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="${U.esc(label)}">${out || `<circle cx="110" cy="110" r="77" fill="none" stroke="var(--line2)" stroke-width="30"/>`}</svg><div class="mid"><b class="num">${U.esc(total)}</b><span class="small muted">${U.esc(label)}</span></div></div>`;
  }
  return { steps, donut };
})();
