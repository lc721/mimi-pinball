/* Pip's Woodland Pinball - 2D rigid-body pinball physics (fixed timestep, sub-stepped).
 * Works in the browser (window.PinballPhysics) and in Node (module.exports) for testing. */
(function (root) {
  'use strict';

  const STEP = 1 / 60;          // fixed frame step
  const SUBSTEPS = 12;          // sub-steps per frame
  const MAX_SPEED = 5200;       // safety clamp (units/s)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  class World {
    constructor(opts) {
      opts = opts || {};
      this.gravity = opts.gravity || 1150;   // along-table gravity (units/s^2)
      this.friction = opts.friction || 0.10; // rolling friction (1/s)
      this.segments = [];   // static walls / guides
      this.circles = [];    // static posts & bumpers
      this.flippers = [];
      this.balls = [];
      this.time = 0;
      this.onEvent = null;
    }

    addSegment(s) {
      s.r = s.r == null ? 4 : s.r;
      s.restitution = s.restitution == null ? 0.42 : s.restitution;
      s.friction = s.friction == null ? 0.04 : s.friction;
      s.enabled = s.enabled !== false;
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      s.len2 = dx * dx + dy * dy;
      s.len = Math.sqrt(s.len2);
      this.segments.push(s);
      return s;
    }
    addCircle(c) {
      c.restitution = c.restitution == null ? 0.5 : c.restitution;
      c.enabled = c.enabled !== false;
      this.circles.push(c);
      return c;
    }
    addFlipper(f) { this.flippers.push(f); return f; }
    addBall(b) {
      b.r = b.r || 11;
      b.vx = b.vx || 0; b.vy = b.vy || 0;
      b.active = b.active !== false;
      b.trail = [];
      this.balls.push(b);
      return b;
    }

    emit(type, data) {
      if (this.onEvent) this.onEvent(type, data);
    }

    /** Advance one 60Hz frame with SUBSTEPS sub-steps. */
    step() {
      const h = STEP / SUBSTEPS;
      for (let i = 0; i < SUBSTEPS; i++) {
        this.time += h;
        for (const f of this.flippers) f.integrate(h);
        for (const b of this.balls) if (b.active) this.integrateBall(b, h);
      }
      for (const b of this.balls) {
        if (!b.active) continue;
        b.trail.push(b.x, b.y);
        if (b.trail.length > 16) b.trail.splice(0, 2);
      }
    }

    integrateBall(b, h) {
      b.vy += this.gravity * h;
      const damp = Math.max(0, 1 - this.friction * h);
      b.vx *= damp; b.vy *= damp;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
      b.px = b.x; b.py = b.y;
      b.x += b.vx * h;
      b.y += b.vy * h;

      for (let iter = 0; iter < 3; iter++) {
        for (const s of this.segments) if (s.enabled) this.collideSegment(b, s);
        for (const c of this.circles) if (c.enabled) this.collideCircle(b, c);
        for (const f of this.flippers) this.collideFlipper(b, f, h);
      }
    }

    /** Resolve a contact: (nx,ny) points from surface toward ball, (sx,sy) surface velocity. */
    resolve(b, nx, ny, pen, sx, sy, restitution, friction) {
      b.x += nx * pen;
      b.y += ny * pen;
      const rvx = b.vx - sx, rvy = b.vy - sy;
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) return 0;
      const impact = -vn;
      // very soft contacts don't bounce (lets the ball rest / be cradled)
      const e = impact < 40 ? 0 : restitution;
      const j = -(1 + e) * vn;
      b.vx += j * nx;
      b.vy += j * ny;
      // tangential friction
      const tx = -ny, ty = nx;
      const vt = (b.vx - sx) * tx + (b.vy - sy) * ty;
      const maxF = friction * j;
      const jt = clamp(-vt, -maxF, maxF);
      b.vx += jt * tx;
      b.vy += jt * ty;
      return impact;
    }

    collideSegment(b, s) {
      let t = s.len2 > 0 ? ((b.x - s.x1) * (s.x2 - s.x1) + (b.y - s.y1) * (s.y2 - s.y1)) / s.len2 : 0;
      t = clamp(t, 0, 1);
      const cx = s.x1 + t * (s.x2 - s.x1), cy = s.y1 + t * (s.y2 - s.y1);
      const dx = b.x - cx, dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      const rr = b.r + s.r;
      if (d >= rr) return;
      let nx, ny;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; }
      else { nx = -(s.y2 - s.y1) / (s.len || 1); ny = (s.x2 - s.x1) / (s.len || 1); }

      if (s.oneWay) {
        // One-way gate: a ball travelling in the allowed direction passes through untouched.
        if (b.vx * s.oneWay.x + b.vy * s.oneWay.y > 1) return;
        // otherwise it behaves like a solid wall (only if approaching from the play side)
      }
      const impact = this.resolve(b, nx, ny, rr - d, 0, 0, s.restitution, s.friction);
      if (impact > 25) this.emit('wall', { ball: b, obj: s, impact: impact, x: cx, y: cy });
      if (s.onHit) s.onHit(b, impact, cx, cy);
    }

    collideCircle(b, c) {
      const dx = b.x - c.x, dy = b.y - c.y;
      const d = Math.hypot(dx, dy);
      const rr = b.r + c.r;
      if (d >= rr) return;
      const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
      const impact = this.resolve(b, nx, ny, rr - d, 0, 0, c.restitution, 0.03);
      if (c.onHit) c.onHit(b, impact, c.x + nx * c.r, c.y + ny * c.r);
      else if (impact > 25) this.emit('wall', { ball: b, obj: c, impact: impact });
    }

    collideFlipper(b, f, h) {
      const tx = f.px + Math.cos(f.angle) * f.length;
      const ty = f.py + Math.sin(f.angle) * f.length;
      const dxs = tx - f.px, dys = ty - f.py;
      const l2 = dxs * dxs + dys * dys;
      let t = ((b.x - f.px) * dxs + (b.y - f.py) * dys) / l2;
      t = clamp(t, 0, 1);
      const cx = f.px + t * dxs, cy = f.py + t * dys;
      const dx = b.x - cx, dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      const fr = f.rBase + (f.rTip - f.rBase) * t;
      const rr = b.r + fr;
      if (d >= rr) return;
      const nx = d > 1e-6 ? dx / d : -Math.sin(f.angle);
      const ny = d > 1e-6 ? dy / d : Math.cos(f.angle);
      // surface velocity at the contact point: v = omega x r
      const rx = cx - f.px, ry = cy - f.py;
      const svx = -f.omega * ry, svy = f.omega * rx;
      const moving = Math.abs(f.omega) > 2;
      const rest = moving ? 0.5 : 0.22;
      const impact = this.resolve(b, nx, ny, rr - d, svx, svy, rest, 0.25);
      if (impact > 30) this.emit('flipper', { ball: b, obj: f, impact: impact, moving: moving });
    }
  }

  /** Rotating flipper: tapered capsule from pivot to tip. */
  class Flipper {
    constructor(o) {
      this.px = o.px; this.py = o.py;
      this.length = o.length || 72;
      this.rBase = o.rBase || 12;
      this.rTip = o.rTip || 7.5;
      this.rest = o.rest;
      this.active = o.active;
      this.angle = o.rest;
      this.omega = 0;
      this.up = false;
      this.side = o.side;
      this.upSpeed = o.upSpeed || 32;     // rad/s while energised
      this.downSpeed = o.downSpeed || 16; // rad/s return
    }
    get tipX() { return this.px + Math.cos(this.angle) * this.length; }
    get tipY() { return this.py + Math.sin(this.angle) * this.length; }
    integrate(h) {
      const target = this.up ? this.active : this.rest;
      const diff = target - this.angle;
      const prev = this.angle;
      if (Math.abs(diff) < 1e-5) { this.angle = target; this.omega = 0; return; }
      const speed = this.up ? this.upSpeed : this.downSpeed;
      const maxMove = speed * h;
      const move = clamp(diff, -maxMove, maxMove);
      this.angle += move;
      this.omega = (this.angle - prev) / h;
    }
  }

  const api = { World: World, Flipper: Flipper, STEP: STEP, SUBSTEPS: SUBSTEPS, clamp: clamp };
  root.PinballPhysics = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
