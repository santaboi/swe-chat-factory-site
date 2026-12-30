'use strict';
// Mouse positions are in screen pixels; CSS positions are scaled by the wide-screen zoom.
function pageZoom() { return parseFloat(getComputedStyle(document.documentElement).zoom) || 1; }
const $ = s => document.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const LABEL = { mid_swe_pragmatic: 'Pragmatic mid-level SWE', newbie_cs_student: 'CS student (newbie)', intern_first_internship: 'First-time intern',
  hands_on_dev: 'Hands-on developer', hobbyist_weekend: 'Weekend hobbyist', scope_creeper_pm: 'Scope-creeping PM', senior_swe_opinionated: 'Opinionated senior SWE',
  reliability_minded: 'Reliability-minded', devops_ci: 'DevOps and CI' };
const nice = s => LABEL[s] || (s || '').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
const SCAFFOLD = { cca: 'CCA', pi: 'Pi', dsh: 'DSH', opencode: 'OpenCode' };
const END = { satisfied: 'user satisfied', max_turns: 'hit the turn limit' };

/* ---------- which runs belong to which comparison ---------- */
const VIEWS = [
  { key: 'persona', label: 'Personas', tag: 'persona', name: r => nice(r.persona),
    text: 'The same goal, given to the same coding agent, by different simulated developers. Watch how each one asks, how much they check, and when they stop.',
    fixed: ['Coding agent', 'Agent model', 'Simulator model'] },
  { key: 'model', label: 'Coding-agent models', tag: 'model', name: r => r.model,
    text: 'The same simulated developer (reliability minded) with different coding-agent models. Watch what each agent delivers and how the user reacts.',
    fixed: ['Persona', 'Coding agent', 'Simulator model'] },
  { key: 'sim', label: 'Simulator models', tag: 'sim', name: r => r.sim,
    text: 'The same persona played by different models. Watch how the requests, checks and stopping point change although the persona does not.',
    fixed: ['Persona', 'Coding agent', 'Agent model'] },
  { key: 'agent', label: 'Agent scaffolds', tag: 'scaffold', name: r => SCAFFOLD[r.agent] || r.agent,
    text: 'The same model, persona and goal run through different coding-agent scaffolds (the program around the model that reads files and runs commands).',
    fixed: ['Persona', 'Agent model', 'Simulator model'] },
];
const FIELD = { 'Persona': r => nice(r.persona), 'Coding agent': r => SCAFFOLD[r.agent] || r.agent, 'Agent model': r => r.model, 'Simulator model': r => r.sim };

const isModel = view => view.key === 'model' || view.key === 'sim';
const shown = (view, r) => isModel(view) ? modelName(view.name(r)) : view.name(r);

const state = { view: 0, goal: null, a: null, b: null, two: false };

function runsOf(view) {
  return TRACES.filter(r => r.tags.some(t => t === view.tag || t.startsWith(view.tag + ':')));
}
/* goals that offer at least two different values of the compared setting */
function goalsOf(view) {
  const m = new Map();
  runsOf(view).forEach(r => { if (!m.has(r.goal)) m.set(r.goal, []); m.get(r.goal).push(r); });
  return [...m.values()].filter(rs => new Set(rs.map(view.name)).size > 1)
    .map(rs => rs.sort((x, y) => view.name(x).localeCompare(view.name(y))));
}

/* ---------- satisfaction sparkline ---------- */
function spark(run, maxTurns) {
  const W = 200, H = 54, P = 7, NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const add = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); svg.appendChild(n); return n; };
  const y = v => H - P - v * (H - 2 * P), x = i => P + i * (W - 2 * P) / Math.max(1, maxTurns - 1);
  [0, .5, 1].forEach(v => add('line', { x1: 0, x2: W, y1: y(v), y2: y(v), stroke: '#e8e2d4', 'stroke-width': 1 }));
  const pts = run.turns.map((t, i) => [x(i), t.sat, t.n]).filter(p => p[1] != null);
  add('polyline', { points: pts.map(p => `${p[0]},${y(p[1])}`).join(' '), fill: 'none', stroke: '#7950f2', 'stroke-width': 2, 'stroke-linejoin': 'round' });
  pts.forEach(p => {
    add('circle', { cx: p[0], cy: y(p[1]), r: 3, fill: '#7950f2' });
    const hit = add('circle', { cx: p[0], cy: y(p[1]), r: 9, fill: 'transparent' });
    hit.addEventListener('mousemove', e => { const t = $('#tip'); t.hidden = false; t.textContent = `turn ${p[2]}: ${p[1].toFixed(2)}`; const z = pageZoom(); t.style.left = e.clientX / z + 12 + 'px'; t.style.top = e.clientY / z - 28 + 'px'; });
    hit.addEventListener('mouseleave', () => $('#tip').hidden = true);
  });
  return svg;
}

