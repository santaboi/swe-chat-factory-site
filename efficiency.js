'use strict';
/* Paper figure "Turn and token efficiency under simulated-user evaluation".
   [model, avg turns, avg coding-agent tokens (K), mean satisfaction gain per turn x100, simulators, tasks] */
(function () {
  const DATA = [["Claude Fable 5",6.9,256,23.2,5,3],["Claude Fable 5.1",6.6,245,22.0,5,3],["Claude Opus 5",5.9,415,29.0,5,3],["Claude Sonnet 5",10.1,511,16.9,5,3],["DeepSeek V4 Flash",13.2,698,7.7,2,3],["DeepSeek V4 Pro",17.2,896,10.8,2,3],["DeepSeek V4.1 Flash",9.5,979,25.0,5,3],["Kimi K3",10.5,264,17.0,5,3],["MiniMax M3",9.2,604,19.1,5,3],["Qwen 3.8 Max",9.2,616,25.9,5,3],["Gemini 3.1 Pro",13.5,337,12.8,5,3],["Gemini 3.7 Flash",10.6,939,16.9,5,3],["Gemini 3.8 Flash",10.5,952,20.7,5,3],["Qwen 3.8 27B",17.2,905,14.9,4,3],["GPT-5.6 Luna",12.5,224,20.7,5,3],["GPT-5.6 Sol",8.5,341,19.4,5,3],["GPT-5.6 Terra",11.6,355,12.1,5,3]];
  const AXES = { turns: { i: 1, label: 'Average turns', unit: 'turns', min: 5, max: 19, step: 2 },
                 tokens: { i: 2, label: 'Coding-agent tokens per run (thousands)', unit: 'K tokens', min: 0, max: 1100, step: 200 } };
  const NS = 'http://www.w3.org/2000/svg', box = document.getElementById('effplot'), tip = document.getElementById('efftip');
  let axis = 'turns';
  const node = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  /* models no other model beats on both axes */
  const frontier = x => DATA.filter(a => !DATA.some(b => b !== a && b[x] <= a[x] && b[3] >= a[3])).sort((a, b) => a[x] - b[x]);

  function draw() {
    const A = AXES[axis], W = box.clientWidth, narrow = W < 620, H = narrow ? 380 : 480;
    const L = 40, R = 14, T = 12, B = 42, S = narrow ? 16 : 20;
    const sx = v => L + (v - A.min) / (A.max - A.min) * (W - L - R), sy = v => H - B - (v - 5) / 27 * (H - T - B);
    const svg = node('svg', { width: W, height: H, role: 'img', 'aria-label': `Satisfaction gain per turn against ${A.label.toLowerCase()}, one point per coding-agent model` });
    for (let v = 5; v <= 30; v += 5) svg.append(node('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), class: 'grid' }), node('text', { x: L - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'tick' }, v));
    for (let v = A.min; v <= A.max; v += A.step) svg.append(node('text', { x: sx(v), y: H - B + 18, 'text-anchor': 'middle', class: 'tick' }, v));
    svg.append(node('text', { x: L + (W - L - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis' }, A.label + ' \u2192'));
    const front = frontier(A.i);
    svg.append(node('polyline', { points: front.map(d => `${sx(d[A.i])},${sy(d[3])}`).join(' '), class: 'front' }));

    /* push near-coincident icons apart; a leader line keeps the true position */
    const pts = DATA.map(d => ({ d, x0: sx(d[A.i]), y0: sy(d[3]), x: sx(d[A.i]), y: sy(d[3]) }));
    for (let n = 0; n < 80; n++) pts.forEach((a, i) => pts.slice(i + 1).forEach(b => {
      const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy);
      if (gap >= S + 3) return;
      const ux = gap ? dx / gap : 1, uy = gap ? dy / gap : 0, push = (S + 3 - gap) / 2;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    }));
    const taken = pts.map(p => [p.x - S / 2, p.y - S / 2, p.x + S / 2, p.y + S / 2]);
    pts.forEach(p => {
      const g = node('g', { class: p.d[4] < 4 ? 'pt few' : 'pt', tabindex: 0 }), name = p.d[0];
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 3) g.append(node('line', { x1: p.x0, y1: p.y0, x2: p.x, y2: p.y, class: 'lead' }), node('circle', { cx: p.x0, cy: p.y0, r: 2, class: 'dot' }));
      const icon = modelIcon(name);
      const ink = icon.classList.contains('ink'), side = ink ? S - 2 : S;
      g.append(node('circle', { cx: p.x, cy: p.y, r: S / 2 + 3, class: ink ? 'halo ink' : 'halo' }),
        node('image', { href: icon.getAttribute('src'), x: p.x - side / 2, y: p.y - side / 2, width: side, height: side, class: icon.className }));
      const show = () => {
        tip.replaceChildren(modelName(name), ...[`${p.d[3]} satisfaction gain per turn`, `${p.d[1]} turns on average`, `${p.d[2]}K coding-agent tokens per run`, `${p.d[4]} simulator models, ${p.d[5]} tasks`].map(t => { const e = document.createElement('div'); e.textContent = t; return e; }));
        tip.hidden = false;
        tip.style.left = Math.max(0, Math.min(p.x + 14, W - tip.offsetWidth)) + 'px';
        tip.style.top = (p.y + tip.offsetHeight + 16 > H ? p.y - tip.offsetHeight - 14 : p.y + 14) + 'px';
      };
      const hide = () => { tip.hidden = true; };
      g.onmouseenter = g.onfocus = g.onclick = show;
      g.onmouseleave = g.onblur = hide;
      svg.append(g);
    });
    /* label what fits: frontier models first; on phones only the frontier */
    const order = [...pts].sort((a, b) => front.includes(b.d) - front.includes(a.d));
    order.forEach(p => {
      if (narrow && !front.includes(p.d)) return;
      const w = p.d[0].length * (narrow ? 5.8 : 6.4), h = 13;
      const spot = [[S / 2 + 4, 4, 'start'], [-S / 2 - 4, 4, 'end'], [0, -S / 2 - 5, 'middle'], [0, S / 2 + 13, 'middle']].map(([dx, dy, anchor]) => {
        const x = p.x + dx, left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
        return { x, y: p.y + dy, anchor, r: [left, p.y + dy - 10, left + w, p.y + dy - 10 + h] };
      }).find(c => c.r[0] >= L && c.r[2] <= W && c.r[1] >= 0 && !taken.some(t => c.r[0] < t[2] && t[0] < c.r[2] && c.r[1] < t[3] && t[1] < c.r[3]));
      if (!spot) return;
      taken.push(spot.r);
      svg.append(node('text', { x: spot.x, y: spot.y, 'text-anchor': spot.anchor, class: front.includes(p.d) ? 'name on' : 'name' }, p.d[0]));
    });
    document.getElementById('efffront').hidden = front.length < 2;
    tip.hidden = true;
    box.replaceChildren(svg);
  }

  document.querySelectorAll('#effaxis button').forEach(b => {
    b.onclick = () => {
      axis = b.dataset.k;
      document.querySelectorAll('#effaxis button').forEach(o => o.setAttribute('aria-pressed', o === b));
      draw();
    };
  });
  const body = document.querySelector('#efftable tbody');
  [...DATA].sort((a, b) => b[3] - a[3]).forEach(d => {
    const tr = body.insertRow();
    tr.insertCell().append(modelName(d[0]));
    [d[3], d[1], d[2] + 'K'].forEach(v => { tr.insertCell().textContent = v; });
  });
  let width = 0;
  new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; draw(); } }).observe(box);
})();
