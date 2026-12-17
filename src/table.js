/* Pip's Woodland Pinball - table geometry & playfield features. */
(function (root) {
  'use strict';

  const W = 632, H = 980;
  const BALL_R = 11;
  const DEG = Math.PI / 180;

  function arcPts(cx, cy, r, a0, a1, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * (i / n)) * DEG;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function build(world, game) {
    const T = {
      W: W, H: H, ballR: BALL_R,
      lanes: [], bumpers: [], targets: [], slingshots: [], rollovers: [], posts: [],
      spinner: { x: 50, y: 420, angle: 0, omega: 0, cooldown: 0, zone: { x1: 20, x2: 80, y1: 400, y2: 440 } },
      plunger: { x: 586, pull: 0 },
      gate: null,
      outlines: []
    };
    const feat = function (name, obj, b, impact, x, y) { if (game && game.onFeature) game.onFeature(name, obj, b, impact, x, y); };

    const wall = function (pts, o) {
      o = o || {};
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        segs.push(world.addSegment(Object.assign({
          x1: pts[i][0], y1: pts[i][1], x2: pts[i + 1][0], y2: pts[i + 1][1],
          r: 4, kind: 'wall'
        }, o.props || {})));
      }
      T.outlines.push({ pts: pts, style: o.style || 'rail' });
      return segs;
    };
    const post = function (x, y, r, o) {
      const c = world.addCircle(Object.assign({ x: x, y: y, r: r, kind: 'post', restitution: 0.55 }, o || {}));
      T.posts.push(c);
      return c;
    };

    // ---------- Outer boundary & shooter lane ----------
    const outer = [[20, 960], [20, 206]]
      .concat(arcPts(196, 206, 176, 180, 270, 16).slice(1))
      .concat([[386, 30]])
      .concat(arcPts(386, 250, 220, 270, 360, 20).slice(1))
      .concat([[606, 960]]);
    wall(outer, { style: 'rail' });
    // shooter lane divider (right outlane is to its left)
    wall([[566, 262], [566, 960]], { style: 'rail' });
    wall([[566, 936], [606, 936]], { props: { kind: 'plungerFloor', restitution: 0.1 } });

    // ---------- Arch inner guide ----------
    const inner = [[142, 204], [142, 184]]
      .concat(arcPts(216, 184, 74, 180, 270, 10).slice(1))
      .concat([[386, 84]])
      .concat(arcPts(386, 250, 166, 270, 352, 12).slice(1));
    wall(inner, { style: 'guide' });

    // one-way gate at the arch exit: lets the ball out (down-left), never back in
    T.gate = world.addSegment({
      x1: 80, y1: 184, x2: 142, y2: 204, r: 3, kind: 'gate',
      oneWay: { x: -0.3, y: 0.95 }, restitution: 0.3
    });

    // ---------- Top rollover lanes P - I - P ----------
    [[172, 'P'], [240, 'I'], [308, 'P']].forEach(function (d, i) {
      wall([[d[0], 150], [d[0], 214]], { style: 'divider' });
      
      const xs = [138, 174, 240, 306];
      const lane = { x: xs[i], x2: xs[i + 1], y: 184, letter: d[1], lit: false, index: i, flash: 0 };
      lane.cx = (lane.x + lane.x2) / 2;
      T.lanes.push(lane);
    });
    

    // ---------- Left orbit inner wall ----------
    wall([[80, 250], [80, 560]], { style: 'guide' });
    post(80, 250, 5); post(80, 560, 5);

    // ---------- Pop bumpers: mushroom, acorn, berry ----------
    [
      { x: 222, y: 336, kind: 'mushroom' },
      { x: 336, y: 336, kind: 'acorn' },
      { x: 279, y: 430, kind: 'berry' }
    ].forEach(function (d) {
      const c = world.addCircle({ x: d.x, y: d.y, r: 27, kind: 'bumper', restitution: 0.55 });
      const bm = { x: d.x, y: d.y, r: 27, kind: d.kind, flash: 0, body: c };
      c.onHit = function (b, impact, hx, hy) {
        if (impact < 5) return;
        let nx = b.x - d.x, ny = b.y - d.y; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
        const out = Math.max(560, impact * 1.05 + 260);
        b.vx = nx * out; b.vy = ny * out;
        feat('bumper', bm, b, impact, hx, hy);
      };
      T.bumpers.push(bm);
    });

    // ---------- Star / firefly drop targets (right bank) ----------
    for (let i = 0; i < 3; i++) {
      const y1 = 392 + i * 42, y2 = y1 + 32;
      const s = world.addSegment({ x1: 494, y1: y1, x2: 494, y2: y2, r: 4, kind: 'target', restitution: 0.45 });
      const tg = { x: 494, y1: y1, y2: y2, down: false, body: s, flash: 0, index: i };
      s.onHit = function (b, impact) { feat('target', tg, b, impact); };
      T.targets.push(tg);
    }
    wall([[494, 378], [522, 378]], { style: 'guide', props: { r: 3 } });
    wall([[494, 518], [522, 518]], { style: 'guide', props: { r: 3 } });
    wall([[522, 378], [522, 518]], { style: 'guide', props: { r: 3 } });

    // ---------- Slingshots ----------
    function sling(pts, face, side) {
      wall(pts.concat([pts[0]]), { style: 'slingbody' });
      const s = world.addSegment({ x1: face[0][0], y1: face[0][1], x2: face[1][0], y2: face[1][1], r: 5, kind: 'sling', restitution: 0.5 });
      const sl = { body: s, side: side, flash: 0, face: face, pts: pts };
      let nx = -(face[1][1] - face[0][1]), ny = face[1][0] - face[0][0];
      const n = Math.hypot(nx, ny); nx /= n; ny /= n;
      const mx = (face[0][0] + face[1][0]) / 2, my = (face[0][1] + face[1][1]) / 2;
      if ((285 - mx) * nx + (500 - my) * ny < 0) { nx = -nx; ny = -ny; }
      sl.nx = nx; sl.ny = ny;
      s.onHit = function (b, impact) {
        if (impact < 60) return;
        const kick = Math.max(520, impact * 0.9 + 300);
        const tx = -ny, ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        b.vx = nx * kick + tx * vt * 0.5;
        b.vy = ny * kick + ty * vt * 0.5;
        feat('sling', sl, b, impact);
      };
      T.slingshots.push(sl);
      pts.forEach(function (p) { post(p[0], p[1], 6); });
    }
    sling([[104, 640], [170, 730], [104, 730]], [[104, 640], [170, 730]], 'left');
    sling([[470, 640], [404, 730], [470, 730]], [[470, 640], [404, 730]], 'right');

    // ---------- Inlanes / outlanes ----------
    wall([[20, 560], [60, 630], [60, 806], [214, 840]], { style: 'guide' });
    wall([[96, 600], [96, 770]], { style: 'guide' });
    wall([[492, 600], [492, 770]], { style: 'guide' });
    wall([[520, 640], [520, 806], [360, 840]], { style: 'guide' });
    // outlane posts (forgiving rubber bumpers)
    post(29, 664, 5, { kind: 'rubber', restitution: 0.8 });
    post(557, 664, 5, { kind: 'rubber', restitution: 0.8 });

    // inlane / outlane rollover switches
    T.rollovers.push({ x1: 60, x2: 96, y: 700, kind: 'inlane', side: 'left', flash: 0 });
    T.rollovers.push({ x1: 492, x2: 520, y: 700, kind: 'inlane', side: 'right', flash: 0 });
    T.rollovers.push({ x1: 20, x2: 60, y: 740, kind: 'outlane', side: 'left', flash: 0 });
    T.rollovers.push({ x1: 520, x2: 566, y: 740, kind: 'outlane', side: 'right', flash: 0 });

    // ---------- Flippers ----------
    const F = root.PinballPhysics.Flipper;
    T.leftFlipper = world.addFlipper(new F({ px: 192, py: 846, length: 84, rest: 28 * DEG, active: -26 * DEG, side: 'left' }));
    T.rightFlipper = world.addFlipper(new F({ px: 382, py: 846, length: 84, rest: 152 * DEG, active: 206 * DEG, side: 'right' }));

    T.drainY = H + 24;
    T.plungerHome = { x: 586, y: 912 };
    T.shooterLeft = 566; T.shooterRight = 606;
    return T;
  }

  const api = { build: build, W: W, H: H, BALL_R: BALL_R };
  root.PinballTable = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