/* ---------- persona table ---------- */
/* one-line summaries of the cards in personas.js; the full card shows when a row is opened */
const BLURB = {
  "busy_expert": "Gives the gist and expects the rest to be inferred",
  "exploratory_collaborator": "Asks for options and follows a good argument",
  "hands_on_dev": "Believes nothing until it has run",
  "hobbyist_weekend": "Keen self-taught builder who gives up quickly",
  "intern_first_internship": "Cautious, asks a lot, over-explains",
  "iterative_experimenter": "Tries, runs, looks at the output, adjusts",
  "lazy_delegator": "Delegates hard and skips the details",
  "meticulous_planner": "Writes numbered specs before starting",
  "mid_swe_pragmatic": "Terse; assumes the agent reads the code",
  "mind_changer": "Reverses earlier asks when a new angle wins",
  "newbie_cs_student": "Rushed, vague and unsure of the basics",
  "quick_prototyper": "Wants it working, not pretty",
  "reliability_minded": "Cares about failure modes and repeatability",
  "scope_creeper_pm": "Keeps adding requirements",
  "senior_swe_opinionated": "Reads diffs and rejects hacks",
  "voice_prompter": "Dictates rambling requests out loud"
};
const TRAIT = {
  task_familiarity: ['Expertise', { low: 'Low', mid: 'Medium', high: 'High' }],
  communication_style: ['How they ask', { terse: 'Terse', iterative: 'Step by step', spec_like: 'Like a spec', underspecified: 'Vague' }],
  verification_tendency: ['How they check', { trusts_message: 'Trusts the reply', reads_diff: 'Reads the diff', runs_and_pastes: 'Runs it' }],
  directedness: ['Opinions', { open: 'Open', balanced: 'Balanced', strong_opinions: 'Strong' }],
  collaboration_mode: ['Works by', { delegate: 'Delegating', delegate_scattershot: 'Delegating, scattershot', co_think_focused: 'Thinking together, focused', co_think_expansive: 'Thinking together, open-ended' }],
  emotional_tone: ['Tone', { neutral: 'Neutral', enthusiastic: 'Enthusiastic', anxious: 'Anxious', critical: 'Critical' }],
};
const trait = (id, key) => { const v = ((PERSONAS[id] || {}).behavior || {})[key]; return TRAIT[key][1][v] || v || '\u2013'; };
const LEVEL = { low: 0, mid: 1, high: 2 };
const table = { level: 'all', sort: 'name', dir: 1, open: null };
const lastSat = r => { const t = [...r.turns].reverse().find(t => t.sat != null); return t ? t.sat : null; };
const COLS = [
  ['name', 'Persona', r => nice(r.persona)],
  ['level', 'Expertise', r => LEVEL[((PERSONAS[r.persona] || {}).behavior || {}).task_familiarity]],
  ['ask', 'How they ask', r => trait(r.persona, 'communication_style')],
  ['check', 'How they check', r => trait(r.persona, 'verification_tendency')],
  ['turns', 'Turns', r => r.turns.length],
  ['sat', 'Satisfaction by turn', lastSat],
];

function choose(r) {
  if (!state.two) state.a = r;
  else if (r !== state.a && r !== state.b) { state.a = state.b; state.b = r; }
  render();
}

