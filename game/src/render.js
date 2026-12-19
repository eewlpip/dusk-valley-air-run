// render.js: software-3D chase view. Sky, snow peaks, a checkerboard valley
// floor with river and road, pine forest, farmsteads, glowing rings, the
// lit runway — all projected by hand onto Canvas 2D, far to near.
'use strict';

FG.Render = (function () {
  var W = FG.W, H = FG.H, F = FG.FOCAL, CY = 318;   // CY = eye-level screen y
  var cam = { x: 0, y: 160, z: -34 };

  function project(wx, wy, wz) {
    var dz = wz - cam.z;
    if (dz < 3) return null;
    return { x: W / 2 + (wx - cam.x) * F / dz, y: CY - (wy - cam.y) * F / dz,
             dz: dz, s: F / dz };
  }
  function fog(ctx, dz, max) {
    var a = FG.clamp((dz - 900) / 3400, 0, 1) * (max || 0.82);
    if (a > 0.01) { ctx.fillStyle = 'rgba(138,90,99,' + a.toFixed(3) + ')'; return true; }
    return false;
  }

  function sky(ctx, time) {
    var P = FG.PAL;
    var g = ctx.createLinearGradient(0, 0, 0, CY + 60);
    g.addColorStop(0, P.skyTop); g.addColorStop(0.45, P.skyMid);
    g.addColorStop(0.8, P.skyLow); g.addColorStop(1, P.skyGlow);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, CY + 60);
    // Early stars fading into the dusk.
    for (var i = 0; i < 130; i++) {
      var sx = FG.hash(i * 3) * W, sy = FG.hash(i * 7) * 190;
      ctx.fillStyle = 'rgba(255,244,220,' + (0.75 - sy / 260).toFixed(2) + ')';
      ctx.fillRect(sx, sy, FG.hash(i) > 0.85 ? 2.4 : 1.4, 1.4);
    }
    // Low sun, left of the valley mouth, with a warm halo.
    var sunX = W * 0.24 - cam.x * 0.05, sunY = CY - 66;
    var halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 300);
    halo.addColorStop(0, 'rgba(255,217,138,0.95)');
    halo.addColorStop(0.18, 'rgba(255,179,92,0.55)');
    halo.addColorStop(1, 'rgba(255,140,70,0)');
    ctx.fillStyle = halo; ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
    ctx.fillStyle = P.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    mountains(ctx, 0.012, 118, P.mtnFar, false, 11);
    mountains(ctx, 0.03, 168, P.mtnNear, true, 47);
  }

  function mountains(ctx, parallax, height, color, snow, seed) {
    var off = -cam.x * parallax - (cam.z * parallax * 0.4 % 240);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-260, CY + 4);
    var peaks = [];
    for (var x = -260; x <= W + 260; x += 120) {
      var h = height * (0.45 + FG.hash(seed + Math.round((x - off) / 120)) * 0.75);
      peaks.push({ x: x + off % 120, y: CY + 4 - h, h: h });
      ctx.lineTo(x + off % 120, CY + 4 - h);
      ctx.lineTo(x + 60 + off % 120, CY + 4 - h * 0.42);
    }
    ctx.lineTo(W + 260, CY + 4); ctx.closePath(); ctx.fill();
    if (snow) {
      ctx.fillStyle = FG.PAL.snow;
      for (var i = 0; i < peaks.length; i++) {
        var p = peaks[i]; if (p.h < height * 0.82) continue;
        ctx.beginPath();
        ctx.moveTo(p.x - 21, p.y + 30); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 21, p.y + 30);
        ctx.lineTo(p.x + 8, p.y + 22); ctx.lineTo(p.x, p.y + 31); ctx.lineTo(p.x - 9, p.y + 21);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  // Valley floor: perspective strips of field chequers, river and road woven
  // through, everything melting into dusk haze with distance.
  function ground(ctx) {
    var P = FG.PAL, fields = [P.fieldA, P.fieldB, P.fieldC, P.fieldD];
    var rows = [], d = 12;
    while (d < 5600) { rows.push(d); d *= 1.145; }
    for (var i = rows.length - 2; i >= 0; i--) {
      var zNear = cam.z + rows[i], zFar = cam.z + rows[i + 1];
      var segW = 230, x0 = Math.floor((cam.x - 2100) / segW) * segW;
      for (var x = x0; x < cam.x + 2100; x += segW) {
        var a = project(x, 0, zNear), b = project(x + segW, 0, zNear);
        var c = project(x + segW, 0, zFar), e = project(x, 0, zFar);
        if (!a || !b || !c || !e) continue;
        var cellZ = Math.floor(zNear / 300);
        var pick = Math.floor(FG.hash(Math.round(x / segW) * 19 + cellZ * 131) * 4);
        // Hillside tint far from the centreline.
        ctx.fillStyle = Math.abs(x - cam.x) > 1250 ? '#43543c' : fields[pick];
        quad(ctx, a, b, c, e);
        if (fog(ctx, rows[i + 1])) quad(ctx, a, b, c, e);
      }
      ribbon(ctx, FG.World.riverX, 19, zNear, zFar, P.river, rows[i]);
      ribbon(ctx, FG.World.riverX, 9, zNear, zFar, P.riverHi, rows[i], 0.35);
      ribbon(ctx, FG.World.roadX, 8, zNear, zFar, P.road, rows[i]);
    }
  }
  function ribbon(ctx, centerFn, halfW, zNear, zFar, color, dist, alpha) {
    var a = project(centerFn(zNear) - halfW, 0, zNear), b = project(centerFn(zNear) + halfW, 0, zNear);
    var c = project(centerFn(zFar) + halfW, 0, zFar), e = project(centerFn(zFar) - halfW, 0, zFar);
    if (!a || !b || !c || !e) return;
    ctx.save(); if (alpha) ctx.globalAlpha = alpha;
    ctx.fillStyle = color; quad(ctx, a, b, c, e);
    if (fog(ctx, dist)) quad(ctx, a, b, c, e);
    ctx.restore();
  }
  function quad(ctx, a, b, c, e) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y); ctx.lineTo(e.x, e.y); ctx.closePath(); ctx.fill();
  }

  function runway(ctx, time) {
    var R = FG.RUNWAY;
    if (cam.z > R.z1 + 200 || cam.z + 5600 < R.z0) return;
    var P = FG.PAL;
    // Approach light gantry row leading to the threshold.
    for (var az = R.z0 - 420; az < R.z0; az += 60) {
      var ap = project(0, 0, az); if (!ap) continue;
      ctx.save(); ctx.shadowColor = '#cfe8ff'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath(); ctx.arc(ap.x, ap.y, FG.clamp(3.2 * ap.s, 1.6, 6.5), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Asphalt in strips so centreline dashes and threshold bars sit in perspective.
    for (var z = R.z0; z < R.z1; z += 65) {
      var a = project(-R.halfWidth, 0, z), b = project(R.halfWidth, 0, z);
      var c = project(R.halfWidth, 0, z + 65), e = project(-R.halfWidth, 0, z + 65);
      if (!a || !b || !c || !e) continue;
      ctx.fillStyle = '#33363e'; quad(ctx, a, b, c, e);
      if (fog(ctx, z - cam.z, 0.7)) quad(ctx, a, b, c, e);
      // Edge lines + edge lights.
      line(ctx, project(-R.halfWidth + 1.6, 0, z), project(-R.halfWidth + 1.6, 0, z + 65), '#e8e2d2', 0.5);
      line(ctx, project(R.halfWidth - 1.6, 0, z), project(R.halfWidth - 1.6, 0, z + 65), '#e8e2d2', 0.5);
      edgeLight(ctx, -R.halfWidth - 2, z); edgeLight(ctx, R.halfWidth + 2, z);
      // Centreline dashes.
      if (Math.floor((z - R.z0) / 65) % 2 === 0) {
        var d1 = project(-0.9, 0, z + 8), d2 = project(0.9, 0, z + 8);
        var d3 = project(0.9, 0, z + 46), d4 = project(-0.9, 0, z + 46);
        if (d1 && d2 && d3 && d4) { ctx.fillStyle = '#f5efdc'; quad(ctx, d1, d2, d3, d4); }
      }
      // Touchdown zone bars near the threshold.
      var rel = z - R.z0;
      if (rel >= 130 && rel < 420 && Math.floor(rel / 65) % 2 === 0) {
        [-13, 13].forEach(function (bx) {
          var p1 = project(bx - 2.4, 0, z + 6), p2 = project(bx + 2.4, 0, z + 6);
          var p3 = project(bx + 2.4, 0, z + 52), p4 = project(bx - 2.4, 0, z + 52);
          if (p1 && p2 && p3 && p4) { ctx.fillStyle = '#f5efdc'; quad(ctx, p1, p2, p3, p4); }
        });
      }
    }
    // Threshold piano keys.
    for (var k = -3; k <= 3; k++) {
      if (k === 0) continue;
      var t1 = project(k * 6.4 - 1.8, 0, R.z0 + 14), t2 = project(k * 6.4 + 1.8, 0, R.z0 + 14);
      var t3 = project(k * 6.4 + 1.8, 0, R.z0 + 74), t4 = project(k * 6.4 - 1.8, 0, R.z0 + 74);
      if (t1 && t2 && t3 && t4) { ctx.fillStyle = '#f5efdc'; quad(ctx, t1, t2, t3, t4); }
    }
    // PAPI glidepath lights, left of the touchdown zone.
    var papi = project(-R.halfWidth - 12, 0, R.z0 + 260);
    if (papi && papi.dz < 2600) {
      for (var pi = 0; pi < 4; pi++) {
        var onPath = cam.y / Math.max(1, (R.z0 + 260) - cam.z);
        ctx.save();
        ctx.shadowColor = pi < 2 ? '#ffffff' : '#ff4d4d'; ctx.shadowBlur = 10;
        ctx.fillStyle = (onPath > 0.052 ? pi < 3 : pi < 2) ? '#ffffff' : '#ff4d4d';
        ctx.beginPath();
        ctx.arc(papi.x + pi * Math.max(5, 7 * papi.s), papi.y, Math.max(2, 3.4 * papi.s), 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
    }
    void P; void time;
  }
  function line(ctx, a, b, color, wMeters) {
    if (!a || !b) return;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, wMeters * a.s);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function edgeLight(ctx, x, z) {
    var p = project(x, 0, z); if (!p || p.dz > 3200) return;
    ctx.save(); ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 9;
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(p.x, p.y, FG.clamp(2.6 * p.s, 1.3, 5.5), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function pines(ctx) {
    var trees = FG.World.treesIn(cam.z + 20, cam.z + 3400);
    trees.sort(function (a, b) { return b.z - a.z; });
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i], base = project(t.x, 0, t.z);
      if (!base || base.x < -80 || base.x > W + 80) continue;
      var hPx = t.h * base.s; if (hPx < 3) continue;
      var wPx = hPx * 0.34;
      ctx.fillStyle = FG.PAL.trunk;
      ctx.fillRect(base.x - wPx * 0.07, base.y - hPx * 0.16, wPx * 0.14, hPx * 0.16);
      for (var layer = 0; layer < 3; layer++) {
        var ly = base.y - hPx * (0.12 + layer * 0.27);
        var lw = wPx * (1 - layer * 0.26), lh = hPx * 0.42;
        ctx.fillStyle = layer === 2 ? FG.PAL.pineHi : FG.PAL.pine;
        ctx.beginPath();
        ctx.moveTo(base.x - lw / 2, ly); ctx.lineTo(base.x, ly - lh);
        ctx.lineTo(base.x + lw / 2, ly); ctx.closePath(); ctx.fill();
      }
      if (fog(ctx, base.dz, 0.75)) {
        ctx.beginPath();
        ctx.moveTo(base.x - wPx / 2, base.y); ctx.lineTo(base.x, base.y - hPx);
        ctx.lineTo(base.x + wPx / 2, base.y); ctx.closePath(); ctx.fill();
      }
    }
  }

  function farms(ctx) {
    var list = FG.World.farmsIn(cam.z, cam.z + 3800);
    for (var i = 0; i < list.length; i++) {
      var f = list[i], base = project(f.x, 0, f.z);
      if (!base || base.x < -160 || base.x > W + 160) continue;
      var w = 34 * base.s, h = 13 * base.s;
      ctx.fillStyle = '#7a4a38'; ctx.fillRect(base.x - w / 2, base.y - h, w, h);
      ctx.fillStyle = '#4c3226';
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.58, base.y - h); ctx.lineTo(base.x, base.y - h * 1.75);
      ctx.lineTo(base.x + w * 0.58, base.y - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      for (var win = 0; win < 3; win++)
        ctx.fillRect(base.x - w * 0.34 + win * w * 0.28, base.y - h * 0.62, w * 0.13, h * 0.3);
      // Silo beside the barn.
      ctx.fillStyle = '#9aa0a8';
      ctx.fillRect(base.x + w * 0.58, base.y - h * 1.9, w * 0.22, h * 1.9);
      ctx.beginPath(); ctx.arc(base.x + w * 0.69, base.y - h * 1.9, w * 0.11, Math.PI, 0); ctx.fill();
    }
  }

  function rings(ctx, state, time) {
    var P = FG.PAL;
    // Dotted guide path from the plane toward the next ring.
    var next = state.rings[state.nextRing];
    if (next && state.mode === 'fly') {
      ctx.fillStyle = 'rgba(125,240,200,0.5)';
      for (var g = 1; g <= 7; g++) {
        var t = g / 8;
        var gp = project(FG.lerp(state.plane.x, next.x, t),
                         FG.lerp(state.plane.y, next.y, t),
                         FG.lerp(state.plane.z, next.z, t));
        if (gp) { ctx.beginPath(); ctx.arc(gp.x, gp.y, 2.6, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    var sorted = state.rings.slice().sort(function (a, b) { return b.z - a.z; });
    for (var i = 0; i < sorted.length; i++) {
      var r = sorted[i];
      if (r.z < cam.z + 16) continue;
      var c = project(r.x, r.y, r.z); if (!c || c.dz > 4200) continue;
      var rad = r.r * c.s; if (rad < 2.5) continue;
      var isNext = r.index === state.nextRing;
      var color = r.passed ? 'rgba(160,170,160,0.35)' : (isNext ? P.ringNext : P.ring);
      ctx.save();
      if (!r.passed) { ctx.shadowColor = color; ctx.shadowBlur = isNext ? 30 : 18; }
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, rad * 0.085);
      ctx.beginPath(); ctx.arc(c.x, c.y, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = r.passed ? 'rgba(200,205,200,0.25)' : P.ringHi;
      ctx.lineWidth = Math.max(1, rad * 0.03);
      ctx.beginPath(); ctx.arc(c.x, c.y, rad * 0.93, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      // Rotating sparkle markers around the rim.
      if (!r.passed && rad > 16) {
        ctx.fillStyle = P.ringHi;
        for (var m = 0; m < 8; m++) {
          var a = time * 0.9 + m * Math.PI / 4;
          ctx.beginPath();
          ctx.arc(c.x + Math.cos(a) * rad, c.y + Math.sin(a) * rad, Math.max(1.6, rad * 0.035), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (isNext && rad > 26) {
        ctx.fillStyle = 'rgba(245,238,221,0.95)';
        ctx.font = '700 ' + Math.round(FG.clamp(rad * 0.34, 15, 44)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(r.index + 1), c.x, c.y - rad - 20);
      }
    }
  }

  function clouds(ctx, time) {
    var list = FG.World.cloudsIn(cam.z, cam.z + 5200, time);
    list.sort(function (a, b) { return b.z - a.z; });
    for (var i = 0; i < list.length; i++) {
      var cl = list[i], c = project(cl.x, cl.y, cl.z);
      if (!c || c.x < -420 || c.x > W + 420) continue;
      var w = cl.w * c.s, h = w * 0.24;
      for (var puff = 0; puff < 5; puff++) {
        var px = c.x + (puff - 2) * w * 0.19;
        var py = c.y + Math.sin(cl.seed * 3 + puff * 1.7) * h * 0.22;
        var pr = w * (0.16 + FG.hash(cl.seed * 9 + puff) * 0.1);
        var grad = ctx.createRadialGradient(px, py - pr * 0.3, pr * 0.1, px, py, pr);
        grad.addColorStop(0, 'rgba(255,214,190,0.88)');
        grad.addColorStop(0.7, 'rgba(226,164,168,0.55)');
        grad.addColorStop(1, 'rgba(200,140,160,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.ellipse(px, py, pr * 1.5, pr * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function smokeAndShadow(ctx, p) {
    var sh = project(p.x, 0, p.z + 14);
    if (sh) {
      var a = FG.clamp(0.42 - p.y * 0.0011, 0.05, 0.42);
      ctx.fillStyle = 'rgba(20,26,18,' + a.toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, 9 * sh.s, 2.2 * sh.s, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (var i = 0; i < p.smoke.length; i++) {
      var s = p.smoke[i], sp = project(s.x, s.y, s.z);
      if (!sp) continue;
      var r = (0.55 + s.life * 1.7) * sp.s;
      ctx.fillStyle = 'rgba(245,238,228,' + (0.16 * (1 - s.life / 1.6)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Full scene. Camera trails the plane with lag so banking swings the world.
  function scene(ctx, state, time, dt) {
    var p = state.plane;
    cam.x = FG.smooth(cam.x, p.x * 0.88, 3.4, dt);
    cam.y = FG.smooth(cam.y, p.y + 5.2, 3.4, dt);
    cam.z = p.z - 34;
    if (state.snapCam) { cam.x = p.x * 0.88; cam.y = p.y + 5.2; state.snapCam = false; }
    sky(ctx, time);
    ground(ctx);
    runway(ctx, time);
    farms(ctx);
    pines(ctx);
    rings(ctx, state, time);
    smokeAndShadow(ctx, p);
    // The hero: big in frame, low-centre, rolling with the bank.
    var anchorX = W / 2 + (p.x - cam.x) * 7.5;
    var anchorY = CY + 118 - p.pitch * 64 + Math.sin(time * 7.3) * 1.6;
    if (state.mode === 'title') { anchorY -= 214; anchorX -= 362; }  // hero flies beside the title
    FG.Aircraft.draw(ctx, p, anchorX, anchorY, 1.42, time);
    clouds(ctx, time);
    // Warm vignette to seat the dusk mood.
    var v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(20,10,30,0)'); v.addColorStop(1, 'rgba(20,10,30,0.34)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  return { scene: scene, project: project };
})();
