// The coach's brain: looks at any cube position and says which step of the
// beginner layer-by-layer method you are on and what to do next.
// plan(state) -> { stage, sub, title, why, segs:[{moves, text, alg}], highlight:[piece ids] }
// stage 1..7, or 8 when the cube is solved. "sub" grows as pieces of a stage get done.
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./cube.js') : root.Cube;

  const A = (s) => s.split(' ');
  const SEXY = A("R U R' U'");
  const MID_RIGHT = A("U R U' R' U' F' U F");
  const MID_LEFT = A("U' L' U L U F U' F'");
  const YCROSS = A("F R U R' U' F'");
  const SUNE = A("R U R' U R U2 R'");
  const CYCLE = A("U R U' L' U R' U' L");
  const TWIST2 = A("R' D' R D R' D' R D");

  // What each turn of the common sequences is for, shown under the arrow as you go.
  const NOTES = new Map([
    [SEXY, [
      'Opens the slot: the right side lifts it up into the top layer.',
      'Slides the top over, so the corner and whatever was in the slot change places.',
      'Closes the slot: the right side comes back down and the white cross is whole again.',
      'Turns the top back. The corner is where it started or in the slot, turned one notch.',
    ]],
    [MID_RIGHT, [
      'Moves the edge away from the side it is going to. That makes room for the next turn.',
      'Lifts the white corner of the target slot up to the top.',
      'Turns the top back. The edge returns and the white corner rides along the top layer.',
      'Right side back down. The white corner ends up beside the edge on top: they are now a pair, and the cross is whole.',
      'Moves the pair out of the way of the front face.',
      'Opens the slot again, this time from the front.',
      'Brings the pair back over the open slot.',
      'Closes the slot. Corner and edge go down together, and the white layer is back.',
    ]],
    [MID_LEFT, [
      'Moves the edge away from the side it is going to. That makes room for the next turn.',
      'Lifts the white corner of the target slot up to the top.',
      'Turns the top back. The edge returns and the white corner rides along the top layer.',
      'Left side back down. The white corner ends up beside the edge on top: they are now a pair, and the cross is whole.',
      'Moves the pair out of the way of the front face.',
      'Opens the slot again, this time from the front.',
      'Brings the pair back over the open slot.',
      'Closes the slot. Corner and edge go down together, and the white layer is back.',
    ]],
    [YCROSS, [
      'Setup: the front face tips the front edge of the top layer onto the right side.',
      'Trigger, turn 1 of 4. These four turns do the actual flipping of the yellow edges.',
      'Trigger, turn 2 of 4.',
      'Trigger, turn 3 of 4.',
      'Trigger, turn 4 of 4.',
      'Undoes the setup turn, which puts the two finished layers back exactly.',
    ]],
  ]);

  // The reason behind each instruction, looked up by a phrase in the instruction.
  const WHYS = [
    ['Bring it up next to the yellow centre', 'Any spot around the yellow centre will do. If a petal is already sitting where this edge would arrive, the top is turned first so an empty spot is waiting.'],
    ["Turn the top until the petal's", 'Turning the top moves the petals but never the side centres. So you can walk a petal round until its side colour is above the centre of the same colour.'],
    ['face twice', 'A half turn carries the edge straight from the top of that side to the bottom of it. Its side colour stays matched, and white ends up facing down.'],
    ['stuck in the bottom layer', 'The trigger only works on the front-right slot. So you bring the problem to the trigger instead of learning four versions of it.'],
    ['lift it out into the top layer', 'You cannot fix a corner while it is wedged in the wrong slot. One trigger swaps it up to the top, where you can steer it.'],
    ["corner's home slot", 'The corner belongs between the two centres whose colours it carries. Putting that slot at the front-right sets up the one sequence you know.'],
    ['park the corner directly above', 'The trigger trades the corner above the slot with whatever is in the slot, so the corner has to start right above it.'],
    ['Trigger ', 'Each run trades the corner between the top and the slot and turns it one notch. You are not aiming, just repeating until white lands face-down.'],
    ['in the middle layer but wrong', 'Same idea as the corners: bring the piece to the front-right, where the sequence works.'],
    ['pushes this edge out', 'Putting any top edge into this slot forces the wrong one out to the top layer. From there you can place it properly.'],
    ['centre faces you', "You work on the side whose centre matches the edge's side colour, so turn to face it."],
    ['upside-down T', 'When the edge sits above the centre of the same colour you get a line of three. One of its two colours is now already right.'],
    ['so it goes right', 'You first move the edge away from where it is going, which makes room to lift the white corner of that slot. Edge and corner pair up on top and go back down together.'],
    ['so it goes left', 'You first move the edge away from where it is going, which makes room to lift the white corner of that slot. Edge and corner pair up on top and go back down together.'],
    ['No yellow edges are up', 'From a dot there is nothing to line up, so any side works. The sequence turns two of the top edges yellow-up.'],
    ['L sits in the back-left', 'The sequence always flips the same two spots. Holding the L here puts the two edges that still need flipping in those spots.'],
    ['line runs left to right', 'The sequence always flips the same two spots. Holding the line this way puts the two edges that still need flipping in those spots.'],
    ['turns into', 'The first turn sets up, the trigger in the middle does the flipping, and the last turn undoes the setup so the finished layers go back exactly.'],
    ['all four edges agree', 'The edges were already in the right order, just rotated. A top turn is all it needs.'],
    ['exactly two neighbouring', 'Turning the top changes which edges agree with their centres. Some position always gives two.'],
    ['those two matching edges are at', 'Held like this, the sequence swaps the two edges that are wrong and the two good ones end up good again.'],
    ['swaps the two edges that were wrong', 'It looks long, but it is one idea: pull a corner-and-edge pair out, turn the top, and put the pair back a different way round. A top turn afterwards lines everything up.'],
    ['opposite each other', 'From the opposite case, one run always produces the neighbour case, which you then finish the normal way.'],
    ['No corner is in its own spot', 'The sequence moves three corners round. With none at home, one run is enough to land at least one.'],
    ['already home sits at the front-right-top', 'The sequence leaves the front-right-top corner where it is and moves the other three, so that is where the good corner goes.'],
    ['other three trade places', 'Each run moves the three wrong corners one place round. If they are not all home after one run, they will be after the second.'],
    ['ONLY the top', 'The bottom layers are out of place on purpose right now. Turning only the top keeps them lined up with the sequence, so it can put them back.'],
    ["Run R' D' R D twice", 'Each pair of runs twists the front-right corner one notch and leaves the rest of the top layer alone. The mess below is temporary.'],
    ['run it twice more', 'Each pair of runs twists the front-right corner one notch and leaves the rest of the top layer alone. The mess below is temporary.'],
    ['line up the last layer', 'Every piece is right; the top layer is just rotated from where it belongs.'],
  ];
  const whyFor = (text) => (WHYS.find((w) => text.includes(w[0])) || [null, ''])[1];

  const Y_OPTS = [[], ['y'], ["y'"], ['y2']];
  const U_OPTS = [[], ['U'], ["U'"], ['U2']];
  const UP = [0, -1, 0];
  const FRU = [1, -1, 1];
  const FRD = [1, 1, 1];
  const TOP_EDGES = [[0, -1, 1], [1, -1, 0], [0, -1, -1], [-1, -1, 0]];
  const SIDE_NAME = { '0,1': 'front', '1,0': 'right', '0,-1': 'back', '-1,0': 'left' };
  const SIDE_FACE = { '0,1': 'F', '1,0': 'R', '0,-1': 'B', '-1,0': 'L' };
  const COLOR_NAME = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', O: 'orange', R: 'red' };

  const ref = C.create();
  const ids = (test) => ref.c.filter(test).map((c) => c.id);
  const WHITE_EDGES = ids((c) => C.kind(c) === 2 && c.h[1] === 1);
  const WHITE_CORNERS = ids((c) => C.kind(c) === 3 && c.h[1] === 1);
  const MID_EDGES = ids((c) => C.kind(c) === 2 && c.h[1] === 0);
  const TOP_CORNERS = ids((c) => C.kind(c) === 3 && c.h[1] === -1);

  function pieceName(c) {
    const cols = [];
    if (c.h[1]) cols.push(C.colorOfLocal([0, c.h[1], 0]));
    if (c.h[2]) cols.push(C.colorOfLocal([0, 0, c.h[2]]));
    if (c.h[0]) cols.push(C.colorOfLocal([c.h[0], 0, 0]));
    return cols.map((k) => COLOR_NAME[k]).join('-') + (C.kind(c) === 2 ? ' edge' : ' corner');
  }

  // A scratch copy of the cube that records the moves tried on it, grouped into steps.
  class Sim {
    constructor(state) {
      this.s = C.clone(state);
      this.segs = [];
    }
    seg(moves, text, alg) {
      if (!moves.length) return;
      for (const m of moves) C.apply(this.s, m);
      this.segs.push({ moves: moves.slice(), text, alg: !!alg, why: whyFor(text), notes: NOTES.get(moves) || null });
    }
    // First option (a short list of moves) after which test(cube) is true.
    pick(opts, test) {
      for (const o of opts) {
        const t = C.clone(this.s);
        for (const m of o) C.apply(t, m);
        if (test(t)) return o;
      }
      return null;
    }
    count() {
      return this.segs.reduce((n, s) => n + s.moves.length, 0);
    }
  }

  const sideOf = (p) => [p[0], 0, p[2]];
  const sideKey = (p) => p[0] + ',' + p[2];
  const whiteDir = (c) => C.mv(c.m, [0, 1, 0]);
  // Does the top edge at pos show the same side colour as the centre below it?
  const edgeMatches = (s, pos) => {
    const n = sideOf(pos);
    return C.colorAt(s, pos, n) === C.colorAt(s, n, n);
  };

  // ---------- Step 1: white cross, built through the "daisy" ----------

  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const UP_IDX = 3;
  const posIdx = (p) => (p[0] + 1) * 9 + (p[1] + 1) * 3 + (p[2] + 1);
  const nIdx = (n) => N6.findIndex((k) => C.eqV(k, n));
  const SEARCH_MOVES = [];
  for (const f of ['U', 'R', 'F', 'L', 'D', 'B'])
    for (const suf of ['', "'", '2']) {
      const i = C.info(f + suf);
      const posMap = new Int8Array(27);
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) {
            const p = [x, y, z];
            posMap[posIdx(p)] = p[i.axis] === i.layer ? posIdx(C.mv(i.m, p)) : posIdx(p);
          }
      const inLayer = new Uint8Array(27);
      for (let k = 0; k < 27; k++) inLayer[k] = posMap[k] !== k || 0;
      // The face centre keeps its index but is still in the layer; edges never sit there.
      SEARCH_MOVES.push({ name: f + suf, posMap, inLayer, nMap: N6.map((n) => nIdx(C.mv(i.m, n))) });
    }
  const isTopPos = new Uint8Array(27);
  for (let k = 0; k < 27; k++) isTopPos[k] = Math.floor(k / 3) % 3 === 0 ? 1 : 0;

  // Shortest way to add one more white edge to the daisy without losing
  // petals or cross pieces that are already right.
  function daisySearch(state, goodMask, petalCount) {
    const start = WHITE_EDGES.map((id) => {
      const c = state.c[id];
      return posIdx(c.p) * 6 + nIdx(whiteDir(c));
    });
    const key = (e) => e[0] + 162 * (e[1] + 162 * (e[2] + 162 * e[3]));
    const petals = (e) => {
      let n = 0;
      for (let i = 0; i < 4; i++) if (isTopPos[Math.floor(e[i] / 6)] && e[i] % 6 === UP_IDX) n++;
      return n;
    };
    const seen = new Set([key(start)]);
    const nodes = [{ e: start, parent: -1, move: null }];
    for (let head = 0; head < nodes.length; head++) {
      const cur = nodes[head];
      for (const mvv of SEARCH_MOVES) {
        const e = cur.e.map((v) => {
          const p = Math.floor(v / 6);
          return mvv.inLayer[p] ? mvv.posMap[p] * 6 + mvv.nMap[v % 6] : v;
        });
        const k = key(e);
        if (seen.has(k)) continue;
        seen.add(k);
        nodes.push({ e, parent: head, move: mvv.name });
        let ok = petals(e) > petalCount;
        for (let i = 0; ok && i < 4; i++) if (goodMask[i] && e[i] !== start[i]) ok = false;
        if (ok) {
          const moves = [];
          for (let n = nodes.length - 1; nodes[n].parent >= 0; n = nodes[n].parent) moves.unshift(nodes[n].move);
          return moves;
        }
      }
    }
    throw new Error('daisy search failed');
  }

  function planCross(state) {
    const G = C.gmat(state);
    const edges = WHITE_EDGES.map((id) => state.c[id]);
    const isPetal = (c) => c.p[1] === -1 && whiteDir(c)[1] === -1;
    const good = edges.filter((c) => C.solvedPiece(c, G));
    const petals = edges.filter(isPetal);
    if (good.length === 4) return null;
    const sim = new Sim(state);
    const plan = { stage: 1, sub: good.length * 10 + petals.length, segs: sim.segs };

    if (good.length + petals.length < 4) {
      const moves = daisySearch(state, edges.map((c) => C.solvedPiece(c, G)), petals.length);
      const end = C.clone(state);
      for (const m of moves) C.apply(end, m);
      const added = WHITE_EDGES.map((id) => end.c[id]).find(
        (c) => isPetal(c) && !isPetal(state.c[c.id])
      );
      const who = added ? state.c[added.id] : null;
      sim.seg(moves, 'Bring it up next to the yellow centre with its white sticker facing up.');
      plan.title = 'Grow the daisy: bring the ' + (who ? pieceName(who) : 'next white edge') + ' to the top';
      plan.why =
        'You are collecting the four white edges around the yellow centre. Up here nothing has to ' +
        'line up yet, so it is the easy place to gather them. These moves get this edge up without ' +
        'knocking out a petal you already have.';
      plan.highlight = who ? [who.id] : [];
      return plan;
    }

    for (const o of U_OPTS) {
      const t = C.clone(state);
      for (const m of o) C.apply(t, m);
      const hit = petals.map((c) => t.c[c.id]).find((c) => edgeMatches(t, c.p));
      if (!hit) continue;
      const colour = COLOR_NAME[C.colorAt(t, hit.p, sideOf(hit.p))];
      sim.seg(o, 'Turn the top until the petal\'s ' + colour + ' side sits right above the ' + colour + ' centre.');
      sim.seg(
        [SIDE_FACE[sideKey(hit.p)] + '2'],
        'Turn that ' + colour + ' face twice. The petal swings down to the white side.'
      );
      plan.title = 'Drop a petal: send the ' + pieceName(hit) + ' down to the white side';
      plan.why =
        'An edge has two colours, so it has to agree with two centres. Matching its side colour ' +
        'to the centre first means that when it swings down, it lands in exactly the right arm of the cross.';
      plan.highlight = [hit.id];
      plan.slot = hit.id;
      return plan;
    }
    throw new Error('no petal can be dropped');
  }

  // ---------- Step 2: white corners ----------

  function planCorners(state) {
    const G0 = C.gmat(state);
    const todo = WHITE_CORNERS.filter((id) => !C.solvedPiece(state.c[id], G0));
    if (!todo.length) return null;
    let best = null;
    for (const id of todo) {
      const sim = new Sim(state);
      const solved = (t) => C.solvedPiece(t.c[id], C.gmat(t));
      for (let guard = 0; guard < 4 && !solved(sim.s); guard++) {
        if (sim.s.c[id].p[1] === 1) {
          sim.seg(
            sim.pick(Y_OPTS, (t) => C.eqV(t.c[id].p, FRD)),
            'This corner is stuck in the bottom layer. Turn the whole cube so it sits at the front-right-bottom.'
          );
          sim.seg(SEXY, 'Do the trigger once to lift it out into the top layer.', true);
        } else {
          sim.seg(
            sim.pick(Y_OPTS, (t) => C.eqV(C.mv(C.gmat(t), t.c[id].h), FRD)),
            'Turn the whole cube so the corner\'s home slot (between its two side colours) is at the front-right.'
          );
          sim.seg(
            sim.pick(U_OPTS, (t) => C.eqV(t.c[id].p, FRU)),
            'Turn the top to park the corner directly above that slot.'
          );
          let reps = 0;
          const probe = C.clone(sim.s);
          while (!solved(probe) && reps < 6) {
            for (const m of SEXY) C.apply(probe, m);
            reps++;
          }
          if (reps >= 6) throw new Error('corner will not go in');
          for (let r = 1; r <= reps; r++)
            sim.seg(SEXY, 'Trigger ' + r + ' of ' + reps + ': right side up, top left, right side down, top right.', true);
        }
      }
      if (!solved(sim.s)) throw new Error('corner plan failed');
      if (!best || sim.count() < best.sim.count()) best = { sim, id };
    }
    return {
      stage: 2,
      sub: 4 - todo.length,
      segs: best.sim.segs,
      title: 'Put the ' + pieceName(state.c[best.id]) + ' into the white layer',
      why:
        'The corner\'s two side colours name the slot it belongs in. Each trigger takes the corner ' +
        'out of the slot and puts it back turned a different way, and it never hurts the cross. ' +
        'Keep repeating until white faces down.',
      highlight: [best.id],
      slot: best.id,
    };
  }

  // ---------- Step 3: middle layer edges ----------

  function planMiddle(state) {
    const G0 = C.gmat(state);
    const todo = MID_EDGES.filter((id) => !C.solvedPiece(state.c[id], G0));
    if (!todo.length) return null;
    let best = null;
    for (const id of todo) {
      const sim = new Sim(state);
      const solved = (t) => C.solvedPiece(t.c[id], C.gmat(t));
      for (let guard = 0; guard < 4 && !solved(sim.s); guard++) {
        const c = sim.s.c[id];
        if (c.p[1] === 0) {
          sim.seg(
            sim.pick(Y_OPTS, (t) => C.eqV(t.c[id].p, [1, 0, 1])),
            'This edge is in the middle layer but wrong. Turn the whole cube so it sits at the front-right.'
          );
          sim.seg(MID_RIGHT, 'Run the right-side insert once. It pushes this edge out to the top.', true);
        } else {
          const colour = C.colorAt(sim.s, c.p, sideOf(c.p));
          sim.seg(
            sim.pick(Y_OPTS, (t) => C.colorAt(t, [0, 0, 1], [0, 0, 1]) === colour),
            'Turn the whole cube so the ' + COLOR_NAME[colour] + ' centre faces you.'
          );
          sim.seg(
            sim.pick(U_OPTS, (t) => C.eqV(t.c[id].p, [0, -1, 1])),
            'Turn the top until the edge sits above the ' + COLOR_NAME[colour] + ' centre, making an upside-down T.'
          );
          const top = C.colorAt(sim.s, [0, -1, 1], UP);
          if (top === C.colorAt(sim.s, [1, 0, 0], [1, 0, 0]))
            sim.seg(
              MID_RIGHT,
              'Its top colour is ' + COLOR_NAME[top] + ', the right face, so it goes right: push it away to the left first, then bring it in.',
              true
            );
          else
            sim.seg(
              MID_LEFT,
              'Its top colour is ' + COLOR_NAME[top] + ', the left face, so it goes left: push it away to the right first, then bring it in.',
              true
            );
        }
      }
      if (!solved(sim.s)) throw new Error('middle edge plan failed');
      if (!best || sim.count() < best.sim.count()) best = { sim, id };
    }
    return {
      stage: 3,
      sub: 4 - todo.length,
      segs: best.sim.segs,
      title: 'Slot the ' + pieceName(state.c[best.id]) + ' into the middle layer',
      why:
        'Edges without yellow belong in the middle. You match one colour to its centre, and the other ' +
        'colour tells you which side to drop it into. The insert moves the edge away, lifts the white ' +
        'corner out of the way, pairs them up, and puts both back together.',
      highlight: [best.id],
      slot: best.id,
    };
  }

  // ---------- Step 4: yellow cross ----------

  const topYellow = (s, pos) => C.colorAt(s, pos, UP) === 'Y';

  function crossShape(s) {
    const up = TOP_EDGES.map((p) => topYellow(s, p)); // front, right, back, left
    const n = up.filter(Boolean).length;
    if (n === 4) return 'cross';
    if (n < 2) return 'dot';
    return (up[0] && up[2]) || (up[1] && up[3]) ? 'line' : 'L';
  }

  function planYellowCross(state) {
    if (crossShape(state) === 'cross') return null;
    const sim = new Sim(state);
    const first = crossShape(state);
    for (let guard = 0; guard < 5; guard++) {
      const shape = crossShape(sim.s);
      if (shape === 'cross') break;
      if (shape === 'dot') {
        sim.seg(YCROSS, 'No yellow edges are up (a dot). Run the algorithm from any side to get an L.', true);
      } else if (shape === 'L') {
        sim.seg(
          sim.pick(U_OPTS, (t) => topYellow(t, [0, -1, -1]) && topYellow(t, [-1, -1, 0])),
          'Turn the top so the L sits in the back-left: yellow edges at the back and on the left.'
        );
        sim.seg(YCROSS, 'Run the algorithm. The L turns into a line.', true);
      } else {
        sim.seg(
          sim.pick(U_OPTS, (t) => topYellow(t, [-1, -1, 0]) && topYellow(t, [1, -1, 0])),
          'Turn the top so the line runs left to right.'
        );
        sim.seg(YCROSS, 'Run the algorithm. The line turns into the cross.', true);
      }
    }
    if (crossShape(sim.s) !== 'cross') throw new Error('yellow cross plan failed');
    return {
      stage: 4,
      sub: { dot: 0, L: 1, line: 2 }[first],
      segs: sim.segs,
      title: 'Make a yellow cross on top (you have a ' + (first === 'L' ? 'L shape' : first) + ')',
      why:
        'Look only at the four yellow edges on top and ignore the corners and side colours. The same ' +
        'six moves walk the top through dot, L, line, cross. How you hold the cube matters: the L goes ' +
        'in the back-left, the line goes left to right.',
      highlight: [],
    };
  }

  // ---------- Step 5: line the yellow edges up with the side centres ----------

  const allEdgesMatch = (s) => TOP_EDGES.every((p) => edgeMatches(s, p));

  function planYellowEdges(state) {
    if (allEdgesMatch(state)) return null;
    const sim = new Sim(state);
    for (let guard = 0; guard < 5 && !allEdgesMatch(sim.s); guard++) {
      const direct = sim.pick(U_OPTS, allEdgesMatch);
      if (direct) {
        sim.seg(direct, 'Turn the top until all four edges agree with their side centres.');
        break;
      }
      // Look for a way to hold the cube so that one run of the algorithm finishes the job.
      let found = null;
      for (const u of U_OPTS)
        for (const y of Y_OPTS) {
          const t = C.clone(sim.s);
          for (const m of u.concat(y)) C.apply(t, m);
          const matched = TOP_EDGES.filter((p) => edgeMatches(t, p)).map((p) => SIDE_NAME[sideKey(p)]);
          if (matched.length !== 2) continue;
          for (const m of SUNE) C.apply(t, m);
          if (!U_OPTS.some((o) => {
            const t2 = C.clone(t);
            for (const m of o) C.apply(t2, m);
            return allEdgesMatch(t2);
          })) continue;
          const cost = u.length + y.length;
          if (!found || cost < found.cost) found = { u, y, matched, cost };
        }
      if (found) {
        sim.seg(found.u, 'Turn the top until exactly two neighbouring edges agree with their centres.');
        sim.seg(found.y, 'Turn the whole cube so those two matching edges are at the ' + found.matched.join(' and ') + '.');
        sim.seg(SUNE, 'Run the algorithm. It swaps the two edges that were wrong.', true);
      } else {
        sim.seg(
          SUNE,
          'The matching edges are opposite each other, so no way of holding it works yet. Run the algorithm once from here, then look again.',
          true
        );
      }
    }
    if (!allEdgesMatch(sim.s)) throw new Error('yellow edges plan failed');
    return {
      stage: 5,
      sub: 0,
      segs: sim.segs,
      title: 'Line the yellow edges up with the side centres',
      why:
        'The cross is yellow on top, but its arms may sit over the wrong centres. Turning the top always ' +
        'gets at least two of them to agree. If the two are neighbours, hold them at the back and right ' +
        'and the algorithm swaps the other two.',
      highlight: [],
    };
  }

  // ---------- Step 6: move the yellow corners to their own spots ----------

  const cornerHome = (s, id) => C.eqV(s.c[id].p, C.mv(C.gmat(s), s.c[id].h));

  function planPlaceCorners(state) {
    const placed0 = TOP_CORNERS.filter((id) => cornerHome(state, id));
    if (placed0.length === 4) return null;
    const sim = new Sim(state);
    for (let guard = 0; guard < 5; guard++) {
      const placed = TOP_CORNERS.filter((id) => cornerHome(sim.s, id));
      if (placed.length === 4) break;
      if (!placed.length) {
        sim.seg(CYCLE, 'No corner is in its own spot yet. Run the algorithm once from any side and one will land home.', true);
      } else {
        const id = placed[0];
        sim.seg(
          sim.pick(Y_OPTS, (t) => C.eqV(t.c[id].p, FRU)),
          'Turn the whole cube so the corner that is already home sits at the front-right-top.'
        );
        sim.seg(CYCLE, 'Run the algorithm. That corner stays put and the other three trade places.', true);
      }
    }
    if (TOP_CORNERS.some((id) => !cornerHome(sim.s, id))) throw new Error('corner placing failed');
    return {
      stage: 6,
      sub: placed0.length,
      segs: sim.segs,
      title: 'Move each yellow corner to its own spot',
      why:
        'A corner is "home" when its three colours are the same as the three centres around it, even if ' +
        'it is twisted the wrong way. Keep one home corner at the front-right-top and the algorithm ' +
        'rotates the other three around. It can take two runs.',
      highlight: placed0.length ? [placed0[0]] : [],
    };
  }

  // ---------- Step 7: twist the yellow corners ----------

  function planTwistCorners(state) {
    const sim = new Sim(state);
    const twisted = (t, pos) => C.colorAt(t, pos, UP) !== 'Y';
    const topCornerSpots = [[1, -1, 1], [1, -1, -1], [-1, -1, -1], [-1, -1, 1]];
    for (let guard = 0; guard < 5; guard++) {
      if (!topCornerSpots.some((p) => twisted(sim.s, p))) break;
      sim.seg(
        sim.pick(U_OPTS, (t) => twisted(t, FRU)),
        'Turn ONLY the top to bring the next twisted corner to the front-right. Do not turn the whole cube.'
      );
      for (let r = 0; r < 2 && twisted(sim.s, FRU); r++)
        sim.seg(
          TWIST2,
          r === 0
            ? "Run R' D' R D twice. Check the front-right corner: is yellow on top?"
            : 'Not yet, so run it twice more.',
          true
        );
    }
    sim.seg(sim.pick(U_OPTS, C.isSolved) || [], 'Turn the top to line up the last layer. Solved!');
    if (!C.isSolved(sim.s)) throw new Error('corner twisting failed');
    return {
      stage: 7,
      sub: 0,
      segs: sim.segs,
      title: 'Twist the last corners so yellow faces up',
      why:
        'The lower layers will look scrambled while you do this. That is expected: the moves borrow ' +
        'pieces from below and hand them back when the last corner is done. Two rules keep it safe: ' +
        'always finish the four moves, and between corners turn only the top.',
      highlight: [],
    };
  }

  const STEPS = [planCross, planCorners, planMiddle, planYellowCross, planYellowEdges, planPlaceCorners];

  function plan(state) {
    if (C.isSolved(state)) return { stage: 8, sub: 0, segs: [], title: 'Solved!', why: '', highlight: [] };
    for (const step of STEPS) {
      const p = step(state);
      if (p) return p;
    }
    return planTwistCorners(state);
  }

  const api = { plan, pieceName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Solver = api;
})(typeof window !== 'undefined' ? window : globalThis);