function personaTable(runs) {
  const wrap = el('div', 'ptable'), filter = el('div', 'seg');
  [['all', 'All'], ['low', 'Low expertise'], ['mid', 'Medium'], ['high', 'High']].forEach(([k, label]) => {
    const b = el('button', null, label);
    b.type = 'button';
    b.setAttribute('aria-pressed', table.level === k);
    b.onclick = () => { table.level = k; render(); };
    filter.append(b);
  });
  const t = el('table', 'lb'), head = el('tr'), thead = el('thead'), body = el('tbody');
  COLS.forEach(([key, label]) => {
    const th = el('th', 'c-' + key), b = el('button', null, label + ' \u2195');
    b.type = 'button';
    b.onclick = () => { table.dir = table.sort === key ? -table.dir : 1; table.sort = key; render(); };
    th.setAttribute('aria-sort', table.sort === key ? (table.dir > 0 ? 'ascending' : 'descending') : 'none');
    th.append(b);
    head.append(th);
  });
  const value = COLS.find(c => c[0] === table.sort)[2];
  const rows = runs.filter(r => table.level === 'all' || ((PERSONAS[r.persona] || {}).behavior || {}).task_familiarity === table.level)
    .sort((x, y) => { const p = value(x), q = value(y); return table.dir * (typeof p === 'string' ? p.localeCompare(q) : p - q) || nice(x.persona).localeCompare(nice(y.persona)); });
  rows.forEach(r => {
    const tr = el('tr'), name = el('td', 'c-name'), b = el('button'), sat = el('td', 'c-sat'), last = lastSat(r);
    const letter = state.two ? (r === state.a ? 'A' : r === state.b ? 'B' : '') : '';
    if (r === state.a) tr.classList.add('a');
    if (state.two && r === state.b) tr.classList.add('b');
    b.type = 'button';
    b.setAttribute('aria-pressed', r === state.a || (state.two && r === state.b));
    const open = table.open === r.persona;
    b.setAttribute('aria-expanded', open);
    const strong = el('strong');
    if (letter) strong.append(el('span', 'tag', letter));
    strong.append(nice(r.persona));
    b.append(strong, el('small', null, BLURB[r.persona] || ''));
    name.append(b);
    const trend = el('div');
    trend.append(spark(r, Math.max(...runs.map(x => x.turns.length))), el('span', null, last == null ? '\u2013' : last.toFixed(2)));
    sat.append(trend);
    tr.onclick = () => { table.open = open ? null : r.persona; choose(r); };
    tr.append(name, el('td', 'c-level', trait(r.persona, 'task_familiarity')), el('td', 'c-ask', trait(r.persona, 'communication_style')),
      el('td', 'c-check', trait(r.persona, 'verification_tendency')), el('td', 'c-turns', r.turns.length), sat);
    body.append(tr);
    if (open && PERSONAS[r.persona]) {
      const more = el('tr', 'more-row'), td = el('td'), go = el('button', 'go', 'Read this session \u2193');
      td.colSpan = COLS.length;
      go.type = 'button';
      go.onclick = e => { e.stopPropagation(); $('#panes').scrollIntoView({ behavior: 'smooth' }); };
      td.append(profile(r.persona), go);
      more.append(td);
      body.append(more);
    }
  });
  thead.append(head);
  t.append(thead, body);
  const scroller = el('div', 'pscroll');
  scroller.append(t);
  wrap.append(filter, scroller);
  return wrap;
}

function profile(id) {
  const box = el('div', 'profile'), dl = el('dl');
  Object.keys(TRAIT).forEach(k => { const d = el('div'); d.append(el('dt', null, TRAIT[k][0]), el('dd', null, trait(id, k))); dl.append(d); });
  box.append(el('p', null, PERSONAS[id].card), dl);
  return box;
}

/* ---------- trace viewer: one turn at a time, with a turn list beside it ---------- */
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const turnAt = new Map();           // run id -> index of the open turn

