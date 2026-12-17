// Screen, input and the coaching loop.
(function () {
  'use strict';
  const C = window.Cube;
  const S = window.Solver;
  const $ = (id) => document.getElementById(id);

  const COLORS = { W: '#f3f2ee', Y: '#ffd500', G: '#19a34a', B: '#2168dd', O: '#ff8517', R: '#d32b2b' };
  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const FACE_NAME = { U: 'top layer', D: 'bottom layer', R: 'right side', L: 'left side', F: 'front face', B: 'back face', y: 'whole cube' };
  const DESC = {
    U: 'top layer to the left', "U'": 'top layer to the right',
    D: 'bottom layer to the right', "D'": 'bottom layer to the left',
    R: 'right side up', "R'": 'right side down',
    L: 'left side down', "L'": 'left side up',
    F: 'front face clockwise', "F'": 'front face counter-clockwise',
    B: 'back face clockwise, as seen from behind', "B'": 'back face counter-clockwise, as seen from behind',
    y: 'whole cube to the left, so the right side comes to the front',
    "y'": 'whole cube to the right, so the left side comes to the front',
  };
  const describe = (m) => (m.endsWith('2') ? FACE_NAME[m[0]] + ' twice (a half turn)' : DESC[m]);
  const say = (m) => (m[0] === 'y' ? 'Spin the ' : 'Turn the ') + describe(m);
  const label = (m) => (m[0] === 'y' ? (m === 'y' ? 'cube ←' : m === "y'" ? 'cube →' : 'cube ×2') : m);

  const STAGES = [
    null,
    {
      name: 'White cross', short: 'Cross', broke: 'a white edge is no longer in its place in the cross',
      lesson: [
        '<b>Goal:</b> a white plus on the bottom whose four arms also agree with the side centres.',
        '<b>The idea:</b> centres never move, so each centre tells you what colour its whole side will be. Edges (the two-colour pieces) go first. The easy route is the <b>daisy</b>: gather the four white edges around the <b>yellow</b> centre on top, where you can see them and nothing has to line up. Then, one petal at a time, turn the top until the petal\'s side colour sits above its matching centre and turn that face twice to send it down.',
        '<b>Watch out:</b> when you bring a new petal up, do not knock out one that is already there. Turn the top first so an empty spot is waiting.',
      ],
    },
    {
      name: 'White corners', short: 'Corners', broke: 'a white corner got pulled out of the bottom layer',
      lesson: [
        '<b>Goal:</b> finish the white layer by dropping in its four corners.',
        '<b>The idea:</b> find a white corner in the top layer. Its other two colours name the slot it belongs in, between those two centres. Hold that slot at the front-right, park the corner straight above it, and repeat the <b>trigger</b> <code>R U R\' U\'</code> until it lands with white facing down. It takes 1, 3 or 5 repeats.',
        '<b>Why it works:</b> each trigger lifts the corner out and puts it back turned a different way, and puts the cross back exactly as it was.',
        '<b>Watch out:</b> a white corner stuck in the bottom in the wrong slot, or twisted, has to come out first. Hold it at the front-right and do the trigger once.',
      ],
    },
    {
      name: 'Middle layer', short: 'Middle', broke: 'a middle-layer edge got pulled out',
      lesson: [
        '<b>Goal:</b> place the four edges that have no yellow on them into the middle layer.',
        '<b>The idea:</b> pick a top edge with no yellow. Turn the top until its side colour meets the same centre (an upside-down T) and face that side. Its top colour tells you whether it goes right or left. Move it <b>away</b> from that side first, then bring it in.',
        '<b>Going right:</b> <code>U R U\' R\' U\' F\' U F</code><br><b>Going left:</b> <code>U\' L\' U L U F U\' F\'</code>',
        '<b>Watch out:</b> an edge sitting in the middle the wrong way round has to be pushed out first. Hold it at the front-right and run the right-side moves once.',
      ],
    },
    {
      name: 'Yellow cross', short: 'Y cross', broke: 'the yellow cross on top is broken',
      lesson: [
        '<b>Goal:</b> a yellow plus on top. Side colours do not matter yet.',
        '<b>The idea:</b> look only at the four yellow edges on top. You will see a dot, an L, a line, or the cross. One algorithm, <code>F R U R\' U\' F\'</code>, walks through them in order: dot, L, line, cross.',
        '<b>Watch out:</b> how you hold it matters. The L goes in the back-left corner. The line goes left to right. Held any other way, the algorithm sends you backwards.',
      ],
    },
    {
      name: 'Yellow edges', short: 'Y edges', broke: 'the yellow edges no longer line up with their centres',
      lesson: [
        '<b>Goal:</b> make each arm of the yellow cross agree with the side centre below it.',
        '<b>The idea:</b> turn the top and count how many arms agree. You can always get at least two. If the two are neighbours, hold them at the <b>back</b> and the <b>right</b> and run <code>R U R\' U R U2 R\'</code>, then turn the top once more to line everything up.',
        '<b>Watch out:</b> if the two that agree are opposite each other, run the algorithm once from anywhere. That turns it into the neighbour case.',
      ],
    },
    {
      name: 'Place corners', short: 'Place', broke: 'a yellow corner left its own spot',
      lesson: [
        '<b>Goal:</b> get every yellow corner into its own spot. They can still be twisted.',
        '<b>The idea:</b> a corner is "home" when its three colours are the same as the three centres it touches. Find one that is home, hold it at the front-right-top, and run <code>U R U\' L\' U R\' U\' L</code>. It leaves that corner alone and rotates the other three. Sometimes you need it twice.',
        '<b>Watch out:</b> if no corner is home, run it once from any side and one will be.',
      ],
    },
    {
      name: 'Twist corners', short: 'Twist', broke: '',
      lesson: [
        '<b>Goal:</b> twist the last corners so yellow faces up. That solves the cube.',
        '<b>The idea:</b> hold a twisted corner at the front-right-top and repeat <code>R\' D\' R D</code> until its yellow faces up (2 or 4 times). Then turn <b>only the top</b> to bring the next twisted corner to that same front-right spot and repeat.',
        '<b>Watch out:</b> the bottom two layers will look wrecked in between. That is normal. They repair themselves when the last corner is done, as long as you always finish all four moves and never turn the whole cube during this step.',
      ],
    },
  ];

  const ABOUT = {"1": {"goal": "Build a white plus on the bottom, with each arm matching the colour of its side.", "big": "We solve the cube in layers from the bottom up, never one face at a time. The white cross is the foundation: four edge pieces that are each right on two sides at once. Every later step is built on top of it and is designed not to disturb it.", "done": "Hold the down arrow to look underneath: a white plus, and on each side the bottom-middle sticker matches the centre above it.", "grids": [["First, on top: the daisy", "xWxWYWxWx"], ["Then, underneath: the cross", "xWxWWWxWx"], ["Every side", "xxxxGxxGx"]]}, "2": {"goal": "Fill the four bottom corners so the whole white layer is finished.", "big": "The cross left four gaps at the bottom corners. Filling them completes the first layer. From here on, every sequence you learn does one job and then puts back whatever it borrowed. That is why you can no longer turn faces freely: a finished layer may only move as part of a sequence that returns it.", "done": "The bottom is all white, and the bottom row of every side matches its centre.", "grids": [["Underneath", "WWWWWWWWW"], ["Every side", "xxxxGxGGG"]]}, "3": {"goal": "Fill the middle layer with the four edges that have no yellow on them.", "big": "One layer is done, now the middle. Only four pieces belong there: the edges with no yellow. Each one starts on top and gets dropped into the middle by a sequence that lifts part of the white layer out of the way for a moment and then sets it back.", "done": "The bottom two rows of every side are one solid colour.", "grids": [["Every side", "xxxGGGGGG"]]}, "4": {"goal": "Get a yellow plus on top. Only yellow-facing-up matters for now.", "big": "Two layers are finished, so only the top (yellow) layer is left. You can no longer place one piece at a time without wrecking the rest, so the last layer is solved in four small passes. Pass one: turn the four top edges so yellow faces up. Where they sit does not matter yet, and neither do the corners.", "done": "A yellow plus on top. The corners can be anything.", "grids": [["Top", "xYxYYYxYx"], ["Every side", "xxxGGGGGG"]]}, "5": {"goal": "Move the arms of the yellow plus so each one matches the side it sits on.", "big": "The plus is yellow on top, but its arms may be sitting over the wrong sides. This pass moves those four edges around the top until each one agrees with its side centre. Corners still do not matter.", "done": "On every side, the top-middle sticker matches the centre.", "grids": [["Top", "xYxYYYxYx"], ["Every side", "xGxGGGGGG"]]}, "6": {"goal": "Get each top corner into its own spot. It may still be twisted.", "big": "Only the four top corners remain, and they get two passes. This pass puts each corner in the right spot. A corner is in the right spot when its three colours are the colours of the three faces it touches, even if it is turned the wrong way.", "done": "Every top corner sits between its own three colours. Some may still be twisted.", "grids": [["Top (corners in place, maybe twisted)", "cYcYYYcYc"], ["Every side", "cGcGGGGGG"]]}, "7": {"goal": "Twist each top corner where it sits until yellow faces up. That solves the cube.", "big": "Last pass. Each corner is already in its spot and only needs turning. This is the one step where the cube looks worse before it looks better: the sequence borrows pieces from the two finished layers and only gives them all back once the last corner is twisted.", "done": "Every side is one colour.", "grids": [["Top", "YYYYYYYYY"], ["Every side", "GGGGGGGGG"]]}};
  const CELL = { W: '#f3f2ee', Y: '#ffd500', G: '#19a34a', x: '#3a3f4d', c: '#8f7d1f' };
  function gridHtml(grids) {
    return '<div class="grids">' + grids.map(([labelText, cells]) =>
      '<figure><div class="grid">' + cells.split('').map((k) => '<i style="background:' + CELL[k] + '"></i>').join('') +
      '</div><figcaption>' + labelText + '</figcaption></figure>').join('') + '</div>';
  }

  // ---------- state ----------
  let state = C.create();
  let history = []; // [{snap, move}]
  let curPlan = null;
  let flat = []; // the plan's moves in order: {move, si, mi, alg}
  let ptr = 0;
  let coachOn = true;
  let quiz = false;
  let revealed = -1; // in quiz mode, moves up to this index are shown
  let stopInfo = null;
  let introStage = 0; // step whose introduction is on screen (0 = none)
  let busy = false;
  const queue = [];
  const view = { ax: -24, ay: -34 };
  let size = 60;

  // ---------- drawing ----------
  const stage = $('stage');
  const cubeEl = $('cube');
  const els = [];

  function build() {
    for (const c of state.c) {
      const el = document.createElement('div');
      el.className = 'cubie';
      N6.forEach((n, f) => {
        const face = document.createElement('div');
        face.className = 'face f' + f;
        face.dataset.id = c.id;
        face.dataset.f = f;
        if (n[0] * c.h[0] + n[1] * c.h[1] + n[2] * c.h[2] === 1) {
          const st = document.createElement('i');
          st.style.background = COLORS[C.colorOfLocal(n)];
          face.appendChild(st);
        }
        el.appendChild(face);
      });
      cubeEl.appendChild(el);
      els.push(el);
    }
  }

  function setT(el, T, v) {
    el.style.transform =
      'matrix3d(' +
      [T[0][0], T[1][0], T[2][0], 0, T[0][1], T[1][1], T[2][1], 0, T[0][2], T[1][2], T[2][2], 0, v[0] * size, v[1] * size, v[2] * size, 1]
        .map((x) => +x.toFixed(5))
        .join(',') +
      ')';
  }
  function drawAll() {
    for (const c of state.c) setT(els[c.id], c.m, c.p);
  }
  function applyView() {
    cubeEl.style.transform = 'rotateX(' + view.ax + 'deg) rotateY(' + view.ay + 'deg)';
  }
  function layout() {
    const r = stage.getBoundingClientRect();
    size = Math.max(28, Math.min(r.width, r.height) / 5.4);
    cubeEl.style.setProperty('--s', size + 'px');
    stage.style.perspective = size * 14 + 'px';
    drawAll();
  }

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const piecesIn = (axis, layer) => state.c.filter((c) => layer === null || c.p[axis] === layer);

  // Show some pieces turned by "ang" radians about an axis. B is the quarter turn for that axis;
  // a negative angle turns the other way.
  function pose(moving, axis, B, ang) {
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const R = [0, 1, 2].map((r) =>
      [0, 1, 2].map((col) => {
        const a = r === axis && col === axis ? 1 : 0;
        return a + cs * ((r === col ? 1 : 0) - a) + sn * (B[r][col] - a);
      })
    );
    for (const c of moving) setT(els[c.id], C.mul(R, c.m), C.mv(R, c.p));
  }
  function tween(moving, axis, B, a0, a1, dur) {
    return new Promise((done) => {
      if (reduced || dur <= 0 || a0 === a1) {
        pose(moving, axis, B, a1);
        return done();
      }
      const t0 = performance.now();
      function frame(now) {
        const k = Math.min(1, (now - t0) / dur);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        pose(moving, axis, B, a0 + (a1 - a0) * e);
        if (k < 1) requestAnimationFrame(frame);
        else done();
      }
      requestAnimationFrame(frame);
    });
  }
  function animate(name, slow) {
    const i = C.info(name);
    return tween(piecesIn(i.axis, i.layer), i.axis, i.q, 0, i.half ? Math.PI : Math.PI / 2, (i.half ? 300 : 200) * (slow || 1));
  }

  // Arrow drawn on the cube for the next move.
  const arrows = [];
  const ARROW_AT = { R: ['F', 1, 0, -90], L: ['F', -1, 0, 90], U: ['F', 0, -1, 180], D: ['F', 0, 1, 0], F: ['U', 0, 1, 0], B: ['U', 0, -1, 180] };
  function showArrow(mv) {
    arrows.forEach((a) => a.remove());
    arrows.length = 0;
    if (!mv) return;
    const specs = mv[0] === 'y' ? [-1, 0, 1].map((r) => ['F', 0, r, 180]) : [ARROW_AT[mv[0]]];
    const two = mv.endsWith('2');
    for (const [plane, x, y, deg] of specs) {
      const el = document.createElement('div');
      el.className = 'arrow';
      el.innerHTML =
        '<svg viewBox="0 0 270 60"><path d="M18 22 H' + (two ? 150 : 195) + ' V6 L' + (two ? 205 : 252) + ' 30 L' + (two ? 150 : 195) + ' 54 V38 H18 Z"/>' +
        (two ? '<path d="M205 6 L260 30 L205 54 L205 44 L228 30 L205 16 Z"/>' : '') + '</svg>';
      el.style.transform =
        (plane === 'U' ? 'rotateX(90deg) ' : '') +
        'translateZ(calc(var(--s) * 1.5 + 2px)) translate(calc(var(--s) * ' + x + '), calc(var(--s) * ' + y + ')) rotate(' +
        (deg + (mv.endsWith("'") ? 180 : 0)) + 'deg)';
      cubeEl.appendChild(el);
      arrows.push(el);
    }
  }

  // ---------- coach display ----------
  const count = (p) => p.segs.reduce((n, s) => n + s.moves.length, 0);

  function adopt(p) {
    curPlan = p;
    flat = [];
    p.segs.forEach((seg, si) => seg.moves.forEach((move, mi) => flat.push({ move, si, mi, alg: seg.alg })));
    ptr = 0;
    revealed = -1;
  }

  function setFeedback(text, cls) {
    const f = $('feedback');
    f.textContent = text || '';
    f.className = cls || '';
  }
  let toastTimer = 0;
  function toast(text, plain) {
    const t = $('toast');
    t.textContent = text;
    t.className = 'show' + (plain ? ' plain' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = plain ? 'plain' : ''), 2200);
  }

  function render() {
    document.body.classList.toggle('free', !coachOn);
    const stageNo = curPlan.stage;
    $('roadmap').innerHTML = STAGES.slice(1)
      .map((s, i) => {
        const n = i + 1;
        const cls = n < stageNo ? 'done' : n === stageNo ? 'cur' : '';
        return '<li class="' + cls + '"><b>' + (n < stageNo ? '✓' : n) + '</b><span>' + s.short + '</span></li>';
      })
      .join('');

    els.forEach((el) => el.classList.remove('hl', 'tg'));
    showArrow(null);
    document.querySelectorAll('#pad button').forEach((b) => b.classList.remove('next'));
    $('undoBtn').disabled = !history.length;

    const intro = coachOn && introStage === stageNo && stageNo < 8;
    document.body.classList.toggle('intro', intro);
    if (intro) {
      const a = ABOUT[stageNo];
      $('intro').innerHTML =
        '<div class="eyebrow">Step ' + stageNo + ' of 7</div><h2>' + STAGES[stageNo].name + '</h2>' +
        '<p class="goal">' + a.goal + '</p>' + gridHtml(a.grids) +
        '<h4>Why this step, and why now</h4><p>' + a.big + '</p>' +
        '<h4>How you will do it</h4>' + STAGES[stageNo].lesson.slice(1).map((p) => '<p>' + p + '</p>').join('') +
        '<h4>You are done when</h4><p>' + a.done + '</p>' +
        '<button id="introGo" class="btn primary">Got it, let\'s go <kbd>Space</kbd></button>';
      $('introGo').onclick = () => { introStage = 0; render(); };
      return;
    }
    const solved = stageNo === 8;
    document.body.classList.toggle('solved', solved);
    $('legend').hidden = true;
    if (solved) {
      $('eyebrow').textContent = 'Done';
      $('goal').textContent = 'All seven steps, start to finish. Hit "New scramble" to go again, or use "Start at" to drill the step that felt shakiest.';
      $('goalpics').innerHTML = '';
      $('task').textContent = 'Solved!';
      return;
    }
    const about = ABOUT[stageNo];
    $('eyebrow').textContent = 'Step ' + stageNo + ' of 7 · ' + STAGES[stageNo].name;
    $('goal').textContent = about.goal;
    $('goalpics').innerHTML = gridHtml(about.grids);
    if (!coachOn) {
      $('task').textContent = 'Coach is off: free play';
      return;
    }
    $('task').textContent = curPlan.title;
    const next = flat[ptr];
    if (!next) return;

    // Only the part of the plan you are on is shown.
    const seg = curPlan.segs[next.si];
    const first = flat.findIndex((f) => f.si === next.si);
    const left = seg.moves.length - (ptr - first);
    $('partno').textContent = curPlan.segs.length > 1 ? 'Part ' + (next.si + 1) + ' of ' + curPlan.segs.length : 'Now';
    $('title').textContent = seg.text;
    $('why').innerHTML = '<b>Why:</b> ' + seg.why;
    $('chips').innerHTML = seg.moves
      .map((m, i) => {
        const k = first + i;
        const shown = !quiz || k < ptr || k <= revealed;
        return '<span class="chip ' + (k < ptr ? 'done' : k === ptr ? 'next' : '') + '">' + (shown ? label(flat[k].move) : '?') + '</span>';
      })
      .join('');
    const showNext = !quiz || ptr <= revealed;
    $('nextline').innerHTML = showNext
      ? '➜ ' + say(next.move) + '<small>' + label(next.move) + '</small>'
      : 'Your turn. Which move comes next?';
    $('movenote').textContent = showNext ? (seg.notes || [])[next.mi] || '' : 'Stuck? Press Hint.';
    $('hintBtn').hidden = !quiz || showNext;
    $('watchBtn').hidden = left < 2 || watching;
    $('showBtn').disabled = $('undoBtn').disabled = watching;
    if (!watching) $('undoBtn').disabled = !history.length;

    if (showNext && !stopInfo) {
      showArrow(next.move); // not after a wrong turn: it would point the wrong way
      const b = document.querySelector('#pad button[data-move="' + (next.move.endsWith('2') ? next.move[0] : next.move) + '"]');
      if (b) b.classList.add('next');
    }
    const ids = curPlan.highlight || [];
    ids.forEach((id) => els[id].classList.add('hl'));
    let slotShown = false;
    if (curPlan.slot != null) {
      const home = C.at(state, C.mv(C.gmat(state), state.c[curPlan.slot].h));
      if (home.id !== curPlan.slot) { els[home.id].classList.add('tg'); slotShown = true; }
    }
    // Say so when the highlighted piece is on a side you cannot see from here.
    const inView = ids.some((id) => {
      const c = state.c[id];
      return [0, 1, 2].some((a) => {
        if (!c.h[a]) return false;
        const n = C.mv(c.m, [a === 0 ? c.h[0] : 0, a === 1 ? c.h[1] : 0, a === 2 ? c.h[2] : 0]);
        return n[0] === 1 || n[1] === -1 || n[2] === 1;
      });
    });
    $('legend').childNodes[1].textContent = inView
      ? ' the piece to move '
      : ' the piece to move (out of sight right now: spin the cube or hold the down arrow to find it) ';
    $('legend').hidden = !ids.length;
    $('legend').querySelector('.tgkey').style.display = slotShown ? '' : 'none';
    $('legend').lastChild.textContent = slotShown ? ' where it belongs' : '';
  }

  // ---------- judging a move ----------
  function judge(mv) {
    if (curPlan.stage === 8 || !coachOn) {
      adopt(S.plan(state));
      setFeedback('');
      return;
    }
    const exp = flat[ptr];
    if (exp && mv === exp.move) {
      ptr++;
      setFeedback('✓ ' + label(mv) + (ptr < flat.length ? '' : ' — that piece of the plan is done.'), 'ok');
    } else if (exp && exp.move.endsWith('2') && mv[0] === exp.move[0] && !mv.endsWith('2')) {
      flat[ptr] = Object.assign({}, exp, { move: mv });
      setFeedback('✓ Half of it. Same turn once more.', 'ok');
    } else {
      const old = curPlan;
      const remaining = flat.length - ptr;
      const inAlg = !!exp && exp.alg && exp.mi > 0;
      const np = S.plan(state);
      const nlen = count(np);
      const cmp = np.stage !== old.stage ? np.stage - old.stage : np.sub - old.sub;
      if (cmp > 0 || (cmp === 0 && nlen < remaining)) {
        adopt(np);
        setFeedback('✓ Not the move I had in mind, but it gets you closer. Plan updated.', 'ok');
        if (np.stage > old.stage) stageDone(old.stage, np.stage);
        return;
      }
      if (cmp === 0 && !inAlg && nlen <= remaining + 1) {
        adopt(np);
        setFeedback('That turn did not break anything, but it did not get you closer either. Plan updated from here.', 'nudge');
        return;
      }
      openStop({ mv, exp, old, np, inAlg, remaining, nlen });
      return;
    }
    if (ptr >= flat.length) {
      const before = curPlan.stage;
      adopt(S.plan(state));
      if (curPlan.stage > before) stageDone(before, curPlan.stage);
    }
  }

  function stageDone(from, to) {
    if (to === 8) {
      toast('Solved! 🎉');
      setFeedback('You solved it.', 'ok');
    } else {
      toast('Step ' + from + ' done: ' + STAGES[from].name);
      introStage = to;
      setFeedback('✓ ' + STAGES[from].name + ' finished. Next up: ' + STAGES[to].name + '.', 'ok');
    }
  }

  function openStop(info) {
    stopInfo = info;
    queue.length = 0;
    const { mv, exp, old, np, inAlg, remaining, nlen } = info;
    let reason;
    if (inAlg) {
      const seg = old.segs[exp.si];
      reason =
        'You were part-way through a fixed sequence (<code>' + seg.moves.map(label).join(' ') + '</code>). ' +
        'Its first moves take pieces out of place on purpose and its last moves put them back. ' +
        'One different turn in the middle and they go back somewhere else.';
    } else if (np.stage < old.stage) {
      reason =
        'That turn undid work from an earlier step: ' + STAGES[np.stage].broke + '. ' +
        (old.stage === 7
          ? 'In this last step, only the top layer may turn between corners.'
          : 'From here on, a finished layer should only move as part of a sequence that puts it back.');
    } else if (np.sub < old.sub) {
      reason =
        old.stage === 1
          ? 'That turn knocked out a white edge you had already put in place.'
          : 'That turn knocked out a piece you had already placed in this step.';
    } else {
      reason =
        'Nothing is broken, but it moved you away from the goal: this piece now needs ' + nlen +
        ' more moves instead of ' + remaining + '.';
    }
    $('stopTitle').textContent = 'That turn (' + describe(mv) + ') was not the one';
    $('stopBody').innerHTML =
      '<p>' + reason + '</p>' +
      (exp ? '<p><b>Instead:</b> take it back, then ' + say(exp.move).toLowerCase() + ' <code>' + label(exp.move) + '</code>.</p>' : '');
    $('stopbox').hidden = false;
    document.body.classList.add('stopped');
  }

  function closeStop(keep) {
    if (!stopInfo) return;
    const info = stopInfo;
    stopInfo = null;
    $('stopbox').hidden = true;
    document.body.classList.remove('stopped');
    if (keep) {
      adopt(info.np);
      setFeedback('Kept. The plan now starts from where you are.', 'nudge');
      render();
      save();
    } else {
      pendingReveal = quiz; // after a stop, show the move they missed
      input('@undo');
    }
  }
  let pendingReveal = false;

  // ---------- performing moves ----------
  const snapshot = () => ({ state: C.clone(state), plan: curPlan, flat: flat.map((o) => Object.assign({}, o)), ptr, revealed });

  // "pre" means the screen already shows the finished turn (it was dragged there by hand).
  async function undo(pre) {
    const h = history.pop();
    if (!h) return;
    if (!pre) await animate(C.inverse(h.move));
    state = h.snap.state;
    curPlan = h.snap.plan;
    flat = h.snap.flat;
    ptr = h.snap.ptr;
    revealed = h.snap.revealed;
    if (pendingReveal) {
      revealed = Math.max(revealed, ptr);
      pendingReveal = false;
    }
    drawAll();
    setFeedback('Undone.', '');
  }

  async function perform(item) {
    const mv = item.mv;
    const last = history[history.length - 1];
    // Reversing your last turn counts as an undo, unless that turn is what the plan asks for next.
    const wanted = coachOn && flat[ptr] && flat[ptr].move[0] === mv[0];
    if (mv === '@undo' || (last && !wanted && mv === C.inverse(last.move) && !mv.endsWith('2'))) {
      await undo(item.pre);
    } else {
      const snap = snapshot();
      introStage = 0;
      if (!item.pre) await animate(mv);
      C.apply(state, mv);
      drawAll();
      history.push({ snap, move: mv });
      if (history.length > 400) history.shift();
      judge(mv);
    }
    render();
    save();
  }

  let hold = false; // true while a hand-dragged turn is settling
  let watching = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

  // Demo: play the rest of the current part slowly, saying what each turn is for, then put the cube back.
  async function watch() {
    const from = flat[ptr];
    if (!from || busy || hold || watching || stopInfo || drag) return;
    watching = hold = true;
    document.body.classList.add('watching');
    const start = ptr;
    const keep = C.clone(state);
    const done = [];
    setFeedback('Watch: I will do it once, then put it back for you to try.', '');
    while (flat[ptr] && flat[ptr].si === from.si) {
      render();
      await sleep(650);
      const mv = flat[ptr].move;
      showArrow(null);
      await animate(mv, 2.2);
      C.apply(state, mv);
      drawAll();
      done.push(mv);
      ptr++;
    }
    ptr = start;
    await sleep(900);
    for (const mv of done.reverse()) {
      await animate(C.inverse(mv), 0.6);
      C.apply(state, C.inverse(mv));
      drawAll();
    }
    state = keep;
    drawAll();
    watching = hold = false;
    document.body.classList.remove('watching');
    setFeedback('Back where you were. Your turn: same moves.', '');
    render();
  }
  function doNext() {
    if (introStage) { introStage = 0; render(); return; }
    if (coachOn && flat[ptr]) input(flat[ptr].move);
  }
  async function pump() {
    if (busy) return;
    busy = true;
    while (queue.length) await perform(queue.shift());
    busy = false;
  }
  function input(mv, pre) {
    if (stopInfo || hold || (drag && drag.mode) || queue.length > 3) return;
    queue.push({ mv, pre: !!pre });
    pump();
  }

  // ---------- new cubes ----------
  function generate(startStage) {
    const st = C.create();
    C.randomScramble(25).forEach((m) => C.apply(st, m));
    for (let guard = 0; guard < 80; guard++) {
      const p = S.plan(st);
      if (p.stage >= startStage) break;
      p.segs.forEach((seg) => seg.moves.forEach((m) => C.apply(st, m)));
    }
    // Put green back in front so every practice cube starts the same way round.
    for (let k = 0; k < 4 && C.colorAt(st, [0, 0, 1], [0, 0, 1]) !== 'G'; k++) C.apply(st, 'y');
    if (C.isSolved(st)) return generate(startStage);
    state = st;
    history = [];
    queue.length = 0;
    adopt(S.plan(state));
    introStage = curPlan.stage;
    setFeedback('');
    $('toast').className = '';
    drawAll();
    render();
    save();
  }

  // ---------- saving ----------
  const KEY = 'cube-coach-v1';
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        c: state.c.map((c) => [c.p, c.m]), plan: curPlan, flat, ptr, coachOn, quiz, pad: $('padToggle').checked, practice: $('practice').value,
      }));
    } catch (e) { /* private mode: play without saving */ }
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (!d || !Array.isArray(d.c) || d.c.length !== 26 || !d.plan) return false;
      d.c.forEach((x, i) => { state.c[i].p = x[0]; state.c[i].m = x[1]; });
      curPlan = d.plan;
      flat = d.flat || [];
      ptr = d.ptr || 0;
      coachOn = d.coachOn !== false;
      quiz = !!d.quiz;
      $('padToggle').checked = !!d.pad;
      if (d.practice) $('practice').value = d.practice;
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- pointer input ----------
  const rad = (d) => (d * Math.PI) / 180;
  function viewMatrix() {
    const cx = Math.cos(rad(view.ax)), sx = Math.sin(rad(view.ax));
    const cy = Math.cos(rad(view.ay)), sy = Math.sin(rad(view.ay));
    const RXc = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
    const RYc = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
    return C.mul(RXc, RYc);
  }
  const BASES = [C.info('R').q, C.info('U').q, C.info('F').q];
  const DRAG_NAMES = [
    { 1: ['R', "R'"], '-1': ["L'", 'L'] },
    { '-1': ['U', "U'"], 1: ["D'", 'D'] },
    { 1: ['F', "F'"], '-1': ["B'", 'B'] },
  ];

  // Which layer does dragging this sticker by (dx, dy) grab, and which way on screen turns it?
  function pickTurn(face, dx, dy) {
    const c = state.c[face.id];
    const n = C.mv(c.m, face.n);
    const spot = [c.p[0] + n[0] * 0.5, c.p[1] + n[1] * 0.5, c.p[2] + n[2] * 0.5];
    const V = viewMatrix();
    let best = null;
    for (let axis = 0; axis < 3; axis++) {
      if (n[axis] !== 0) continue;
      const d = C.mv(BASES[axis], spot); // where the sticker heads under a turn about this axis
      d[axis] = 0;
      const scr = C.mv(V, d);
      const len = Math.hypot(scr[0], scr[1]);
      if (len < 0.2) continue;
      const score = Math.abs(dx * scr[0] + dy * scr[1]) / len;
      if (!best || score > best.score)
        best = { axis, layer: c.p[axis], score, ux: scr[0] / len, uy: scr[1] / len, pxPerRad: len * size };
    }
    return best;
  }

  const HOME_TILT = -24;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (stopInfo || busy || hold || drag || e.target.closest('button')) return;
    let face = null;
    // Left button on a sticker grabs that layer. Right button (or dragging beside the cube) spins the whole cube.
    let onArrow = false;
    let hit = e.target;
    if (hit.closest('.arrow')) {
      // The arrow sits on top of the stickers: a click makes the move, a drag grabs the sticker under it.
      onArrow = true;
      hit = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.tagName === 'I') || stage;
    }
    const st = hit.closest('.face');
    if (st && hit.tagName === 'I' && e.button !== 2) face = { id: +st.dataset.id, n: N6[+st.dataset.f] };
    drag = { x: e.clientX, y: e.clientY, face, mode: null, ang: 0, onArrow };
    cubeEl.style.transition = '';
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || drag.mode === 'none') return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.mode) {
      if (Math.hypot(dx, dy) < 8) return;
      if (drag.face) {
        const pick = pickTurn(drag.face, dx, dy);
        if (!pick || pick.layer === 0) {
          if (pick) toast('Grab an outside layer, or drag beside the cube to spin all of it', true);
          drag.mode = 'none';
          return;
        }
        Object.assign(drag, pick, { mode: 'layer', moving: piecesIn(pick.axis, pick.layer) });
      } else {
        Object.assign(drag, { mode: 'cube', axis: 1, moving: state.c.slice() });
      }
      showArrow(null);
    }
    if (drag.mode === 'layer') {
      drag.ang = clamp((dx * drag.ux + dy * drag.uy) / drag.pxPerRad, -1.66, 1.66);
    } else {
      drag.ang = clamp(-dx / (size * 1.9), -Math.PI, Math.PI);
      view.ax = clamp(HOME_TILT - dy * 0.35, -75, 45);
      applyView();
    }
    pose(drag.moving, drag.axis, BASES[drag.axis], drag.ang);
  });

  // Let go: the turn snaps to the nearest quarter turn, or springs back if it was barely moved.
  async function endDrag() {
    const d = drag;
    if (!d) return;
    if (!d.mode || d.mode === 'none') {
      drag = null;
      if (!d.mode && d.onArrow) doNext();
      return;
    }
    hold = true;
    drag = null;
    const q = Math.PI / 2;
    let k = clamp(Math.round(d.ang / q), -2, 2);
    if (k === 0 && Math.abs(d.ang) > 0.2) k = Math.sign(d.ang);
    if (d.mode === 'layer') k = clamp(k, -1, 1);
    else {
      cubeEl.style.transition = reduced ? '' : 'transform 0.2s';
      view.ax = HOME_TILT;
      applyView();
      setTimeout(() => (cubeEl.style.transition = ''), 230);
    }
    await tween(d.moving, d.axis, BASES[d.axis], d.ang, k * q, 130);
    hold = false;
    if (!k) { drawAll(); render(); return; }
    const mv = d.mode === 'layer'
      ? DRAG_NAMES[d.axis][d.layer][k > 0 ? 0 : 1]
      : k === 1 ? 'y' : k === -1 ? "y'" : 'y2';
    input(mv, true);
  }
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // ---------- controls ----------
  function buildPad() {
    const rows = [['U', 'D', 'L', 'R', 'F', 'B', 'y'], ["U'", "D'", "L'", "R'", "F'", "B'", "y'"]];
    const tiny = {
      U: 'top ←', "U'": 'top →', D: 'bottom →', "D'": 'bottom ←', L: 'left ↓', "L'": 'left ↑',
      R: 'right ↑', "R'": 'right ↓', F: 'front ↻', "F'": 'front ↺', B: 'back ↻', "B'": 'back ↺',
      y: 'cube', "y'": 'cube',
    };
    $('pad').innerHTML = rows
      .map((row) =>
        row
          .map((m) => {
            const text = m === 'y' ? '←' : m === "y'" ? '→' : m;
            return '<button data-move="' + m + '" title="' + describe(m) + '">' + text + '<small>' + tiny[m] + '</small></button>';
          })
          .join('')
      )
      .join('');
    $('pad').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) input(b.dataset.move);
    });
  }

  $('showBtn').onclick = doNext;
  $('watchBtn').onclick = watch;
  $('guideBtn').onclick = () => { introStage = curPlan.stage; render(); };
  $('hintBtn').onclick = () => { revealed = Math.max(revealed, ptr); render(); };
  $('undoBtn').onclick = () => input('@undo');
  $('stopUndo').onclick = () => closeStop(false);
  $('stopKeep').onclick = () => closeStop(true);
  $('newBtn').onclick = () => generate(+$('practice').value);
  $('practice').onchange = () => generate(+$('practice').value);
  $('coachToggle').onchange = (e) => {
    coachOn = e.target.checked;
    if (coachOn) adopt(S.plan(state));
    setFeedback('');
    render();
    save();
  };
  $('arrowsToggle').onchange = (e) => { quiz = !e.target.checked; revealed = -1; render(); save(); };
  $('padToggle').onchange = (e) => { document.body.classList.toggle('pad', e.target.checked); save(); };
  // After a mouse click, give the keyboard back to the cube so Space does not press the same button again.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, input[type=checkbox]');
    if (b && e.detail > 0) b.blur();
  });

  // Up / down arrows tip the cube to look over or under it while held.
  function peek(tilt) {
    if (drag) return;
    cubeEl.style.transition = reduced ? '' : 'transform 0.2s';
    view.ax = tilt;
    applyView();
  }
  document.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') peek(HOME_TILT);
  });
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return;
    const go = e.key === ' ' || e.key === 'Enter';
    if (go && e.target.tagName === 'BUTTON') return; // let a focused button do its own thing
    if (stopInfo) {
      if (go || e.key === 'z' || e.key === 'Backspace') { e.preventDefault(); closeStop(false); }
      return;
    }
    if (go) { e.preventDefault(); doNext(); return; }
    if (e.key.toLowerCase() === 'w') { watch(); return; }
    const k = e.key.toUpperCase();
    if ('UDLRFB'.includes(k) && k.length === 1) input(k + (e.shiftKey ? "'" : ''));
    else if (e.key === 'ArrowLeft') { e.preventDefault(); input('y'); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); peek(e.key === 'ArrowUp' ? -62 : 38); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); input("y'"); }
    else if (k === 'Z' || e.key === 'Backspace') { e.preventDefault(); input('@undo'); }
  });

  // ---------- start ----------
  build();
  buildPad();
  applyView();
  const restored = load();
  $('coachToggle').checked = coachOn;
  $('arrowsToggle').checked = !quiz;
  document.body.classList.toggle('pad', $('padToggle').checked);
  layout();
  new ResizeObserver(layout).observe(stage);
  if (restored) render();
  else generate(1);

  // Handy for testing from the console.
  window.__coach = { input, get state() { return state; }, get plan() { return curPlan; }, get flat() { return flat; }, get ptr() { return ptr; }, get stop() { return stopInfo; }, get watching() { return watching; } };
})();
