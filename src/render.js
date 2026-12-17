/* Pip's Woodland Pinball - table artwork (static layer cached on an offscreen canvas). */
(function (root) {
  'use strict';

  function star(ctx, x, y, r, points, rot) {
    points = points || 5;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 === 0 ? r : r * 0.45;
      const a = (rot || -Math.PI / 2) + (i * Math.PI) / points;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function path(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  }

  function drawFox(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // tail
    ctx.fillStyle = '#e8762b';
    ctx.beginPath();
    ctx.moveTo(30, 30);
    ctx.bezierCurveTo(90, 40, 110, -10, 80, -40);
    ctx.bezierCurveTo(90, -10, 70, 10, 30, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3dc';
    ctx.beginPath(); ctx.ellipse(84, -34, 12, 14, 0.6, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = '#f08a34';
    ctx.beginPath(); ctx.ellipse(0, 22, 42, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3dc';
    ctx.beginPath(); ctx.ellipse(-4, 30, 24, 20, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#3a2418';
    ctx.beginPath(); ctx.ellipse(-22, 50, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20, 50, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f08a34';
    ctx.beginPath();
    ctx.moveTo(-44, -34); ctx.lineTo(-34, -72); ctx.lineTo(-12, -48);
    ctx.lineTo(14, -48); ctx.lineTo(36, -72); ctx.lineTo(44, -32);
    ctx.quadraticCurveTo(40, 0, 0, 8);
    ctx.quadraticCurveTo(-40, 0, -44, -34);
    ctx.closePath(); ctx.fill();
    // ears inner
    ctx.fillStyle = '#4a2a1c';
    ctx.beginPath(); ctx.moveTo(-38, -40); ctx.lineTo(-33, -64); ctx.lineTo(-19, -48); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(38, -40); ctx.lineTo(33, -64); ctx.lineTo(19, -48); ctx.closePath(); ctx.fill();
    // cheeks / muzzle
    ctx.fillStyle = '#fff3dc';
    ctx.beginPath(); ctx.moveTo(-42, -20); ctx.quadraticCurveTo(-20, -6, 0, 6); ctx.quadraticCurveTo(-30, 8, -42, -20); ctx.fill();
    ctx.beginPath(); ctx.moveTo(42, -20); ctx.quadraticCurveTo(20, -6, 0, 6); ctx.quadraticCurveTo(30, 8, 42, -20); ctx.fill();
    // eyes
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath(); ctx.ellipse(-17, -26, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -26, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-15, -28, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -28, 2, 0, Math.PI * 2); ctx.fill();
    // nose
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath(); ctx.ellipse(0, 2, 5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    // smile
    ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 4, 6, 0.3, Math.PI - 0.3); ctx.stroke();
    // paws holding star
    ctx.fillStyle = '#3a2418';
    ctx.beginPath(); ctx.ellipse(-12, 22, 7, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, 22, 7, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawTree(ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#4a2f1d'; ctx.fillRect(-4, 0, 8, 22);
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -60 + i * 18); ctx.lineTo(26 - i * 3, -22 + i * 14); ctx.lineTo(-26 + i * 3, -22 + i * 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawStatic(ctx, T) {
    const W = T.W, H = T.H;
    // playfield base: twilight forest
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d3b4a');
    g.addColorStop(0.25, '#173a2e');
    g.addColorStop(1, '#0e261d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stars in the sky band
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * 330;
      const r = 0.6 + rnd() * 1.6;
      ctx.globalAlpha = 0.35 + rnd() * 0.6;
      ctx.fillStyle = rnd() > 0.8 ? '#ffd98a' : '#fff7e0';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // distant moon glow
    const mg = ctx.createRadialGradient(470, 300, 4, 470, 300, 60);
    mg.addColorStop(0, 'rgba(255, 226, 160, 0.55)');
    mg.addColorStop(1, 'rgba(255, 226, 160, 0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(470, 300, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(470, 300, 16, 0, Math.PI * 2); ctx.fill();

    // hills
    ctx.fillStyle = 'rgba(20, 60, 44, 0.9)';
    ctx.beginPath(); ctx.moveTo(0, 330); ctx.quadraticCurveTo(140, 270, 300, 320); ctx.quadraticCurveTo(440, 360, 620, 300); ctx.lineTo(620, 420); ctx.lineTo(0, 420); ctx.fill();

    // trees
    drawTree(ctx, 118, 560, 0.9, '#143d2c');
    drawTree(ctx, 470, 600, 0.8, '#143d2c');
    drawTree(ctx, 110, 330, 0.55, '#1a4a35');
    drawTree(ctx, 440, 250, 0.5, '#1a4a35');
    drawTree(ctx, 382, 560, 0.6, '#123826');

    // Pip the fox in the centre, chasing the lost star
    const glow = ctx.createRadialGradient(287, 560, 10, 287, 560, 130);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.35)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(287, 560, 130, 0, Math.PI * 2); ctx.fill();
    drawFox(ctx, 262, 575, 1.05);
    // glowing star above Pip's head
    ctx.save();
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffe08a';
    star(ctx, 262, 470, 22);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff6d6'; star(ctx, 257, 465, 8); ctx.fill();

    // little mushrooms & fireflies decoration
    [[150, 520], [420, 470], [130, 470]].forEach(function (p) {
      ctx.fillStyle = '#f4e3c1'; ctx.fillRect(p[0] - 3, p[1], 6, 12);
      ctx.fillStyle = '#d9483b'; ctx.beginPath(); ctx.arc(p[0], p[1], 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0] - 3, p[1] - 4, 2, 0, Math.PI * 2); ctx.fill();
    });
    for (let i = 0; i < 26; i++) {
      const x = 100 + rnd() * 380, y = 440 + rnd() * 330;
      ctx.fillStyle = 'rgba(220, 255, 140, ' + (0.25 + rnd() * 0.5) + ')';
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    // labels
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 214, 130, 0.85)';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.fillText("PIP'S WOODLAND", 287, 640);
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255, 240, 200, 0.6)';
    ctx.fillText('★  PINBALL  ★', 287, 658);

    // shooter lane shading
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(T.shooterLeft, 250, T.shooterRight - T.shooterLeft, 700);

    // rails
    T.outlines.forEach(function (o) {
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      path(ctx, o.pts);
      if (o.style === 'rail') {
        ctx.strokeStyle = '#0a0f0c'; ctx.lineWidth = 14; ctx.stroke();
        const lg = ctx.createLinearGradient(0, 0, W, 0);
        lg.addColorStop(0, '#c9a25a'); lg.addColorStop(0.5, '#f3dc9a'); lg.addColorStop(1, '#b98a3e');
        ctx.strokeStyle = lg; ctx.lineWidth = 9; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      } else if (o.style === 'slingbody') {
        ctx.fillStyle = '#6b3f22'; ctx.fill();
        ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 3; ctx.stroke();
      } else if (o.style === 'divider') {
        ctx.strokeStyle = '#d9b46a'; ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.strokeStyle = '#0b1410'; ctx.lineWidth = 11; ctx.stroke();
        ctx.strokeStyle = '#caa45e'; ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();
    });

    // plunger floor
    ctx.fillStyle = '#caa45e'; ctx.fillRect(T.shooterLeft, 934, T.shooterRight - T.shooterLeft, 6);

    // posts
    T.posts.forEach(function (p) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2);
      ctx.fillStyle = p.kind === 'rubber' ? '#e8e0d0' : '#d8d8d8'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 1, p.x, p.y, p.r);
      if (p.kind === 'rubber') { pg.addColorStop(0, '#ff8a6a'); pg.addColorStop(1, '#a3261a'); }
      else { pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#7d858c'); }
      ctx.fillStyle = pg; ctx.fill();
    });

    // lane arrows under rollovers
    ctx.fillStyle = 'rgba(255, 220, 150, 0.35)';
    T.lanes.forEach(function (l) {
      ctx.beginPath(); ctx.moveTo(l.cx, 250); ctx.lineTo(l.cx - 9, 266); ctx.lineTo(l.cx + 9, 266); ctx.closePath(); ctx.fill();
    });

    // inlane / outlane labels
    ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255,230,180,0.55)';
    ctx.save(); ctx.translate(78, 670); ctx.rotate(-Math.PI / 2); ctx.fillText('INLANE', 0, 0); ctx.restore();
    ctx.save(); ctx.translate(506, 670); ctx.rotate(-Math.PI / 2); ctx.fillText('INLANE', 0, 0); ctx.restore();
  }

  function buildStaticLayer(T, scale) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(T.W * scale); c.height = Math.ceil(T.H * scale);
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    drawStatic(ctx, T);
    return c;
  }

  // ---------- dynamic feature drawing ----------
  function drawBumper(ctx, b, t) {
    const flash = b.flash;
    ctx.save();
    ctx.translate(b.x, b.y);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + b.x);
    ctx.shadowColor = b.kind === 'mushroom' ? '#ff6b5a' : b.kind === 'acorn' ? '#ffbe55' : '#c77dff';
    ctx.shadowBlur = 12 + pulse * 8 + flash * 30;
    // base ring
    ctx.beginPath(); ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2a1a10'; ctx.fill();
    ctx.shadowBlur = 0;
    const s = 1 + flash * 0.12;
    ctx.scale(s, s);
    if (b.kind === 'mushroom') {
      ctx.fillStyle = '#f6e7c8'; ctx.fillRect(-8, -2, 16, 22);
      ctx.beginPath(); ctx.arc(0, -2, 24, Math.PI, 0); ctx.fillStyle = flash > 0.1 ? '#ff9a88' : '#d9382c'; ctx.fill();
      ctx.fillStyle = '#fff4e0';
      [[-11, -10, 4], [6, -14, 5], [13, -5, 3], [-3, -6, 3]].forEach(function (d) { ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2); ctx.fill(); });
    } else if (b.kind === 'acorn') {
      ctx.fillStyle = flash > 0.1 ? '#f0c27a' : '#c98a45';
      ctx.beginPath(); ctx.moveTo(-17, -4); ctx.quadraticCurveTo(-16, 24, 0, 26); ctx.quadraticCurveTo(16, 24, 17, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4422';
      ctx.beginPath(); ctx.ellipse(0, -7, 23, 13, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-2.5, -26, 5, 8);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      for (let i = -18; i <= 18; i += 6) { ctx.beginPath(); ctx.moveTo(i, -7); ctx.lineTo(i * 0.6, -18 + Math.abs(i) * 0.2); ctx.stroke(); }
    } else {
      const cols = [[-9, 2], [9, 2], [0, -8], [0, 12], [-14, -8], [14, -8]];
      cols.forEach(function (c, i) {
        ctx.beginPath(); ctx.arc(c[0], c[1], 10, 0, Math.PI * 2);
        ctx.fillStyle = flash > 0.1 ? '#e0b0ff' : (i % 2 ? '#7b2cbf' : '#9d4edd'); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(c[0] - 3, c[1] - 3, 2.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#4caf50';
      ctx.beginPath(); ctx.ellipse(4, -20, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawTargets(ctx, T) {
    T.targets.forEach(function (tg) {
      ctx.save();
      if (tg.down) {
        ctx.fillStyle = 'rgba(255, 220, 140, 0.18)';
        ctx.fillRect(tg.x - 3, tg.y1, 6, tg.y2 - tg.y1);
      } else {
        ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 14 + tg.flash * 24;
        const g = ctx.createLinearGradient(tg.x - 6, 0, tg.x + 6, 0);
        g.addColorStop(0, '#ffb703'); g.addColorStop(0.5, '#fff3b0'); g.addColorStop(1, '#fb8500');
        ctx.fillStyle = g;
        ctx.fillRect(tg.x - 6, tg.y1, 12, tg.y2 - tg.y1);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#b85c00';
        star(ctx, tg.x, (tg.y1 + tg.y2) / 2, 5.5); ctx.fill();
      }
      ctx.restore();
    });
    // bank label
    ctx.save();
    ctx.translate(512, 448); ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 225, 150, 0.7)';
    ctx.fillText('LOST STAR', 0, 0);
    ctx.restore();
  }

  function drawLanes(ctx, T, t) {
    T.lanes.forEach(function (l) {
      const cx = l.cx, cy = l.y;
      ctx.save();
      if (l.lit) {
        ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 20;
        ctx.fillStyle = '#ffd166';
      } else {
        ctx.fillStyle = 'rgba(255, 220, 150, 0.18)';
      }
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - 13, cy - 15, 26, 30, 6); else ctx.rect(cx - 13, cy - 15, 26, 30);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = l.lit ? '#5a3200' : 'rgba(255, 235, 190, 0.75)';
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(l.letter, cx, cy + 1);
      ctx.restore();
    });
  }

  function drawRolloverWires(ctx, T) {
    T.rollovers.forEach(function (r) {
      ctx.save();
      ctx.strokeStyle = r.flash > 0 ? '#ffe08a' : 'rgba(230,230,230,0.55)';
      ctx.lineWidth = 2;
      const cx = (r.x1 + r.x2) / 2;
      ctx.beginPath(); ctx.moveTo(cx, r.y - 12); ctx.lineTo(cx, r.y + 12); ctx.stroke();
      ctx.restore();
    });
  }

  function drawSpinner(ctx, sp) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    // glow when spinning
    if (Math.abs(sp.omega) > 1) {
      ctx.shadowColor = '#b5ff6b'; ctx.shadowBlur = 16;
    }
    ctx.rotate(sp.angle);
    // leaf spinner: two leaves
    for (let k = 0; k < 2; k++) {
      ctx.rotate(Math.PI * k);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(12, -16, 0, -24);
      ctx.quadraticCurveTo(-12, -16, 0, 0);
      ctx.fillStyle = k ? '#8bc34a' : '#aed581';
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fillStyle = '#f3dc9a'; ctx.fill();
    ctx.restore();
    // axle marks
    ctx.fillStyle = 'rgba(255,230,170,0.5)';
    ctx.font = 'bold 9px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(sp.x, sp.y - 40); ctx.rotate(-Math.PI / 2); ctx.fillText('ORBIT', 0, 0); ctx.restore();
  }

  function drawSlingFlash(ctx, sl) {
    if (sl.flash <= 0) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 230, 140,' + sl.flash + ')';
    ctx.lineWidth = 10;
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.moveTo(sl.face[0][0], sl.face[0][1]); ctx.lineTo(sl.face[1][0], sl.face[1][1]); ctx.stroke();
    ctx.restore();
  }

  function drawGate(ctx, g) {
    ctx.save();
    ctx.strokeStyle = '#f7f7f7'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(g.x1, g.y1); ctx.lineTo(g.x2, g.y2); ctx.stroke();
    ctx.restore();
  }

  function drawFlipper(ctx, f, enabled) {
    ctx.save();
    ctx.translate(f.px, f.py);
    ctx.rotate(f.angle);
    const L = f.length;
    ctx.beginPath();
    ctx.arc(0, 0, f.rBase, Math.PI / 2, -Math.PI / 2);
    ctx.lineTo(L, -f.rTip);
    ctx.arc(L, 0, f.rTip, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -f.rBase, 0, f.rBase);
    if (enabled) { g.addColorStop(0, '#ffb35c'); g.addColorStop(0.5, '#ff8c2a'); g.addColorStop(1, '#c8530c'); }
    else { g.addColorStop(0, '#999'); g.addColorStop(1, '#555'); }
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fillStyle = '#f0f0f0'; ctx.fill();
    ctx.restore();
  }

  function drawPlunger(ctx, T, pull, ballWaiting) {
    const x = T.plunger.x;
    const top = 926 + pull * 26;
    ctx.save();
    // spring
    ctx.strokeStyle = '#cfd6dc'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    const y0 = top + 6, y1 = 972;
    const coils = 7;
    ctx.moveTo(x, y0);
    for (let i = 0; i <= coils * 2; i++) {
      const yy = y0 + (y1 - y0) * (i / (coils * 2));
      ctx.lineTo(x + (i % 2 === 0 ? -7 : 7), yy);
    }
    ctx.stroke();
    // rod & knob
    ctx.fillStyle = '#b3201a';
    ctx.fillRect(x - 4, y1, 8, 12);
    ctx.beginPath(); ctx.arc(x, 980 - 2, 9, 0, Math.PI); ctx.fillStyle = '#e23b2f'; ctx.fill();
    // tip
    ctx.fillStyle = '#444'; ctx.fillRect(x - 9, top, 18, 7);
    ctx.restore();
  }

  function drawBall(ctx, b) {
    // trail
    const tr = b.trail;
    for (let i = 0; i < tr.length; i += 2) {
      const a = (i / tr.length) * 0.28;
      ctx.fillStyle = 'rgba(220, 240, 255,' + a + ')';
      ctx.beginPath(); ctx.arc(tr[i], tr[i + 1], b.r * (0.5 + 0.5 * i / tr.length), 0, Math.PI * 2); ctx.fill();
    }
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 4, b.r, b.r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.45, b.r * 0.1, b.x, b.y, b.r * 1.05);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, '#e6ecf1');
    g.addColorStop(0.6, '#9aa5ae');
    g.addColorStop(0.9, '#4d565e');
    g.addColorStop(1, '#2b3136');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(b.x - b.r * 0.38, b.y - b.r * 0.42, b.r * 0.22, b.r * 0.14, -0.7, 0, Math.PI * 2); ctx.fill();
  }

  root.PinballArt = {
    buildStaticLayer: buildStaticLayer, drawBumper: drawBumper, drawTargets: drawTargets, drawLanes: drawLanes,
    drawSpinner: drawSpinner, drawSlingFlash: drawSlingFlash, drawGate: drawGate, drawFlipper: drawFlipper,
    drawPlunger: drawPlunger, drawBall: drawBall, drawRolloverWires: drawRolloverWires, star: star
  };
})(typeof window !== 'undefined' ? window : globalThis);