/* just enough markdown for agent and user messages; everything goes in as text */
function rich(text) {
  const box = el('div', 'rich');
  const inline = (node, s) => s.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).forEach(p => {
    if (p.length > 2 && p[0] === '`' && p.endsWith('`')) node.append(el('code', null, p.slice(1, -1)));
    else if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) node.append(el('b', null, p.slice(2, -2)));
    else if (p) node.append(p);
  });
  let pre = null, list = null, para = null;
  (text || '(no message recorded)').split('\n').forEach(line => {
    if (/^\s*```/.test(line)) { if (pre) pre = null; else { pre = el('pre'); box.append(pre); } list = para = null; return; }
    if (pre) { pre.append(line + '\n'); return; }
    const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/), head = line.match(/^#{1,4}\s+(.*)/);
    if (item) {
      const ordered = /^\s*\d/.test(line);
      if (!list || (list.tagName === 'OL') !== ordered) { list = el(ordered ? 'ol' : 'ul'); if (ordered) list.start = parseInt(line, 10); box.append(list); }
      const li = el('li'); inline(li, item[1]); list.append(li); para = null; return;
    }
    list = null;
    if (head) { const h = el('h5'); inline(h, head[1]); box.append(h); para = null; return; }
    if (!line.trim()) { para = null; return; }
    if (!para) { para = el('p'); box.append(para); } else para.append(el('br'));
    inline(para, line);
  });
  return box;
}

function step(kind, title, meta, content) {
  const s = el('section', 'step ' + kind), h = el('header');
  h.append(el('b', null, title));
  if (meta) h.append(el('span', null, meta));
  s.append(h, ...content);
  return s;
}
function calls(items, total) {
  const box = el('div', 'calls'), SHOW = 5;
  items.forEach(([tool, arg], i) => {
    const row = el('button', 'call'); row.type = 'button';
    row.append(el('b', null, tool), el('code', null, arg || '\u2013'));
    row.onclick = () => row.classList.toggle('open');
    if (i >= SHOW) row.hidden = true;
    box.append(row);
  });
  if (items.length > SHOW) {
    const b = el('button', 'showall', `Show ${items.length - SHOW} more`); b.type = 'button';
    b.onclick = () => { box.querySelectorAll('.call').forEach(c => c.hidden = false); b.remove(); };
    box.append(b);
  }
  if (total > items.length) box.append(el('p', 'cut', `${total - items.length} further calls are not included on this page.`));
  return box;
}
function files(t) {
  const box = el('div', 'files'), max = Math.max(1, ...t.files.map(f => f[1] + f[2]));
  t.files.forEach(([name, a, d]) => {
    const row = el('div'), bar = el('i'), plus = el('s'), minus = el('u');
    plus.style.width = 100 * a / max + '%'; minus.style.width = 100 * d / max + '%';
    bar.append(plus, minus);
    row.append(el('code', null, name), el('em', 'add', '+' + a), el('em', 'del', '\u2212' + d), bar);
    box.append(row);
  });
  if (t.nFiles > t.files.length) box.append(el('p', 'cut', `${t.nFiles - t.files.length} more files not shown.`));
  return box;
}

function turnBody(run, t) {
  const out = [];
  if (t.nChecks) out.push(step('user minor', 'User inspects the repository', plural(t.nChecks, 'tool call'), [calls(t.checks, t.nChecks)]));
  if (t.think) { const d = el('details', 'thought'); d.append(el('summary', null, 'Read the private reasoning'), rich(t.think)); out.push(step('user minor', 'User\u2019s private thought', 'hidden from the agent', [d])); }
  out.push(step('user', 'Simulated user', nice(run.persona), [rich(t.u)]));
  if (t.nSteps) { const h = step('agent minor', 'Coding agent works', plural(t.nSteps, 'tool call'), [calls(t.steps, t.nSteps)]); out.push(h); }
  const reply = step('agent', 'Coding agent replies', null, [rich(t.reply)]);
  reply.querySelector('header').append(modelName(run.model));
  out.push(reply);
  if (t.nFiles) out.push(step('commit', 'Files changed', plural(t.nFiles, 'file'), [files(t)]));
  return out;
}

function pane(run, view, letter) {
  const p = el('article', 'viewer'), head = el('header', 'vhead');
  const title = el('div'), h = el('h3', null, state.two ? letter + ' · ' : '');
  h.append(shown(view, run));
  title.append(h, el('p', null, run.title));
  const meta = el('dl');
  [['User', [nice(run.persona) + ' · ', modelName(run.sim)]], ['Agent', [SCAFFOLD[run.agent] + ' · ', modelName(run.model)]],
   ['Turns', [String(run.turns.length)]], ['Ended', [END[run.end] || run.end]]].forEach(([k, v]) => { const d = el('div'), dd = el('dd'); dd.append(...v); d.append(el('dt', null, k), dd); meta.append(d); });
  head.append(title, meta);
  if (view.key === 'persona' && state.two && PERSONAS[run.persona]) head.append(profile(run.persona));

  const grid = el('div', 'vgrid'), nav = el('nav', 'turns'), main = el('div', 'vmain');
  nav.setAttribute('aria-label', 'Turns');
  const foot = el('footer'), prev = el('button', null, '\u2190 Previous turn'), next = el('button', null, 'Next turn \u2192'), where = el('span');
  prev.type = next.type = 'button';
  const items = run.turns.map((t, i) => {
    const b = el('button'); b.type = 'button';
    const top = el('span', 'tn'), meter = el('i'), fill = el('s');
    top.append(el('b', null, 'Turn ' + t.n), el('em', null, t.sat == null ? '' : t.sat.toFixed(2)));
    fill.style.width = (t.sat || 0) * 100 + '%'; meter.append(fill);
    b.title = 'Satisfaction after this turn: ' + (t.sat == null ? 'not recorded' : t.sat.toFixed(2));
    b.append(top, el('span', 'ask', (t.u || '').replace(/[`*#]/g, '')), meter);
    b.onclick = () => open(i);
    nav.append(b);
    return b;
  });
  function open(i) {
    i = Math.max(0, Math.min(run.turns.length - 1, i));
    turnAt.set(run.id, i);
    const t = run.turns[i];
    items.forEach((b, j) => b.setAttribute('aria-current', j === i ? 'step' : 'false'));
    main.replaceChildren(...turnBody(run, t));
    main.scrollTop = 0;
    // keep the selected turn visible without moving the page
    const b = items[i];
    nav.scrollTo({ top: b.offsetTop - nav.clientHeight / 2 + b.offsetHeight / 2, left: b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2 });
    where.textContent = `Turn ${i + 1} of ${run.turns.length}`;
    prev.disabled = i === 0; next.disabled = i === run.turns.length - 1;
  }
  prev.onclick = () => open(turnAt.get(run.id) - 1);
  next.onclick = () => open(turnAt.get(run.id) + 1);
  p.tabIndex = 0;
  p.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); open(turnAt.get(run.id) + (e.key === 'ArrowLeft' ? -1 : 1)); }
  };
  foot.append(prev, where, next);
  const right = el('div', 'vright');
  right.append(main, foot);
  grid.append(nav, right);
  p.append(head, grid);
  requestAnimationFrame(() => open(turnAt.get(run.id) || 0));
  return p;
}

