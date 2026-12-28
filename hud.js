/* Agent HUD: state and wire geometry. This file never animates anything.
   It writes data-state and a few custom properties; hud.css does every motion. */
'use strict';
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const set = (el, vars) => { for (const k in vars) el.style.setProperty('--' + k, vars[k]); };
  const svg = (tag, cls, parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    el.setAttribute('class', cls);
    return parent.appendChild(el);
  };
  const make = (id, data = {}) => {
    const el = $('#' + id).content.firstElementChild.cloneNode(true);
    for (const slot of $$('[data-t]', el)) slot.textContent = data[slot.dataset.t];
    return el;
  };
  const renew = el => { const twin = el.cloneNode(true); el.replaceWith(twin); return twin; };   // a fresh node restarts its CSS animations
  const count = (from, to, unit = '') => Array.from({ length: to - from + 1 }, (_, i) => from + i + unit).join('\n');
  const usd = n => '$' + n.toFixed(2);

  /* ---------- states and verbs ---------- */

  const WORD = { live: 'live', wait: 'needs you', fail: 'failed', pause: 'paused', stop: 'stopped', done: 'done' };
  const JOB = { live: 'now', wait: 'waiting for you to approve', fail: 'stuck on a failed call', pause: 'paused at', stop: 'stopped at', done: 'finished' };
  const RANK = ['live', 'wait', 'fail', 'pause', 'stop', 'done'];

  // verb: { state it works in: state it leads to }
  const MOVES = {
    approve: { wait: 'live' },
    pause: { live: 'pause', pause: 'live' },
    retry: { fail: 'live', stop: 'live', done: 'live' },
    stop: { live: 'stop', wait: 'stop', fail: 'stop', pause: 'stop' },
  };
  const SAID = { approve: 'Approved', pause: 'Paused', resume: 'Resumed', retry: 'Retrying', stop: 'Stopped' };

  let killed = false;

  // An agent is whatever its blocking task is, else the liveliest of its tasks. A hold or the kill
  // switch sits on top and changes nothing underneath, so letting go puts everything back.
  const blocker = a => a.tasks.find(t => t.blocks && (t.state === 'wait' || t.state === 'fail'));
  const beneath = a => blocker(a)?.state ?? RANK.find(s => a.tasks.some(t => t.state === s));
  const agentState = a => killed ? 'stop' : a.hold ?? beneath(a);
  const taskState = (a, t) =>
    t.state === 'done' ? 'done' :
    killed || a.hold === 'stop' ? 'stop' :
    a.hold && t.state === 'live' ? 'pause' : t.state;
  const focus = a => blocker(a) ?? a.tasks.find(t => t.state === beneath(a));

  /* ---------- build ---------- */

  const deck = $('.deck'), tabs = $('.tabs'), strip = $('.strip'), kill = $('.kill');
  const peak = Math.max(...FLEET.flatMap(a => a.rate));   // one scale for every trace
  const nodes = new WeakMap();
  const LIGHT = ['tail', 'wake', 'far', 'mid', 'near', 'head'];   // one light is six strokes, so it needs no filter

  // A strip of n readings that CSS moves one line per step: a clock digit, or "0s ago, 1s ago, ..."
  const reel = (n, per, unit) => {
    const el = document.createElement('span'), tape = document.createElement('i');
    el.className = 'reel';
    tape.textContent = count(0, n - 1, unit);
    set(el, { n, per });
    el.append(tape);
    return el;
  };

  // An approval holds for the 10 s undo window before the first step counts.
  function progress(u, hold = 0) {
    const { task: t, el } = u, left = t.of - t.from, prog = renew($('.prog', el));
    $('.once i', prog).textContent = count(t.from, t.of);
    set(prog, { from: t.from / t.of, left, every: t.every, w: String(t.of).length, hold: hold + 's' });
    prog.setAttribute('aria-valuemax', t.of);
    prog.setAttribute('aria-valuenow', t.from);
    prog.setAttribute('aria-valuetext', `${t.from} of ${t.of} ${t.unit}`);
    prog.setAttribute('aria-label', t.title);
  }

  function unit(agent, task, i) {
    const src = task ?? agent, kind = task ? 'task' : 'hero';
    const el = document.createElement('div');
    el.className = 'node';
    const data = task ? task : { ...agent, spent: usd(agent.spend), ctx: agent.context + '%' };
    const panel = make(kind, data), lane = make('lane'), keys = make('keys');
    panel.append(keys);
    el.append(lane, panel);

    const u = { agent, task, el, panel, name: task ? task.title : agent.name, pill: $('.beat', lane), port: $('.port', lane), tap: $('.tap', lane) };
    $('.ago', lane).append(reel(src.beat, 1, 's ago'));
    for (const key of $$('.key', keys)) key.setAttribute('aria-label', `${key.textContent} ${u.name}`);
    set(el, { beat: src.beat, phase: (i * 2.3 + src.beat * .4) % src.beat, fresh: 0 });

    if (task) {
      for (const [k, v] of task.rows ?? []) {
        const row = document.createElement('div');
        row.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
        $('.rows', el).append(row);
      }
      progress(u);
    } else {
      const clock = $('.clock', el);
      set(clock, { run: agent.run });
      for (const r of [[10, 36000], [10, 3600], 0, [6, 600], [10, 60], 0, [6, 10], [10, 1]])
        clock.append(r ? reel(...r) : Object.assign(document.createElement('b'), { textContent: ':' }));
      $('.run .sr', el).textContent = `, ${Math.round(agent.run / 60)} minutes when opened`;
      trace(agent, el);
      const used = agent.spend / agent.cap, cap = $('.cap', el);
      set(cap, { from: used });
      cap.dataset.level = used >= 1 ? 'over' : used >= .8 ? 'near' : 'ok';
      $('.label', cap).textContent = `${Math.round(used * 100)}% of ${usd(agent.cap)} cap`;
    }
    nodes.set(el, u);
    return u;
  }

  function trace(agent, el) {
    const box = $('.trace', el), [past, now, pick] = $$('path', box), label = $('.rate', el), n = agent.rate.length;
    const bar = i => `M${i + .5} 32V${32 - Math.max(.8, agent.rate[i] / peak * 31)}`;
    const read = i => i === n - 1 ? agent.rateNow : `${agent.rate[i] ? agent.rate[i] + 'k' : 0}, ${n - 1 - i} min ago`;
    $('svg', box).setAttribute('viewBox', `0 0 ${n} 32`);
    past.setAttribute('d', agent.rate.slice(0, -1).map((_, i) => bar(i)).join(''));
    now.setAttribute('d', bar(n - 1));
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `Thousand tokens per minute, last ${n} minutes: ${agent.rate.join(', ')}`);
    box.onpointermove = box.onpointerdown = e => {
      const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n)));
      pick.setAttribute('d', bar(i));
      label.textContent = read(i);
    };
    box.onpointerleave = e => setTimeout(() => { pick.removeAttribute('d'); label.textContent = agent.rateNow; }, e.pointerType === 'mouse' ? 0 : 1800);
  }

  FLEET.forEach((agent, i) => {
    const bay = make('bay'), rack = bay.firstElementChild, wires = $('.wires', bay), glow = $('.glow', bay), lights = $('.lights svg', bay);
    bay.id = agent.id;
    bay.setAttribute('aria-label', agent.name);
    set(bay, { i, tap: (i + .5) / FLEET.length });
    bay.dataset.side = i < FLEET.length / 2 ? 'right' : 'left';
    agent.bay = bay;
    agent.units = [null, ...agent.tasks].map((t, k) => {
      const u = unit(agent, t, k);
      u.wire = svg('g', 'wire', wires);
      if (!t) u.ring = svg('path', 'ring', u.wire);
      [u.a, u.b, u.pin] = ['a', 'b', 'pin'].map(c => svg('path', c, u.wire));
      u.gate = svg('circle', 'gate', u.wire);
      u.glow = svg('path', t ? '' : 'ring', glow);
      u.light = svg('g', 'light', lights);
      u.light.style.cssText = u.el.style.cssText;
      u.routes = Array.from({ length: t ? 1 : 2 }, () => {
        const g = svg('g', 'route', u.light);
        for (const c of LIGHT) svg('path', c, g);
        return g;
      });
      rack.append(u.el);
      return u;
    });
    deck.append(bay);

    const tab = document.createElement('a');
    tab.href = '#' + agent.id;
    tab.append(Object.assign(document.createElement('b'), { textContent: agent.name }), document.createElement('span'));
    tabs.append(tab);
    agent.tab = tab;
  });

  /* ---------- paint: state in, attributes out ---------- */

  function show(u, state) {
    const { agent: a, task: t, el } = u, was = u.state;
    if (state !== was) {
      u.state = state;
      // Going live from anything but a pause starts the light, and its heartbeat, from the top.
      if (was && state === 'live' && was !== 'pause') {
        for (const x of [el, u.light]) set(x, { fresh: 1, phase: 0 });
        u.routes = u.routes.map(renew);
      }
      for (const x of [el, u.wire, u.glow, u.light]) x.dataset.state = state;
      $('.glyph use', el).setAttribute('href', '#i-' + state);
      $('.sr', el).textContent = WORD[state];
      $('.word', el).textContent = state === 'fail' && t ? t.rows[0][1].split(',')[0] : WORD[state];
    }
    const locked = killed || (t && a.hold);
    for (const key of $$('.key', el)) {
      const verb = key.dataset.verb, on = !locked && state in MOVES[verb];
      key.disabled = !on;
      key.dataset.lit = !on ? '' : verb === 'approve' || (verb === 'retry' && state === 'fail') || (verb === 'pause' && state === 'pause') ? 'go' : 'on';
      if (verb === 'pause') {
        key.textContent = state === 'pause' ? 'Resume' : 'Pause';
        key.setAttribute('aria-label', `${key.textContent} ${u.name}`);
      }
    }
    if (!t) {
      const { rate } = a, idle = state === 'stop' || state === 'pause';
      a.rateNow = `${idle ? 'last ' : ''}${rate.at(-1) ? rate.at(-1) + 'k' : 0} tok/min`;
      $('.rate', el).textContent = a.rateNow;
      $('.job .label', el).textContent = JOB[state];
      $('.what', el).textContent = focus(a).title;
    }
  }

  function paint() {
    for (const a of FLEET) {
      const state = agentState(a);
      a.bay.dataset.state = a.tab.dataset.state = state;
      a.tab.lastChild.textContent = WORD[state];
      show(a.units[0], state);
      for (const u of a.units.slice(1)) show(u, taskState(a, u.task));
      draw(a);
    }
    const states = FLEET.map(agentState);
    $('.tally').replaceChildren(...RANK.filter(s => states.includes(s)).map(s => {
      const el = document.createElement('span'), n = states.filter(x => x === s).length;
      el.dataset.state = s;
      const icon = svg('svg', 'glyph', el);
      svg('use', '', icon).setAttribute('href', '#i-' + s);
      el.append(`${n} ${s === 'wait' && n > 1 ? 'need you' : WORD[s]}`);
      return el;
    }));
    for (const x of [busWire, busLight]) x.dataset.state = states.includes('live') ? 'live' : 'stop';
    kill.setAttribute('aria-disabled', killed);
    $('span', kill).textContent = killed ? 'Stopped' : 'Stop all';
    bus();
  }

  /* ---------- act ---------- */

  const snapshot = () => FLEET.map(a => [a.hold, a.tasks.map(t => [t.state, t.from])]);
  const restore = snap => FLEET.forEach((a, i) => {
    a.hold = snap[i][0];
    a.tasks.forEach((t, k) => {
      const [state, from] = snap[i][1][k];
      t.state = state;
      if (t.from !== from) { t.from = from; progress(a.units[k + 1]); }
    });
  });

  let undo = null;
  function say(text, label, fn) {
    $('p', strip).textContent = text;
    $('button', strip).textContent = label;
    strip.dataset.for = label === 'Undo' ? 'undo' : 'kill';
    strip.hidden = false;
    renew($('i', strip));                                     // restart the 10 s undo window
    undo = fn;
  }
  const hush = () => { strip.hidden = true; undo = null; };

  function act(u, verb) {
    const { agent: a, task } = u, next = MOVES[verb][u.state];
    if (!next || killed) return;
    const snap = snapshot(), t = task ?? focus(a);
    if (task || verb === 'approve' || (verb === 'retry' && !a.hold)) {
      const target = a.units.find(x => x.task === t);
      if (verb === 'approve') progress(target, 10);
      if (t.state === 'done') { t.from = 0; progress(target); }
      t.state = next;
    } else if (next === 'live') {
      if (a.hold) a.hold = undefined;
      else for (const x of a.tasks) if (x.state === 'pause') x.state = 'live';
    } else a.hold = next;
    say(`${SAID[verb === 'pause' && next === 'live' ? 'resume' : verb]}: ${task || verb === 'approve' ? t.title : a.name}`, 'Undo', () => { restore(snap); hush(); paint(); });
    paint();
  }

  deck.addEventListener('click', e => {
    const key = e.target.closest('[data-verb]');
    if (!key) return;
    act(nodes.get(key.closest('.node')), key.dataset.verb);
    if (key.disabled) $('.key:enabled', key.parentNode)?.focus({ preventScroll: true });
  });

  // The meter runs out when the work does, so its animation ending is what marks a task done.
  deck.addEventListener('animationend', e => {
    const u = e.target.closest('.prog') && nodes.get(e.target.closest('.node'));
    if (!u || u.task.state !== 'live') return;
    u.task.state = 'done';
    u.task.from = u.task.of;
    progress(u);
    paint();
  });

  // One press stops everything. Starting again is a separate key in a separate place, and focus
  // stays here, so neither a panicked double tap nor a second Enter can undo the stop.
  kill.addEventListener('click', () => {
    if (killed) return;
    killed = true;
    say('Everything is stopped and held in place.', 'Resume all', () => { killed = false; hush(); paint(); kill.focus(); });
    paint();
  });
  $('button', strip).addEventListener('click', () => undo?.());
  addEventListener('touchstart', () => {}, { passive: true });   // iOS shows :active presses only if someone listens
  strip.addEventListener('animationend', e => { if (e.target.localName === 'i') hush(); });

  /* ---------- wires: measure the panels, route orthogonal paths between them ---------- */

  const SPEED = +getComputedStyle(document.documentElement).getPropertyValue('--speed');
  const GAP = 5, RING = 20, BEND = 9;      // frame gap, frame corner radius, wire corner radius
  const snap = v => Math.round(v) + .5;

  // [x, y, radius] points to a path with true arcs at the corners.
  function route(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y, want = 0] = pts[i], p = pts[i - 1], n = pts[i + 1];
      const r = n ? Math.min(want, (Math.abs(p[0] - x) + Math.abs(p[1] - y)) / (i > 1 ? 2 : 1), Math.abs(n[0] - x) + Math.abs(n[1] - y)) : 0;
      if (r < 1) { d += `L${x} ${y}`; continue; }
      const ax = Math.sign(p[0] - x), ay = Math.sign(p[1] - y), bx = Math.sign(n[0] - x), by = Math.sign(n[1] - y);
      d += `L${x + ax * r} ${y + ay * r}A${r} ${r} 0 0 ${ax * by < ay * bx ? 1 : 0} ${x + bx * r} ${y + by * r}`;
    }
    return d;
  }
  const lay = (path, pts) => { path.setAttribute('d', route(pts)); return path.getTotalLength(); };

  function draw(agent) {
    const o = agent.bay.firstElementChild.getBoundingClientRect();
    const box = el => {
      const b = el.getBoundingClientRect();
      return { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top };
    };
    const [hero, ...tasks] = agent.units, h = box(hero.panel), last = tasks.length - 1;
    const ring = { l: snap(h.l - GAP), r: snap(h.r + GAP - 1), t: snap(h.t - GAP), b: snap(h.b + GAP - 1) };
    const pin = k => ring.l + 28 + (last - k) * 9;

    agent.units.forEach((u, i) => {
      const pill = box(u.pill), port = box(u.port), k = i - 1;
      const x = snap(port.l), y = i ? snap(port.t) : ring.t, mid = snap((pill.t + pill.b) / 2 - .5);
      const dir = Math.sign(x - (pill.l + pill.r) / 2), edge = Math.round(dir > 0 ? pill.l : pill.r);
      let start;
      if (!i) {
        const tap = box(u.tap);
        start = [[snap(tap.l), tap.t], [snap(tap.l), mid, BEND]];
      } else if (!k) {
        start = [[pin(0), ring.b], [pin(0), mid, BEND]];
      } else {                                                // later tasks run down the gutter, nested
        const jog = ring.b + 8 + (last - k) * 7, x0 = 22.5 - (k - 1) * 9;
        start = [[pin(k), ring.b], [pin(k), jog, 7], [x0, jog, 7], [x0, mid, BEND]];
      }
      const end = [[x, mid, BEND], [x, y]];
      const to = lay(u.a, [...start, [edge, mid]]), rest = lay(u.b, [[edge, mid], ...end]);
      u.pin.setAttribute('d', `M${x - 5} ${y}h10` + (i ? `M${start[0][0]} ${ring.b - 2}v5` : ''));
      u.gate.setAttribute('cx', edge - dir * 7);
      u.gate.setAttribute('cy', mid);

      const lights = [[...start, ...end]];
      if (!i) {                                               // the frame is part of the circuit: in at the port, round both ways
        const out = pin(last >> 1);
        const half = side => [[x, y], [ring[side], y, RING], [ring[side], ring.b, RING], [out, ring.b]];
        u.ring.setAttribute('d', route(half('r')) + route(half('l')));
        lights[0] = [...start, [x, mid, BEND], ...half('r')];
        lights.push(half('l'));
      }
      u.glow.setAttribute('d', [...u.wire.children].map(p => p.getAttribute('d') ?? '').join(''));
      u.routes.forEach((g, n) => {
        const d = route(lights[n]);
        for (const p of g.children) p.setAttribute('d', d);
        set(g, { late: n * (to + rest) / SPEED });
      });
      set(u.el, { arrive: to / SPEED, hit: (to + rest) / SPEED });
    });
  }

  // The bus: out of the kill switch, along the header, over every agent.
  const busWire = $('.bus'), busLight = $('.top .light'), busRoute = svg('g', 'route', busLight);
  for (const c of LIGHT) svg('path', c, busRoute);
  function bus() {
    const o = busWire.getBoundingClientRect(), k = kill.getBoundingClientRect(), phone = tabs.getBoundingClientRect().top > k.bottom - 4;
    const y = phone ? snap(tabs.getBoundingClientRect().top - o.top - 4) : snap(o.height - 1);
    const drops = phone ? FLEET.map(a => { const b = a.tab.getBoundingClientRect(); return [snap((b.left + b.right) / 2 - o.left), b.top - o.top]; }) : [];
    const x = phone ? drops.at(-1)[0] : snap((k.left + k.right) / 2 - o.left);
    const pts = [[x, k.bottom - o.top + 4], [x, y, 8], ...(phone ? [[drops[0][0], y, 8], drops[0]] : [[0, y]])];
    $('path', busWire).setAttribute('d', route(pts) + drops.slice(1).map(([x, b]) => `M${x} ${y - 8 * (x === drops.at(-1)[0])}V${b}`).join(''));
    for (const p of busRoute.children) p.setAttribute('d', route(pts));
  }

  /* ---------- go ---------- */

  $('.spend b').textContent = usd(FLEET.reduce((s, a) => s + a.spend, 0));
  $('.spend span').textContent = usd(FLEET.reduce((s, a) => s + a.cap, 0));
  paint();

  const resized = new ResizeObserver(list => {
    for (const a of FLEET) if (list.some(e => a.bay.contains(e.target))) draw(a);
    bus();
  });
  for (const a of FLEET) for (const el of [a.bay.firstElementChild, ...a.units.map(u => u.panel)]) resized.observe(el);
  document.fonts?.ready.then(() => { FLEET.forEach(draw); bus(); });

  const seen = new IntersectionObserver(list => {
    for (const e of list) FLEET.find(a => a.bay === e.target).tab.setAttribute('aria-current', e.isIntersecting);
  }, { root: deck, threshold: .6 });
  for (const a of FLEET) seen.observe(a.bay);

  // Arrow keys step between agents when they don't all fit.
  addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step && !(e.altKey || e.ctrlKey || e.metaKey)) deck.scrollBy({ left: step * FLEET[0].bay.offsetWidth });
  });

  // index.html#support opens on that agent: four narrow windows can each hold one.
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}
