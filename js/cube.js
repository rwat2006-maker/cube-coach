// Cube model. Coordinates follow the screen: x = right, y = down, z = toward you.
// Faces: U is y=-1, D is y=+1, F is z=+1, B is z=-1, R is x=+1, L is x=-1.
// Each of the 26 pieces ("cubies") has a home position h, a current position p,
// and a 3x3 orientation matrix m (home direction -> current direction).
(function (root) {
  'use strict';

  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  // Quarter turns, clockwise when looking at the R, U and F faces from outside.
  const RX = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  const UY = [[0, 0, -1], [0, 1, 0], [1, 0, 0]];
  const FZ = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];

  const tr = (m) => [
    [m[0][0], m[1][0], m[2][0]],
    [m[0][1], m[1][1], m[2][1]],
    [m[0][2], m[1][2], m[2][2]],
  ];
  const mul = (a, b) =>
    a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
  const mv = (m, v) => [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
  const eqV = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const eqM = (a, b) => eqV(a[0], b[0]) && eqV(a[1], b[1]) && eqV(a[2], b[2]);

  const FACES = {
    R: { axis: 0, layer: 1, q: RX },
    L: { axis: 0, layer: -1, q: tr(RX) },
    U: { axis: 1, layer: -1, q: UY },
    D: { axis: 1, layer: 1, q: tr(UY) },
    F: { axis: 2, layer: 1, q: FZ },
    B: { axis: 2, layer: -1, q: tr(FZ) },
    y: { axis: 1, layer: null, q: UY }, // whole cube, same direction as U
  };

  const infoCache = {};
  // name is like "R", "R'", "R2", "y'".
  function info(name) {
    if (infoCache[name]) return infoCache[name];
    const face = name[0];
    const suf = name.slice(1);
    const f = FACES[face];
    if (!f || (suf !== '' && suf !== "'" && suf !== '2')) throw new Error('bad move ' + name);
    const q = suf === "'" ? tr(f.q) : f.q; // the quarter turn this move is made of
    const m = suf === '2' ? mul(q, q) : q;
    return (infoCache[name] = { name, face, axis: f.axis, layer: f.layer, q, m, half: suf === '2' });
  }

  function inverse(name) {
    const suf = name.slice(1);
    return name[0] + (suf === '' ? "'" : suf === "'" ? '' : '2');
  }

  const idByHome = {};
  const homeKey = (h) => (h[0] + 1) * 9 + (h[1] + 1) * 3 + (h[2] + 1);

  function create() {
    const c = [];
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          if (!x && !y && !z) continue;
          const h = [x, y, z];
          idByHome[homeKey(h)] = c.length;
          c.push({ id: c.length, h, p: h, m: I3 });
        }
    return { c };
  }
  create(); // fills idByHome

  // p and m are replaced, never changed in place, so a shallow copy is enough.
  const clone = (s) => ({ c: s.c.map((c) => ({ id: c.id, h: c.h, p: c.p, m: c.m })) });

  function apply(s, name) {
    const i = info(name);
    for (const c of s.c) {
      if (i.layer === null || c.p[i.axis] === i.layer) {
        c.p = mv(i.m, c.p);
        c.m = mul(i.m, c.m);
      }
    }
    return s;
  }

  function at(s, pos) {
    for (const c of s.c) if (eqV(c.p, pos)) return c;
    return null;
  }

  // Sticker colour for a direction in the piece's own (home) frame.
  function colorOfLocal(n) {
    if (n[0] === 1) return 'O';
    if (n[0] === -1) return 'R';
    if (n[1] === 1) return 'W';
    if (n[1] === -1) return 'Y';
    if (n[2] === 1) return 'G';
    return 'B';
  }

  // Colour showing at position pos, on the side facing direction n.
  function colorAt(s, pos, n) {
    const c = at(s, pos);
    return colorOfLocal(mv(tr(c.m), n));
  }

  // How the whole cube has been turned: maps home directions to where the centres are now.
  function gmat(s) {
    const cx = s.c[idByHome[homeKey([1, 0, 0])]].p;
    const cy = s.c[idByHome[homeKey([0, 1, 0])]].p;
    const cz = s.c[idByHome[homeKey([0, 0, 1])]].p;
    return [
      [cx[0], cy[0], cz[0]],
      [cx[1], cy[1], cz[1]],
      [cx[2], cy[2], cz[2]],
    ];
  }

  const kind = (c) => Math.abs(c.h[0]) + Math.abs(c.h[1]) + Math.abs(c.h[2]); // 1 centre, 2 edge, 3 corner
  const solvedPiece = (c, G) => eqV(c.p, mv(G, c.h)) && eqM(c.m, G);

  function isSolved(s) {
    const G = gmat(s);
    return s.c.every((c) => kind(c) === 1 || solvedPiece(c, G));
  }

  function randomScramble(n) {
    const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
    const sufs = ['', "'", '2'];
    const out = [];
    let last = '';
    while (out.length < (n || 25)) {
      const f = faces[Math.floor(Math.random() * 6)];
      if (f === last) continue;
      last = f;
      out.push(f + sufs[Math.floor(Math.random() * 3)]);
    }
    return out;
  }

  const api = {
    I3, tr, mul, mv, eqV, eqM, info, inverse, create, clone, apply, at,
    colorOfLocal, colorAt, gmat, kind, solvedPiece, isSolved, randomScramble,
    idOf: (h) => idByHome[homeKey(h)],
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cube = api;
})(typeof window !== 'undefined' ? window : globalThis);