/* ---------- explorer ---------- */
function render() {
  const view = VIEWS[state.view], groups = goalsOf(view);
  [...$('#tabs').children].forEach((b, i) => b.setAttribute('aria-selected', i === state.view));
  const runs = groups.find(g => g[0].goal === state.goal) || groups[0];
  state.goal = runs[0].goal;
  if (!runs.includes(state.a)) state.a = runs[0];
  if (!runs.includes(state.b) || state.b === state.a) state.b = runs.find(r => r !== state.a);

  const about = $('#about');
  about.replaceChildren(el('p', null, view.text));
  const dl = el('dl'), goalRow = el('div');
  goalRow.append(el('dt', null, 'Goal'), el('dd', null, runs[0].title));
  dl.append(goalRow);
  view.fixed.forEach(f => {
    const vals = [...new Set(runs.map(FIELD[f]))];
    const row = el('div');
    const dd = el('dd', null, vals.length === 1 ? null : 'differs between runs');
    if (vals.length === 1) dd.append(/model/.test(f) ? modelName(vals[0]) : vals[0]);
    row.append(el('dt', null, f), dd);
    dl.append(row);
  });
  about.append(dl);

  const pick = $('#goalpick');
  pick.replaceChildren();
  if (groups.length > 1) groups.forEach(g => {
    const b = el('button', null, g[0].title);
    b.setAttribute('aria-pressed', g[0].goal === state.goal);
    b.onclick = () => { state.goal = g[0].goal; state.a = state.b = null; render(); };
    pick.append(b);
  });

  const max = Math.max(...runs.map(r => r.turns.length));
  const asTable = view.key === 'persona';
  $('#cards').classList.toggle('cards', !asTable);
  if (asTable) {
    const top = document.querySelector('.pscroll')?.scrollTop || 0;
    $('#cards').replaceChildren(personaTable(runs));
    const sc = document.querySelector('.pscroll');
    sc.scrollTop = top;
    // keep an opened row fully inside the scroll box
    const more = sc.querySelector('.more-row');
    if (more) { const over = more.getBoundingClientRect().bottom - sc.getBoundingClientRect().bottom; if (over > 0) sc.scrollTop += over; }
  }
  else $('#cards').replaceChildren(...runs.map(r => {
    const c = el('button', 'card'), name = el('strong');
    if (r === state.a) c.classList.add('a');
    if (state.two && r === state.b) c.classList.add('b');
    if (state.two && (r === state.a || r === state.b)) name.append(el('span', 'tag', r === state.a ? 'A' : 'B'));
    name.append(shown(view, r));
    const last = [...r.turns].reverse().find(t => t.sat != null);
    c.append(name, el('small', null, `${plural(r.turns.length, 'turn')} · ${END[r.end] || r.end}${last ? ' · last ' + last.sat.toFixed(2) : ''}`), spark(r, max));
    c.onclick = () => choose(r);
    return c;
  }));
  const what = asTable ? 'row' : 'card';
  $('#hint').textContent = state.two ? `Click a ${what} to replace the older of A and B.` : `Click a ${what} to open that session.` + (asTable ? ' One session per persona: examples, not averages.' : ' Lines show satisfaction by turn.');
  const panes = $('#panes');
  panes.classList.toggle('two', state.two);
  panes.replaceChildren(pane(state.a, view, 'A'), ...(state.two ? [pane(state.b, view, 'B')] : []));
}

