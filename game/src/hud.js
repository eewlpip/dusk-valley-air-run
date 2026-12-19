// hud.js: glass-cockpit overlay — speed/altitude tapes, compass strip,
// flight-path marker, plus the lit instrument panel across the bottom:
// airspeed and altimeter dials, attitude ball, heading card, throttle and
// fuel bars, warning lamps. Also title / pause / debrief screens.
'use strict';

FG.Hud = (function () {
  var W = FG.W, H = FG.H, P = FG.PAL;
  var FONT = 'system-ui, "Segoe UI", sans-serif';

  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT;
    ctx.fillText(s, x, y);
  }
  function panelBox(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---- tapes & compass -------------------------------------------------
  function tape(ctx, x, value, step, label, unit, dangerBelow, pxPer) {
    var cy = 330, h = 300;
    ctx.fillStyle = 'rgba(10,14,22,0.52)';
    panelBox(ctx, x - 38, cy - h / 2, 76, h, 10); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 38, cy - h / 2 + 4, 76, h - 8); ctx.clip();
    pxPer = pxPer || 1.55;
    var first = Math.floor((value - h / 2 / pxPer) / step) * step;
    for (var v = first; v < value + h / 2 / pxPer + step; v += step) {
      if (v < 0) continue;
      var y = cy + (value - v) * pxPer;
      ctx.strokeStyle = (dangerBelow !== null && v < dangerBelow) ? P.red : P.hudDim;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x - 14, y); ctx.stroke();
      text(ctx, String(v), x + 26, y, 15, P.hud, 'right');
    }
    ctx.restore();
    // Current-value window with pointer.
    ctx.fillStyle = '#0d2b1e'; panelBox(ctx, x - 40, cy - 21, 80, 42, 7); ctx.fill();
    ctx.strokeStyle = P.hud; ctx.lineWidth = 2; panelBox(ctx, x - 40, cy - 21, 80, 42, 7); ctx.stroke();
    text(ctx, FG.fmt(value, 3), x, cy - 4, 25, '#eafff2', 'center', 800);
    text(ctx, unit, x, cy + 13, 11, P.hudDim, 'center');
    text(ctx, label, x, cy - h / 2 - 18, 14, P.hud, 'center', 700);
  }

  function compassStrip(ctx, heading) {
    var cx = W / 2, y = 44, w = 520;
    ctx.fillStyle = 'rgba(10,14,22,0.52)';
    panelBox(ctx, cx - w / 2, y - 24, w, 48, 10); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 4, y - 24, w - 8, 48); ctx.clip();
    var pxPerDeg = 4.4;
    for (var d = -70; d <= 70; d += 5) {
      var hdg = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
      var x = cx + (((hdg - heading + 540) % 360) - 180) * pxPerDeg;
      if (x < cx - w / 2 || x > cx + w / 2) continue;
      var major = hdg % 30 === 0;
      ctx.strokeStyle = P.hudDim; ctx.lineWidth = major ? 2.4 : 1.4;
      ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x, y - (major ? 6 : 12)); ctx.stroke();
      if (major) {
        var lbl = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W'
          : String(hdg / 10);
        text(ctx, lbl, x, y + 10, 16, hdg === 0 ? P.amber : P.hud, 'center', 700);
      }
    }
    ctx.restore();
    ctx.fillStyle = P.amber;
    ctx.beginPath(); ctx.moveTo(cx - 9, y - 30); ctx.lineTo(cx + 9, y - 30);
    ctx.lineTo(cx, y - 17); ctx.closePath(); ctx.fill();
    text(ctx, FG.fmt(heading === 0 ? 360 : heading, 3) + '°', cx, y + 40, 17, '#eafff2', 'center', 800);
  }

  function flightPathMarker(ctx, p) {
    var x = W / 2 + Math.sin(p.bank) * 26;
    var y = 330 - p.pitch * 150 - p.vy * 1.1;
    ctx.strokeStyle = P.hud; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 34, y); ctx.lineTo(x - 15, y);
    ctx.moveTo(x + 15, y); ctx.lineTo(x + 34, y);
    ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 24); ctx.stroke();
    ctx.fillStyle = P.hud; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  // ---- instrument panel --------------------------------------------------
  function gauge(ctx, cx, cy, r, label, value, min, max, ticks, fmtFn, redFrom) {
    ctx.fillStyle = '#141824';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    var a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    for (var i = 0; i <= ticks; i++) {
      var v = min + (max - min) * i / ticks;
      var a = a0 + (a1 - a0) * i / ticks;
      var inner = r - (i % 2 === 0 ? 15 : 10);
      ctx.strokeStyle = (redFrom !== null && v >= redFrom) ? P.red : '#cfd8e6';
      ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.stroke();
      if (i % 2 === 0)
        text(ctx, fmtFn(v), cx + Math.cos(a) * (r - 27), cy + Math.sin(a) * (r - 27),
             11.5, '#e8eef8', 'center', 700);
    }
    var t = FG.clamp((value - min) / (max - min), 0, 1);
    var na = a0 + (a1 - a0) * t;
    ctx.strokeStyle = P.amber; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * 10, cy - Math.sin(na) * 10);
    ctx.lineTo(cx + Math.cos(na) * (r - 12), cy + Math.sin(na) * (r - 12)); ctx.stroke();
    ctx.fillStyle = '#e8eef8';
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, cx, cy + r * 0.52, 12, '#9fb2cc', 'center', 700);
  }

  function attitude(ctx, cx, cy, r, p) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(-p.bank);
    var pitchPx = p.pitch * 90;
    ctx.fillStyle = '#3d6ea8'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
    ctx.lineWidth = 1.6;
    [-30, -15, 15, 30].forEach(function (deg) {
      var y = pitchPx - deg * 1.5, w = deg % 30 === 0 ? 26 : 15;
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
    });
    ctx.restore();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    // Fixed aircraft symbol + bank pointer.
    ctx.strokeStyle = P.amber; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 11, cy); ctx.lineTo(cx - 11, cy + 7);
    ctx.moveTo(cx + 34, cy); ctx.lineTo(cx + 11, cy); ctx.lineTo(cx + 11, cy + 7);
    ctx.stroke();
    ctx.fillStyle = P.amber;
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
    var ba = -Math.PI / 2 + p.bank;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ba) * (r - 4), cy + Math.sin(ba) * (r - 4));
    ctx.lineTo(cx + Math.cos(ba + 0.12) * (r - 15), cy + Math.sin(ba + 0.12) * (r - 15));
    ctx.lineTo(cx + Math.cos(ba - 0.12) * (r - 15), cy + Math.sin(ba - 0.12) * (r - 15));
    ctx.closePath(); ctx.fill();
    text(ctx, 'ATTITUDE', cx, cy + r + 13, 11, '#9fb2cc', 'center', 700);
  }

  function bar(ctx, x, y, w, h, frac, color, label, valueText) {
    ctx.fillStyle = '#141824'; panelBox(ctx, x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; panelBox(ctx, x, y, w, h, 5); ctx.stroke();
    var fw = FG.clamp(frac, 0, 1) * (w - 6);
    if (fw > 2) { ctx.fillStyle = color; panelBox(ctx, x + 3, y + 3, fw, h - 6, 3); ctx.fill(); }
    text(ctx, label, x, y - 12, 12, '#9fb2cc', 'left', 700);
    text(ctx, valueText, x + w, y - 12, 12, '#e8eef8', 'right', 700);
  }

  function lamp(ctx, x, y, label, on, color) {
    ctx.save();
    if (on) { ctx.shadowColor = color; ctx.shadowBlur = 16; }
    ctx.fillStyle = on ? color : '#232838';
    panelBox(ctx, x, y, 86, 30, 6); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; panelBox(ctx, x, y, 86, 30, 6); ctx.stroke();
    text(ctx, label, x + 43, y + 16, 14, on ? '#1a1206' : '#5c6a84', 'center', 800);
  }

  function panel(ctx, state, time) {
    var p = state.plane, top = H - 148;
    var g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, 'rgba(22,26,40,0.92)'); g.addColorStop(1, 'rgba(10,12,20,0.97)');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, 148);
    ctx.fillStyle = P.amber; ctx.fillRect(0, top, W, 3);
    var cy = top + 68, r = 56;
    gauge(ctx, 128, cy, r, 'KNOTS', p.speed * 1.944, 0, 180, 18,
          function (v) { return String(v); }, 160);
    attitude(ctx, 300, cy, r, p);
    gauge(ctx, 472, cy, r, 'ALT ×100 FT', p.y * 3.281 / 100, 0, 24, 12,
          function (v) { return String(v); }, null);
    // Heading card (rotating compass rose).
    var hx = 628;
    ctx.fillStyle = '#141824'; ctx.beginPath(); ctx.arc(hx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx, cy, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    for (var d = 0; d < 360; d += 15) {
      var a = (d - p.heading) * Math.PI / 180 - Math.PI / 2;
      var major = d % 90 === 0;
      ctx.strokeStyle = '#cfd8e6'; ctx.lineWidth = major ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * (r - (major ? 16 : 10)), cy + Math.sin(a) * (r - (major ? 16 : 10)));
      ctx.lineTo(hx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.stroke();
      if (major)
        text(ctx, d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : 'W',
             hx + Math.cos(a) * (r - 28), cy + Math.sin(a) * (r - 28), 15,
             d === 0 ? P.amber : '#e8eef8', 'center', 800);
    }
    ctx.fillStyle = P.amber;
    ctx.beginPath(); ctx.moveTo(hx - 7, cy - r + 2); ctx.lineTo(hx + 7, cy - r + 2);
    ctx.lineTo(hx, cy - r + 14); ctx.closePath(); ctx.fill();
    text(ctx, FG.fmt(p.heading === 0 ? 360 : p.heading, 3) + '°', hx, cy + 4, 19, '#eafff2', 'center', 800);
    text(ctx, 'HEADING', hx, cy + r * 0.52, 12, '#9fb2cc', 'center', 700);
    // Vertical speed mini-gauge.
    gauge(ctx, 782, cy, 44, 'V/S', FG.clamp(p.vy * 196.85, -2000, 2000), -2000, 2000, 8,
          function (v) { return String(Math.abs(v) / 1000); }, null);
    // Throttle / fuel / lamps on the right.
    bar(ctx, 872, top + 44, 168, 20, p.throttle, P.amber, 'THROTTLE',
        Math.round(p.throttle * 100) + '%');
    bar(ctx, 872, top + 96, 168, 20, p.fuel / 100,
        p.fuel < 18 ? P.red : '#7dd87d', 'FUEL', Math.round(p.fuel) + '%');
    var blink = Math.sin(time * 9) > -0.2;
    lamp(ctx, 1072, top + 30, 'STALL', p.stalled && blink, P.red);
    lamp(ctx, 1072, top + 72, 'LOW FUEL', p.fuel < 18 && blink, P.amber);
    lamp(ctx, 1072, top + 114, state.muted ? 'MUTED' : 'SOUND', state.muted, '#7db8d8');
  }

  // ---- top corners / banner ---------------------------------------------
  function corners(ctx, state) {
    var m = state.mission;
    ctx.fillStyle = 'rgba(10,14,22,0.52)';
    panelBox(ctx, 22, 22, 252, 74, 10); ctx.fill();
    text(ctx, m.name, 40, 46, 21, P.ink, 'left', 800);
    var sub = m.rings > 0
      ? 'Rings ' + state.ringsDone + ' / ' + m.rings + '   Combo ×' + Math.max(1, state.combo)
      : 'Land on runway 36';
    text(ctx, sub, 40, 74, 16, P.hud, 'left', 600);
    ctx.fillStyle = 'rgba(10,14,22,0.52)';
    panelBox(ctx, W - 274, 22, 252, 74, 10); ctx.fill();
    text(ctx, 'SCORE ' + state.score, W - 40, 46, 23, P.amber, 'right', 800);
    var right = state.timeLeft > 0
      ? 'Time ' + Math.floor(state.timeLeft / 60) + ':' + FG.fmt(state.timeLeft % 60, 2)
      : (state.nextRing < state.rings.length
          ? 'Next ring ' + Math.max(0, Math.round(state.rings[state.nextRing].z - state.plane.z)) + ' m'
          : 'Runway ' + Math.max(0, Math.round(FG.RUNWAY.z0 - state.plane.z)) + ' m');
    text(ctx, right, W - 40, 74, 16, P.hud, 'right', 600);
  }

  function banner(ctx, state, time) {
    if (!state.banner || time > state.banner.until) return;
    var left = state.banner.until - time;
    var a = FG.clamp(left / 0.45, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    text(ctx, state.banner.text, W / 2, 168, 54, P.ringHi, 'center', 900);
    if (state.banner.sub) text(ctx, state.banner.sub, W / 2, 208, 22, P.hud, 'center', 700);
    ctx.restore();
  }

  function hud(ctx, state, time) {
    var p = state.plane;
    tape(ctx, 84, p.speed * 1.944, 10, 'SPEED', 'KNOTS', 55);
    tape(ctx, W - 84, p.y * 3.281, 100, 'ALTITUDE', 'FEET', null, 0.52);
    compassStrip(ctx, p.heading);
    flightPathMarker(ctx, p);
    corners(ctx, state);
    banner(ctx, state, time);
    panel(ctx, state, time);
    if (p.stalled && Math.sin(time * 9) > -0.3)
      text(ctx, '⚠ STALL — NOSE DOWN, ADD POWER', W / 2, 252, 26, P.red, 'center', 900);
  }

  // ---- screens ------------------------------------------------------------
  function title(ctx, state, time) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(16,12,34,0.30)'); grad.addColorStop(1, 'rgba(16,12,34,0.62)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    text(ctx, 'DUSK VALLEY', W / 2, 108, 84, P.ink, 'center', 900);
    text(ctx, 'A I R   R U N', W / 2, 172, 44, P.amber, 'center', 900);
    text(ctx, 'Thread the golden rings over the valley, then grease the landing on runway 36.',
         W / 2, 214, 19, '#e8ddc8', 'center', 600);
    // Mission cards.
    state.cardRects = [];
    for (var i = 0; i < FG.MISSIONS.length; i++) {
      var m = FG.MISSIONS[i];
      var x = W / 2 - 480 + i * 330, y = 262, w = 300, h = 158;
      var sel = state.selected === i;
      ctx.fillStyle = sel ? 'rgba(255,179,92,0.92)' : 'rgba(14,18,30,0.78)';
      panelBox(ctx, x, y, w, h, 16); ctx.fill();
      ctx.strokeStyle = sel ? P.ringHi : P.panelEdge; ctx.lineWidth = sel ? 4 : 2;
      panelBox(ctx, x, y, w, h, 16); ctx.stroke();
      text(ctx, String(m.id), x + 34, y + 42, 40, sel ? '#3a2208' : P.amber, 'center', 900);
      text(ctx, m.name, x + 66, y + 42, 27, sel ? '#241503' : P.ink, 'left', 900);
      wrapText(ctx, m.sub, x + 26, y + 84, w - 52, 21, sel ? '#4a2f0c' : '#cfd8e6');
      text(ctx, i === 0 ? '12 rings · relaxed' : i === 1 ? '10 rings · 2:30 clock' : 'scored touchdown',
           x + 26, y + h - 26, 15, sel ? '#6b4510' : P.hudDim, 'left', 700);
      state.cardRects.push({ x: x, y: y, w: w, h: h, index: i });
    }
    text(ctx, 'Click a mission or press 1–3, then ENTER to take off',
         W / 2, 466, 21, '#eafff2', 'center', 800);
    var lines = [
      'Arrows / mouse — pitch & roll      W S or wheel — throttle      SPACE — speed brake',
      'P — pause      M — mute      R — restart      Shift / Ctrl — fine throttle'
    ];
    text(ctx, lines[0], W / 2, 512, 17, '#d8e2f0', 'center', 600);
    text(ctx, lines[1], W / 2, 540, 17, '#d8e2f0', 'center', 600);
    text(ctx, '▶  ENTER — FLY', W / 2, 596, 26, P.ringNext, 'center', 900);
  }
  function wrapText(ctx, s, x, y, maxW, lh, color) {
    ctx.font = '600 18px ' + FONT; ctx.fillStyle = color;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var words = s.split(' '), line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy); line = words[i]; yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function overlay(ctx, heading, lines, footer) {
    ctx.fillStyle = 'rgba(12,10,26,0.66)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(16,20,34,0.94)';
    panelBox(ctx, W / 2 - 330, 150, 660, 400, 20); ctx.fill();
    ctx.strokeStyle = P.amber; ctx.lineWidth = 3;
    panelBox(ctx, W / 2 - 330, 150, 660, 400, 20); ctx.stroke();
    text(ctx, heading, W / 2, 214, 46, P.ink, 'center', 900);
    for (var i = 0; i < lines.length; i++)
      text(ctx, lines[i], W / 2, 286 + i * 40, 22, i === 0 ? P.amber : '#d8e2f0', 'center', 700);
    text(ctx, footer, W / 2, 500, 19, P.hud, 'center', 800);
  }

  return { hud: hud, title: title, overlay: overlay, text: text };
})();
