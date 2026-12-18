/* Pip's Woodland Pinball - game rules, input, HUD and main loop. */
(function () {
  'use strict';

  const PHYS = window.PinballPhysics;
  const TABLE = window.PinballTable;
  const ART = window.PinballArt;

  const BALLS_PER_GAME = 3;
  const BALL_SAVE_SECONDS = 6;
  const HS_KEY = 'pipsWoodlandPinball.highscores.v1';
  const NAME_KEY = 'pipsWoodlandPinball.names.v1';

  const canvas = document.getElementById('table');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);

  // Multi-touch tracking: maps pointerId -> 'left' | 'right' | 'launch'
  const activePointers = new Map();

  // ---------- storage helpers (safe on file://) ----------
  function loadJSON(key, fallback) {
    try { const v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  const audio = new window.ArcadeAudio();

  // ---------- world ----------
  const world = new PHYS.World({ gravity: 1150, friction: 0.10 });
  const game = {};
  const T = TABLE.build(world, game);

  let staticLayer = null;
  let viewScale = 1;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wrap = canvas.parentElement;
    const availH = wrap.clientHeight - 28;
    const availW = wrap.clientWidth - 28;
    const s = Math.max(0.2, Math.min(availW / T.W, availH / T.H));
    canvas.style.width = Math.floor(T.W * s) + 'px';
    canvas.style.height = Math.floor(T.H * s) + 'px';
    canvas.width = Math.floor(T.W * s * dpr);
    canvas.height = Math.floor(T.H * s * dpr);
    viewScale = s * dpr;
    staticLayer = ART.buildStaticLayer(T, Math.min(viewScale, 2));
  }
  window.addEventListener('resize', resize);

  // ---------- state ----------
  const S = {
    phase: 'attract',      // attract | ready | playing | drained | banner | over
    paused: false,
    players: 1,
    names: ['Mimi', 'Dad'],
    scores: [0, 0],
    current: 0,
    ball: 1,
    ballsPerGame: BALLS_PER_GAME,
    multiplier: 1,
    ballSave: 0,
    launched: false,
    plungerPull: 0,
    plungerHeld: false,
    tilt: false,
    nudges: [],
    shake: 0,
    stuckTimer: 0,
    message: '',
    messageTimer: 0,
    bannerTimer: 0,
    bannerText: '',
    bannerSub: '',
    particles: [],
    popups: [],
    time: 0,
    drainTimer: 0,
    leftHeld: false,
    rightHeld: false,
    newRecords: [],
    targetResetTimer: 0,
    ballsSaved: 0
  };
  const savedNames = loadJSON(NAME_KEY, null);
  if (savedNames && savedNames.length === 2) S.names = savedNames;

  const ball = world.addBall({ x: T.plungerHome.x, y: T.plungerHome.y, r: T.ballR });

  function inShooterLane(b) { return b.x > T.shooterLeft - 2; }

  function showMessage(text, secs) { S.message = text; S.messageTimer = secs || 1.6; }

  function addScore(base, x, y, label) {
    if (S.tilt || S.phase !== 'playing') return 0;
    const pts = Math.round(base * S.multiplier);
    S.scores[S.current] += pts;
    if (x != null) S.popups.push({ x: x, y: y, text: '+' + pts + (label ? ' ' + label : ''), life: 1.1, max: 1.1 });
    updateHUD();
    return pts;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (0.3 + Math.random() * 0.7) * (speed || 220);
      S.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.3, max: 0.8, color: color, r: 1.5 + Math.random() * 2.5 });
    }
  }

  // ---------- feature events from physics ----------
  game.onFeature = function (name, obj, b, impact) {
    if (S.phase !== 'playing' && S.phase !== 'ready') return;
    if (name === 'bumper') {
      if (impact < 5) return;
      obj.flash = 1;
      audio.bumper(T.bumpers.indexOf(obj));
      burst(b.x, b.y, obj.kind === 'berry' ? '#d9a3ff' : '#ffd166', 10, 260);
      addScore(250, obj.x, obj.y - 40);
    } else if (name === 'sling') {
      obj.flash = 1;
      audio.sling();
      burst((obj.face[0][0] + obj.face[1][0]) / 2, (obj.face[0][1] + obj.face[1][1]) / 2, '#fff1b8', 8, 220);
      addScore(50, b.x, b.y - 20);
    } else if (name === 'target') {
      if (obj.down) return;
      obj.down = true; obj.body.enabled = false; obj.flash = 1;
      audio.target();
      burst(obj.x - 10, (obj.y1 + obj.y2) / 2, '#ffe27a', 12, 240);
      addScore(250, obj.x - 30, (obj.y1 + obj.y2) / 2);
      if (T.targets.every((t) => t.down)) {
        const pts = addScore(2500, 400, 440, 'LOST STAR BONUS!');
        showMessage('★ LOST STAR BONUS! +' + pts + ' ★', 2.4);
        audio.fanfare();
        S.targetResetTimer = 1.2;
        burst(287, 470, '#fff3b0', 30, 360);
      }
    }
  };
  world.onEvent = function (type, d) {
    if (type === 'flipper' && d.moving) { /* sound handled on key press */ }
    if (type === 'wall' && d.impact > 500 && !d.obj.silent) audio.wall(d.impact);
  };

  // ---------- ball management ----------
  function placeBallInPlunger() {
    ball.x = T.plungerHome.x; ball.y = T.plungerHome.y;
    ball.vx = 0; ball.vy = 0; ball.trail = [];
    ball.active = true;
    S.launched = false;
    S.plungerPull = 0;
    S.phase = 'ready';
    S.stuckTimer = 0;
    showMessage('Hold SPACE to launch!', 2.5);
  }

  function launch(power) {
    if (S.phase !== 'ready') return;
    const v = 1750 + power * 1300;
    ball.vy = -v; ball.vx = 0;
    audio.plunger(power);
    S.plungerPull = 0;
  }

  function startGame() {
    S.names = [($('name1').value || 'Mimi').trim().slice(0, 10) || 'Mimi', ($('name2').value || 'Dad').trim().slice(0, 10) || 'Dad'];
    saveJSON(NAME_KEY, S.names);
    S.scores = [0, 0];
    S.current = 0;
    S.ball = 1;
    S.paused = false;
    S.newRecords = [];
    resetFeatures();
    audio.start();
    $('overlay').classList.add('hidden');
    beginTurn(true);
  }

  function resetFeatures() {
    S.multiplier = 1;
    T.lanes.forEach((l) => { l.lit = false; });
    T.targets.forEach((t) => { t.down = false; t.body.enabled = true; });
    S.tilt = false;
    S.nudges = [];
  }

  function beginTurn(first) {
    resetTurnState();
    placeBallInPlunger();
    if (S.players === 2 || !first) {
      S.phase = 'banner';
      S.bannerTimer = 2.0;
      S.bannerText = S.names[S.current] + "'s Turn";
      S.bannerSub = 'Ball ' + S.ball + ' of ' + BALLS_PER_GAME;
    }
    updateHUD();
  }
  function resetTurnState() {
    S.tilt = false; S.nudges = []; S.multiplier = 1;
    T.lanes.forEach((l) => { l.lit = false; });
    T.targets.forEach((t) => { t.down = false; t.body.enabled = true; });
  }

  function drainBall() {
    if (S.phase !== 'playing') return;
    if (S.ballSave > 0 && !S.tilt) {
      S.ballsSaved++;
      audio.ballSave();
      showMessage('🦊 FOX DEN BALL SAVE!', 2.2);
      placeBallInPlunger();
      return;
    }
    audio.drain();
    ball.active = false;
    S.phase = 'drained';
    S.drainTimer = 1.4;
    showMessage(S.tilt ? 'TILT! Ball lost' : 'Oh no! Ball lost', 1.4);
  }

  function nextTurn() {
    // advance to next player / ball
    if (S.players === 2 && S.current === 0) {
      S.current = 1;
    } else {
      S.current = 0;
      S.ball++;
    }
    if (S.ball > BALLS_PER_GAME) { gameOver(); return; }
    beginTurn(false);
  }

  function loadScores() { const a = loadJSON(HS_KEY, []); return Array.isArray(a) ? a : []; }

  function gameOver() {
    S.phase = 'over';
    ball.active = false;
    const list = loadScores();
    const entries = [];
    for (let i = 0; i < S.players; i++) entries.push({ name: S.names[i], score: S.scores[i], date: new Date().toLocaleDateString() });
    S.newRecords = [];
    entries.forEach(function (e) {
      const qualifies = list.length < 8 || e.score > list[list.length - 1].score;
      if (qualifies && e.score > 0) {
        e.isNew = true;
        list.push(e);
        S.newRecords.push(e);
      }
    });
    list.sort((a, b) => b.score - a.score);
    const top = list.slice(0, 8);
    saveJSON(HS_KEY, top.map((e) => ({ name: e.name, score: e.score, date: e.date })));
    renderLeaderboard(top);
    if (S.newRecords.length) audio.highScore(); else audio.fanfare();
    showGameOver();
  }

  // ---------- sensors ----------
  function crossedDown(b, y) { return b.py < y && b.y >= y; }

  function checkSensors(dt) {
    const b = ball;
    if (!b.active) return;
    // left playfield through arch gate?
    if (!S.launched && !inShooterLane(b) && b.y > 200) {
      S.launched = true;
      S.ballSave = BALL_SAVE_SECONDS;
      if (S.phase === 'ready') S.phase = 'playing';
      showMessage('Fox Den Ball Save: ' + BALL_SAVE_SECONDS + 's', 1.5);
    }
    if (S.phase === 'ready' && S.launched) S.phase = 'playing';

    // top rollover lanes
    T.lanes.forEach(function (l, i) {
      l.flash = Math.max(0, l.flash - dt * 2);
      if (b.x > l.x && b.x < l.x2 && b.y > 150 && b.y < 215 && !l.lit && !l.visited) {
        l.visited = true;
        l.lit = true; l.flash = 1;
        audio.rollover(i);
        addScore(500, l.cx, 240);
        if (T.lanes.every((q) => q.lit)) {
          S.multiplier = Math.min(5, S.multiplier + 1);
          audio.laneComplete();
          showMessage('P-I-P complete! Multiplier ' + S.multiplier + 'x', 2);
          setTimeout(function () { T.lanes.forEach((q) => { q.lit = false; }); }, 900);
          updateHUD();
        }
      }
      if (!(b.x > l.x && b.x < l.x2 && b.y > 140 && b.y < 225)) l.visited = false;
    });

    // inlanes / outlanes
    T.rollovers.forEach(function (r) {
      r.flash = Math.max(0, r.flash - dt * 3);
      if (r.kind === 'shooter') return;
      const inside = b.x > r.x1 && b.x < r.x2;
      if (inside && crossedDown(b, r.y)) {
        r.flash = 1;
        if (r.kind === 'inlane') { audio.rollover(2); addScore(100, b.x, r.y - 16); }
        else { audio.rollover(0); addScore(50, b.x, r.y - 16); }
      }
    });

    // spinner in left orbit
    const sp = T.spinner;
    const inz = b.x > sp.zone.x1 && b.x < sp.zone.x2 && b.y > sp.zone.y1 && b.y < sp.zone.y2;
    if (inz && !sp.inside) {
      sp.omega += (b.vy > 0 ? 1 : -1) * Math.min(40, Math.abs(b.vy) / 18 + 6);
      sp.inside = true;
    }
    if (!inz) sp.inside = false;
  }

  function updateSpinner(dt) {
    const sp = T.spinner;
    const prev = sp.angle;
    sp.angle += sp.omega * dt;
    sp.omega *= Math.max(0, 1 - 0.9 * dt);
    if (Math.abs(sp.omega) < 0.3) sp.omega = 0;
    // tick every half turn
    const ticks = Math.floor(Math.abs(sp.angle) / Math.PI) - Math.floor(Math.abs(prev) / Math.PI);
    if (ticks > 0 && Math.abs(sp.omega) > 0) {
      for (let i = 0; i < ticks; i++) { audio.spinner(); addScore(100, sp.x + 30, sp.y); }
    }
  }

  // ---------- nudge / tilt ----------
  function nudge() {
    if (S.phase !== 'playing' || S.tilt || S.paused) return;
    const now = S.time;
    S.nudges = S.nudges.filter((t) => now - t < 1.6);
    S.nudges.push(now);
    S.shake = 1;
    audio.nudge();
    if (S.nudges.length >= 3) {
      S.tilt = true;
      audio.tilt();
      showMessage('TILT!', 3);
      T.leftFlipper.up = false; T.rightFlipper.up = false;
      S.ballSave = 0;
      return;
    }
    ball.vy -= 160;
    ball.vx += (Math.random() - 0.5) * 260;
    showMessage(S.nudges.length === 2 ? 'Careful... TILT warning!' : 'Nudge!', 0.9);
  }

  // ---------- anti-stuck ----------
  function cradled() {
    const f = [T.leftFlipper, T.rightFlipper];
    for (const fl of f) {
      if (!fl.up) continue;
      const tx = fl.tipX, ty = fl.tipY;
      const dx = tx - fl.px, dy = ty - fl.py;
      let t = ((ball.x - fl.px) * dx + (ball.y - fl.py) * dy) / (dx * dx + dy * dy);
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(ball.x - (fl.px + t * dx), ball.y - (fl.py + t * dy));
      if (d < ball.r + 16 && ball.y < fl.py + 10) return true;
    }
    return false;
  }

  function antiStuck(dt) {
    if (S.phase !== 'playing' || !ball.active) { S.stuckTimer = 0; return; }
    if (inShooterLane(ball)) { S.stuckTimer = 0; return; }
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp < 22 && !cradled()) {
      S.stuckTimer += dt;
      if (S.stuckTimer > 2.5) {
        S.stuckTimer = 0;
        ball.vy -= 260 + Math.random() * 80;
        ball.vx += (ball.x < T.W / 2 ? 1 : -1) * (140 + Math.random() * 120);
        burst(ball.x, ball.y, '#d8ffb0', 8, 160);
      }
    } else S.stuckTimer = 0;
  }

  // ---------- update ----------
  function update(dt) {
    S.time += dt;
    if (S.messageTimer > 0) { S.messageTimer -= dt; if (S.messageTimer <= 0) S.message = ''; }
    S.shake = Math.max(0, S.shake - dt * 4);

    if (S.phase === 'banner') {
      S.bannerTimer -= dt;
      if (S.bannerTimer <= 0) { S.phase = 'ready'; }
    }

    // plunger charging
    if (S.phase === 'ready' && S.plungerHeld && !S.launched && ball.y > 800) {
      S.plungerPull = Math.min(1, S.plungerPull + dt * 1.1);
    }

    const flipEnabled = !S.tilt && (S.phase === 'playing' || S.phase === 'ready');
    T.leftFlipper.up = flipEnabled && S.leftHeld;
    T.rightFlipper.up = flipEnabled && S.rightHeld;

    if (S.phase === 'ready' || S.phase === 'playing' || S.phase === 'banner') {
      world.step();
    }

    if (S.phase === 'ready' && !S.launched && ball.y > 800 && inShooterLane(ball) === false) {
      // shouldn't happen
    }

    checkSensors(dt);
    updateSpinner(dt);

    // ball rolled back down the shooter lane (weak or bounced plunge): let the player plunge again
    if (S.phase === 'playing' && inShooterLane(ball) && ball.y > 860 && Math.hypot(ball.vx, ball.vy) < 40) {
      S.phase = 'ready';
      S.launched = false;
      S.ballSave = 0;
      showMessage('Try again! Hold SPACE to launch', 2);
    }

    if (S.phase === 'playing') {
      if (S.ballSave > 0) S.ballSave = Math.max(0, S.ballSave - dt);
      antiStuck(dt);
      if (ball.y > T.drainY) drainBall();
    }
    // weak plunge that falls back into shooter lane: allow relaunch
    if (S.phase === 'ready' && !S.launched && ball.vy > 0 && ball.y > 880 && inShooterLane(ball)) {
      // resting
    }

    if (S.phase === 'drained') {
      S.drainTimer -= dt;
      if (S.drainTimer <= 0) nextTurn();
    }

    if (S.targetResetTimer > 0) {
      S.targetResetTimer -= dt;
      if (S.targetResetTimer <= 0) T.targets.forEach((t) => { t.down = false; t.body.enabled = true; t.flash = 1; });
    }

    // visuals decay
    T.bumpers.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 3.5); });
    T.slingshots.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 4); });
    T.targets.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 3); });

    S.particles.forEach((p) => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.vx *= 0.98; });
    S.particles = S.particles.filter((p) => p.life > 0);
    S.popups.forEach((p) => { p.life -= dt; p.y -= 40 * dt; });
    S.popups = S.popups.filter((p) => p.life > 0);
  }

  // ---------- draw ----------
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * S.shake * viewScale, (Math.random() - 0.5) * 10 * S.shake * viewScale);
    ctx.scale(viewScale, viewScale);
    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, T.W, T.H);

    ART.drawLanes(ctx, T, S.time);
    ART.drawRolloverWires(ctx, T);
    T.bumpers.forEach((b) => ART.drawBumper(ctx, b, S.time));
    ART.drawTargets(ctx, T);
    ART.drawSpinner(ctx, T.spinner);
    T.slingshots.forEach((s) => ART.drawSlingFlash(ctx, s));
    ART.drawGate(ctx, T.gate);
    const flipEnabled = !S.tilt;
    ART.drawFlipper(ctx, T.leftFlipper, flipEnabled);
    ART.drawFlipper(ctx, T.rightFlipper, flipEnabled);
    ART.drawPlunger(ctx, T, S.plungerPull, S.phase === 'ready');

    // plunger power gauge
    if (S.phase === 'ready') {
      const gx = 612, gy = 640, gh = 200;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(gx - 5, gy - 4, 10, gh + 8);
      const p = S.plungerPull;
      const pg = ctx.createLinearGradient(0, gy + gh, 0, gy);
      pg.addColorStop(0, '#8bc34a'); pg.addColorStop(0.6, '#ffd166'); pg.addColorStop(1, '#ff5a36');
      ctx.fillStyle = pg; ctx.fillRect(gx - 3, gy + gh * (1 - p), 6, gh * p);
    }

    if (ball.active) ART.drawBall(ctx, ball);

    // particles
    S.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // popups
    ctx.textAlign = 'center';
    S.popups.forEach(function (p) {
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40, 20, 0, 0.8)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;

    // ball save indicator
    if (S.ballSave > 0 && S.phase === 'playing') {
      ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#b5ff8a';
      ctx.fillText('🦊 Ball Save ' + Math.ceil(S.ballSave), 287, 770);
    }

    // message
    if (S.message) {
      ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(S.message).width + 36;
      ctx.fillStyle = 'rgba(10, 20, 14, 0.78)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(287 - w / 2, 690, w, 42, 12); else ctx.rect(287 - w / 2, 690, w, 42);
      ctx.fill();
      ctx.fillStyle = S.tilt && S.message === 'TILT!' ? '#ff5a36' : '#ffe6a3';
      ctx.fillText(S.message, 287, 720);
    }

    // center overlays
    if (S.phase === 'banner') drawBanner(S.bannerText, S.bannerSub);
    if (S.paused) drawBanner('Paused', 'Press P to keep playing');
    if (S.tilt && S.phase === 'playing') {
      ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
      ctx.fillStyle = 'rgba(255, 70, 40, 0.85)';
      ctx.fillText('TILT', 287, 560);
    }
    ctx.restore();
  }

  function drawBanner(a, b) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 12, 0.72)';
    ctx.fillRect(0, 330, T.W, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 48px "Trebuchet MS", sans-serif';
    ctx.fillText(a, T.W / 2, 400);
    ctx.fillStyle = '#fff4dc';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText(b || '', T.W / 2, 445);
    ctx.restore();
  }

  // ---------- HUD / panels ----------
  function fmt(n) { return String(n).padStart(6, '0'); }
  function updateHUD() {
    // Desktop HUD
    $('score1').textContent = fmt(S.scores[0]);
    $('score2').textContent = fmt(S.scores[1]);
    $('p1name').textContent = S.names[0];
    $('p2name').textContent = S.names[1];
    $('p2box').style.display = S.players === 2 ? '' : 'none';
    $('p1box').classList.toggle('active', S.phase !== 'attract' && S.phase !== 'over' && S.current === 0);
    $('p2box').classList.toggle('active', S.phase !== 'attract' && S.phase !== 'over' && S.current === 1);
    $('ballNum').textContent = S.phase === 'attract' ? '-' : (Math.min(S.ball, BALLS_PER_GAME) + ' / ' + BALLS_PER_GAME);
    $('mult').textContent = S.multiplier + 'x';
    $('turnInfo').textContent = (S.phase === 'attract' || S.phase === 'over') ? '' : (S.players === 2 ? S.names[S.current] + "'s turn" : '');
    $('modeBtn').textContent = S.players === 2 ? '👥 2 Players' : '🧍 1 Player';
    $('mode1').classList.toggle('sel', S.players === 1);
    $('mode2').classList.toggle('sel', S.players === 2);
    $('name2wrap').style.display = S.players === 2 ? '' : 'none';
    $('muteBtn').textContent = audio.muted ? '🔇 Sound Off' : '🔊 Sound On';

    // Mobile HUD
    const mhudScore1 = $('mhud-score1');
    const mhudScore2 = $('mhud-score2');
    const mhudP1name = $('mhud-p1name');
    const mhudP2name = $('mhud-p2name');
    const mhudP1 = $('mhud-p1');
    const mhudP2 = $('mhud-p2');
    const mhudBall = $('mhud-ball');
    const mhudMult = $('mhud-mult');
    const mhudMode = $('mhud-mode');
    const mhudMute = $('mhud-mute');

    if (mhudScore1) mhudScore1.textContent = fmt(S.scores[0]);
    if (mhudScore2) mhudScore2.textContent = fmt(S.scores[1]);
    if (mhudP1name) mhudP1name.textContent = S.names[0];
    if (mhudP2name) mhudP2name.textContent = S.names[1];
    if (mhudP2) mhudP2.classList.toggle('hidden', S.players !== 2);
    if (mhudP1) {
      mhudP1.classList.toggle('active', S.phase !== 'attract' && S.phase !== 'over' && S.current === 0);
    }
    if (mhudP2) {
      mhudP2.classList.toggle('active', S.phase !== 'attract' && S.phase !== 'over' && S.current === 1);
    }
    if (mhudBall) mhudBall.textContent = S.phase === 'attract' ? 'Ball -' : 'Ball ' + Math.min(S.ball, BALLS_PER_GAME) + '/' + BALLS_PER_GAME;
    if (mhudMult) mhudMult.textContent = S.multiplier + 'x';
    if (mhudMode) mhudMode.textContent = S.players === 2 ? '👥' : '🧍';
    if (mhudMute) mhudMute.textContent = audio.muted ? '🔇' : '🔊';
  }

  function renderLeaderboard(list) {
    list = list || loadScores();
    const desktopOl = $('leaderboard');
    const mobileOl = $('mobileLeaderboard');

    [desktopOl, mobileOl].forEach(function (ol) {
      if (!ol) return;
      ol.innerHTML = '';
      if (!list.length) {
        const li = document.createElement('li');
        li.className = 'empty';
        li.textContent = 'No scores yet — be the first!';
        ol.appendChild(li);
        return;
      }
      list.forEach(function (e) {
        const li = document.createElement('li');
        if (e.isNew) li.className = 'new';
        const n = document.createElement('span');
        n.className = 'lb-name';
        n.textContent = e.name + (e.isNew ? ' ★' : '');
        const s = document.createElement('span');
        s.className = 'lb-score';
        s.textContent = e.score.toLocaleString();
        const d = document.createElement('span');
        d.className = 'lb-date';
        d.textContent = e.date || '';
        li.appendChild(n);
        li.appendChild(s);
        li.appendChild(d);
        ol.appendChild(li);
      });
    });
  }

  function showGameOver() {
    const ov = $('overlay');
    ov.classList.remove('hidden');
    $('startPanel').classList.add('hidden');
    const go = $('gameOverPanel');
    go.classList.remove('hidden');
    let title, sub;
    if (S.players === 2) {
      if (S.scores[0] > S.scores[1]) title = '🎉 ' + S.names[0] + ' wins! 🦊';
      else if (S.scores[1] > S.scores[0]) title = '🎉 ' + S.names[1] + ' wins! 🦊';
      else title = "It's a tie! 🤝";
      sub = S.names[0] + ': ' + S.scores[0].toLocaleString() + '   •   ' + S.names[1] + ': ' + S.scores[1].toLocaleString();
    } else {
      title = 'Game Over!';
      sub = S.names[0] + "'s score: " + S.scores[0].toLocaleString();
    }
    if (S.newRecords.length) sub += '  ★ NEW HIGH SCORE! ★';
    $('goTitle').textContent = title;
    $('goSub').textContent = sub;
  }

  function showStart() {
    S.phase = 'attract';
    ball.active = true;
    ball.x = T.plungerHome.x; ball.y = T.plungerHome.y; ball.vx = 0; ball.vy = 0;
    $('overlay').classList.remove('hidden');
    $('startPanel').classList.remove('hidden');
    $('gameOverPanel').classList.add('hidden');
    renderLeaderboard();
    updateHUD();
  }

  function setPlayers(n) { S.players = n; updateHUD(); }
  function toggleMute() { audio.setMuted(!audio.muted); updateHUD(); }

  // ---------- input ----------
  const LEFT_KEYS = ['ArrowLeft', 'KeyZ', 'KeyA'];
  const RIGHT_KEYS = ['ArrowRight', 'Slash', 'KeyD'];
  const LAUNCH_KEYS = ['Space', 'ArrowDown'];

  function keyId(e) { return e.code || e.key; }

  window.addEventListener('keydown', function (e) {
    audio.unlock();
    const code = keyId(e);
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT') { if (code === 'Enter') { e.target.blur(); startGame(); } return; }
    if (LEFT_KEYS.includes(code) || RIGHT_KEYS.includes(code) || LAUNCH_KEYS.includes(code) || code === 'ArrowUp' || code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (LEFT_KEYS.includes(code)) { if (!S.leftHeld && !S.tilt) audio.flipper(); S.leftHeld = true; }
    else if (RIGHT_KEYS.includes(code)) { if (!S.rightHeld && !S.tilt) audio.flipper(); S.rightHeld = true; }
    else if (LAUNCH_KEYS.includes(code)) {
      if (S.phase === 'attract' || S.phase === 'over') { startGame(); return; }
      if (S.phase === 'ready') S.plungerHeld = true;
    }
    else if (code === 'ArrowUp') nudge();
    else if (code === 'KeyP') { if (S.phase !== 'attract' && S.phase !== 'over') S.paused = !S.paused; }
    else if (code === 'KeyS') toggleMute();
    else if (code === 'KeyR') startGame();
    else if (code === 'Enter' && (S.phase === 'attract' || S.phase === 'over')) startGame();
  });
  window.addEventListener('keyup', function (e) {
    const code = keyId(e);
    if (LEFT_KEYS.includes(code)) { if (S.leftHeld) audio.flipperDown(); S.leftHeld = false; }
    else if (RIGHT_KEYS.includes(code)) { if (S.rightHeld) audio.flipperDown(); S.rightHeld = false; }
    else if (LAUNCH_KEYS.includes(code)) {
      if (S.plungerHeld) {
        S.plungerHeld = false;
        if (S.phase === 'ready') launch(Math.max(0.25, S.plungerPull));
        S.plungerPull = 0;
      }
    }
  });
  window.addEventListener('blur', function () { S.leftHeld = false; S.rightHeld = false; S.plungerHeld = false; releaseAllPointers(); });

  // ---------- Multi-touch support for mobile ----------
  function updateFlippersFromPointers() {
    let leftActive = false, rightActive = false;
    for (const role of activePointers.values()) {
      if (role === 'left') leftActive = true;
      else if (role === 'right') rightActive = true;
    }
    if (leftActive !== S.leftHeld) {
      if (leftActive && !S.tilt) audio.flipper();
      else if (!leftActive && S.leftHeld) audio.flipperDown();
      S.leftHeld = leftActive;
    }
    if (rightActive !== S.rightHeld) {
      if (rightActive && !S.tilt) audio.flipper();
      else if (!rightActive && S.rightHeld) audio.flipperDown();
      S.rightHeld = rightActive;
    }
  }

  function releaseAllPointers() {
    activePointers.clear();
    updateFlippersFromPointers();
    if (S.plungerHeld) {
      S.plungerHeld = false;
      S.plungerPull = 0;
    }
    updateLaunchButtonState();
  }

  function updateLaunchButtonState() {
    const launchBtn = $('mLaunch');
    if (launchBtn) {
      launchBtn.classList.toggle('active', S.plungerHeld);
      launchBtn.classList.toggle('charging', S.plungerHeld && S.plungerPull > 0);
    }
  }

  function handlePointerStart(e, role) {
    e.preventDefault();
    audio.unlock();
    const id = e.pointerId;
    activePointers.set(id, role);
    if (role === 'left' || role === 'right') {
      updateFlippersFromPointers();
    } else if (role === 'launch') {
      if (S.phase === 'attract' || S.phase === 'over') {
        startGame();
        activePointers.delete(id);
        return;
      }
      if (S.phase === 'ready') {
        S.plungerHeld = true;
        updateLaunchButtonState();
      }
    }
  }

  function handlePointerEnd(e, role) {
    e.preventDefault();
    const id = e.pointerId;
    const wasRole = activePointers.get(id);
    activePointers.delete(id);
    if (wasRole === 'left' || wasRole === 'right') {
      updateFlippersFromPointers();
    } else if (wasRole === 'launch') {
      if (S.plungerHeld) {
        S.plungerHeld = false;
        if (S.phase === 'ready') launch(Math.max(0.25, S.plungerPull));
        S.plungerPull = 0;
        updateLaunchButtonState();
      }
    }
  }

  // Bind multi-touch controls for an element
  function bindMultiTouch(el, role) {
    if (!el) return;
    el.addEventListener('pointerdown', function (e) { handlePointerStart(e, role); }, { passive: false });
    el.addEventListener('pointerup', function (e) { handlePointerEnd(e, role); }, { passive: false });
    el.addEventListener('pointercancel', function (e) { handlePointerEnd(e, role); }, { passive: false });
    el.addEventListener('pointerleave', function (e) { handlePointerEnd(e, role); }, { passive: false });
    el.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  }

  // Desktop on-screen buttons (original)
  function bindHold(id, on, off) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); audio.unlock(); on(); });
    el.addEventListener('pointerup', function (e) { e.preventDefault(); off(); });
    el.addEventListener('pointerleave', off);
    el.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  }
  bindHold('btnLeft', function () { S.leftHeld = true; audio.flipper(); }, function () { if (S.leftHeld) audio.flipperDown(); S.leftHeld = false; });
  bindHold('btnRight', function () { S.rightHeld = true; audio.flipper(); }, function () { if (S.rightHeld) audio.flipperDown(); S.rightHeld = false; });
  bindHold('btnLaunch', function () { if (S.phase === 'attract' || S.phase === 'over') { startGame(); return; } if (S.phase === 'ready') S.plungerHeld = true; },
    function () { if (S.plungerHeld) { S.plungerHeld = false; if (S.phase === 'ready') launch(Math.max(0.25, S.plungerPull)); S.plungerPull = 0; } });

  // Mobile touch controls
  bindMultiTouch($('mFlipLeft'), 'left');
  bindMultiTouch($('mFlipRight'), 'right');
  bindMultiTouch($('mLaunch'), 'launch');
  bindMultiTouch($('touchLeft'), 'left');
  bindMultiTouch($('touchRight'), 'right');

  // Mobile nudge button
  if ($('mNudge')) {
    $('mNudge').addEventListener('pointerdown', function (e) {
      e.preventDefault();
      audio.unlock();
      nudge();
    }, { passive: false });
    $('mNudge').addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  }

  // Mobile HUD buttons
  if ($('mhud-mode')) {
    $('mhud-mode').addEventListener('click', function () { setPlayers(S.players === 1 ? 2 : 1); });
  }
  if ($('mhud-mute')) {
    $('mhud-mute').addEventListener('click', toggleMute);
  }
  if ($('mhud-menu')) {
    $('mhud-menu').addEventListener('click', function () {
      const drawer = $('mobileDrawer');
      if (drawer) drawer.classList.remove('drawer-hidden');
    });
  }
  if ($('drawerClose')) {
    $('drawerClose').addEventListener('click', function () {
      const drawer = $('mobileDrawer');
      if (drawer) drawer.classList.add('drawer-hidden');
    });
  }
  if ($('drawer-start')) {
    $('drawer-start').addEventListener('click', function () {
      const drawer = $('mobileDrawer');
      if (drawer) drawer.classList.add('drawer-hidden');
      startGame();
    });
  }
  if ($('drawer-restart')) {
    $('drawer-restart').addEventListener('click', function () {
      const drawer = $('mobileDrawer');
      if (drawer) drawer.classList.add('drawer-hidden');
      startGame();
    });
  }

  // Prevent default touch behaviors on critical elements
  ['mFlipLeft', 'mFlipRight', 'mLaunch', 'mNudge', 'touchLeft', 'touchRight'].forEach(function (id) {
    const el = $(id);
    if (el) {
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
  });

  // Also unlock audio on any touch/pointer event on the document
  document.addEventListener('touchstart', function () { audio.unlock(); }, { passive: true, once: true });
  document.addEventListener('pointerdown', function () { audio.unlock(); }, { passive: true, once: true });

  $('startBtn').addEventListener('click', startGame);
  $('playAgainBtn').addEventListener('click', startGame);
  $('restartBtn').addEventListener('click', startGame);
  $('menuBtn').addEventListener('click', showStart);
  $('modeBtn').addEventListener('click', function () { setPlayers(S.players === 1 ? 2 : 1); });
  $('mode1').addEventListener('click', function () { setPlayers(1); });
  $('mode2').addEventListener('click', function () { setPlayers(2); });
  $('muteBtn').addEventListener('click', toggleMute);
  $('name1').value = S.names[0];
  $('name2').value = S.names[1];

  // ---------- loop (fixed timestep) ----------
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1; // clamp after tab switches
    if (!S.paused) {
      acc += dt;
      let n = 0;
      while (acc >= PHYS.STEP && n < 6) { update(PHYS.STEP); acc -= PHYS.STEP; n++; }
      if (n === 6) acc = 0;
    }
    draw();
    updateHUDThrottled();
    requestAnimationFrame(frame);
  }
  let hudTick = 0;
  function updateHUDThrottled() { if ((hudTick++ % 10) === 0) updateHUD(); }

  resize();
  showStart();
  requestAnimationFrame(frame);

  // debug / testing hook
  window.PipPinball = {
    S: S, T: T, world: world, ball: ball,
    startGame: startGame, launch: launch, update: update,
    loadScores: loadScores,
    stepFrames: function (n) { for (let i = 0; i < n; i++) update(PHYS.STEP); }
  };
})();