VIEWS.forEach((v, i) => {
  if (!goalsOf(v).length) return;
  const b = el('button', null, v.label);
  b.setAttribute('role', 'tab');
  b.onclick = () => { state.view = i; state.goal = state.a = state.b = null; render(); };
  $('#tabs').append(b);
});
$('#two').onchange = e => { state.two = e.target.checked; render(); };
$('#focus').onchange = e => $('#panes').classList.toggle('focus', e.target.checked);
render();

/* ---------- goal browser ---------- */
const CAT = {
  github_repo_reproduction: 'Rebuild a GitHub project', repo_augmentation_lite: 'Extend an existing repo',
  paper_reproduction: 'Reproduce a paper', full_gen_compilers_portable_runtimes: 'New: compilers and runtimes',
  full_gen_frontend_rendering: 'New: front end and rendering', full_gen_security_privacy: 'New: security and privacy',
  full_gen_data_science_systems: 'New: data and science', full_gen_kernel_gpu_systems: 'New: kernel and GPU',
};
const SHADES = ['var(--ink)', '#55555e', '#8e8e97', '#7950f2', '#a58df7', '#0ca678', '#55c5a0', '#b59f6b'];
let cat = null, lang = null;
/* display name and GitHub-style colour per language; aliases are merged */
const ALIAS = { cpp: 'c++', csharp: 'c#', bash: 'shell' };
const LANG = {
  python: ['Python', '#3572A5'], rust: ['Rust', '#dea584'], typescript: ['TypeScript', '#3178c6'], go: ['Go', '#00ADD8'],
  javascript: ['JavaScript', '#f1e05a'], java: ['Java', '#b07219'], 'c++': ['C++', '#f34b7d'], 'c#': ['C#', '#178600'],
  julia: ['Julia', '#a270ba'], c: ['C', '#555555'], swift: ['Swift', '#F05138'], ruby: ['Ruby', '#701516'],
  php: ['PHP', '#4F5D95'], kotlin: ['Kotlin', '#A97BFF'], shell: ['Shell', '#89e051'], scala: ['Scala', '#c22d40'],
  zig: ['Zig', '#ec915c'], clojurescript: ['ClojureScript', '#db5855'], dart: ['Dart', '#00B4AB'], v: ['V', '#4f87c4'],
  'vim script': ['Vim script', '#199f4b'],
};
const langOf = g => ALIAS[g[3]] || g[3];
const langName = k => LANG[k] ? LANG[k][0] : k;
const counts = new Map();
GOALS.forEach(g => counts.set(g[1], (counts.get(g[1]) || 0) + 1));
const cats = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));

function goals() {
  const q = $('#q').value.trim().toLowerCase();
  const hits = GOALS.filter(g => (!cat || g[1] === cat) && (!lang || langOf(g) === lang) && (!q || (g[0] + ' ' + g[2] + ' ' + g[3] + ' ' + langName(langOf(g))).toLowerCase().includes(q)));
  $('#count').textContent = `${hits.length} goals${hits.length > 80 ? ', showing the first 80' : ''}`;
  $('#goallist').replaceChildren(...hits.slice(0, 80).map(g => {
    const li = el('li'), b = el('button'), tl = (g[1] === 'repo_augmentation_lite' ? 'First ask: ' : '') + g[6], more = el('p', 'tldr', tl);
    b.type = 'button';
    b.setAttribute('aria-expanded', 'false');
    b.append(g[0], el('small', null, [nice(g[2]), langName(langOf(g)), g[4], plural(g[5], 'session')].filter(Boolean).join(' · ')));
    more.hidden = true;
    b.onclick = () => {
      more.hidden = !more.hidden;
      b.setAttribute('aria-expanded', String(!more.hidden));
      $('#gtip').hidden = true;
    };
    b.onmousemove = e => {
      const tip = $('#gtip');
      if (!more.hidden || !matchMedia('(hover: hover)').matches) return;
      tip.textContent = tl;
      tip.hidden = false;
      const z = pageZoom(), x = e.clientX / z, y = e.clientY / z;
      tip.style.left = Math.min(x + 14, innerWidth / z - tip.offsetWidth - 12) + 'px';
      tip.style.top = (y + 18 + tip.offsetHeight > innerHeight / z ? y - tip.offsetHeight - 12 : y + 18) + 'px';
    };
    b.onmouseleave = () => { $('#gtip').hidden = true; };
    li.append(b, more);
    return li;
  }));
  [...document.querySelectorAll('#langs button')].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (lang || '')));
  [...document.querySelectorAll('#cats button')].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === cat));
  [...document.querySelectorAll('#wheel path')].forEach(p => p.style.opacity = !cat || p.dataset.k === cat ? 1 : .3);
  $('#wheel .n').textContent = cat ? counts.get(cat) : GOALS.length;
}
(function wheel() {
  const NS = 'http://www.w3.org/2000/svg', svg = $('#wheel');
  const pt = (a, r) => `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`;
  let a = 0;
  cats.forEach((k, i) => {
    const b = a + counts.get(k) / GOALS.length * Math.PI * 2, big = b - a > Math.PI ? 1 : 0;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${pt(a, 105)}A105,105 0 ${big} 1 ${pt(b, 105)}L${pt(b, 66)}A66,66 0 ${big} 0 ${pt(a, 66)}Z`);
    p.style.fill = SHADES[i % SHADES.length];
    p.dataset.k = k;
    p.onclick = () => { cat = cat === k ? null : k; goals(); };
    const title = document.createElementNS(NS, 'title');
    title.textContent = `${CAT[k] || nice(k)}: ${counts.get(k)}`;
    p.append(title);
    svg.append(p);
    a = b;
    const li = el('li'), btn = el('button');
    btn.dataset.k = k;
    btn.append(el('span', null, CAT[k] || nice(k)), el('span', null, counts.get(k)));
    btn.onclick = p.onclick;
    li.append(btn);
    $('#cats').append(li);
  });
  [['n', 8], ['s', 26]].forEach(([c, y]) => {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('class', c); t.setAttribute('y', y);
    if (c === 's') t.textContent = 'goals';
    svg.append(t);
  });
})();
(function languages() {
  const n = new Map();
  GOALS.forEach(g => n.set(langOf(g), (n.get(langOf(g)) || 0) + 1));
  const add = (k, label, count, color) => {
    const b = el('button');
    b.type = 'button';
    b.dataset.k = k;
    if (color) { const dot = el('i'); dot.style.background = color; b.append(dot); }
    b.append(el('span', null, label), el('small', null, count));
    b.onclick = () => { lang = lang === k || !k ? null : k; goals(); };
    $('#langs').append(b);
  };
  add('', 'All', GOALS.length);
  [...n].sort((a, b) => b[1] - a[1]).forEach(([k, c]) => add(k, langName(k), c, LANG[k] && LANG[k][1]));
  $('#diversity').textContent = `${n.size} languages · ${new Set(GOALS.map(g => g[2])).size} domains`;
})();
$('#q').oninput = goals;
document.addEventListener('scroll', () => { $('#gtip').hidden = true; }, true);
goals();
