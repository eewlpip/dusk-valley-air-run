// main.js: game state machine, input (keyboard + mouse), mission logic —
// ring threading with combos, fuel and stall pressure, scored landings,
// crash / debrief / restart — and the screenshot presets (?shot=...).
'use strict';

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var keys = {}, mouse = { x: FG.W / 2, y: FG.H / 2, active: false, down: false };
  var shot = new URLSearchParams(location.search).get('shot');

  var state = {
    mode: 'title', selected: 0, mission: FG.MISSIONS[0],
    plane: FG.Aircraft.fresh(FG.MISSIONS[0]), rings: [], nextRing: 0,
    ringsDone: 0, score: 0, combo: 0, timeLeft: 0, elapsed: 0,
    banner: null, result: null, muted: false, snapCam: true, cardRects: []
  };
  state.rings = FG.World.makeRings(state.mission);

  function startMission(index) {
    state.mission = FG.MISSIONS[index];
    state.selected = index;
    state.plane = FG.Aircraft.fresh(state.mission);
    state.rings = FG.World.makeRings(state.mission);
    state.nextRing = 0; state.ringsDone = 0; state.score = 0; state.combo = 0;
    state.timeLeft = state.mission.time; state.elapsed = 0;
    state.result = null; state.mode = 'fly'; state.snapCam = true;
    showBanner(state.mission.name,
      state.mission.rings ? 'Thread the mint ring — ' + state.mission.rings + ' to go'
                          : 'Runway 36 ahead — land soft, centred, on the marks', 3.2);
    FG.Audio.unlock(); FG.Audio.click();
  }
  function showBanner(text, sub, secs) {
    state.banner = { text: text, sub: sub, until: perfNow() + secs };
  }
  function perfNow() { return performance.now() / 1000; }

  // ---- input -------------------------------------------------------------
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0)
      e.preventDefault();
    FG.Audio.unlock();
    if (state.mode === 'title') {
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')
        state.selected = Number(e.code.slice(-1)) - 1;
      if (e.code === 'ArrowLeft') state.selected = (state.selected + 2) % 3;
      if (e.code === 'ArrowRight') state.selected = (state.selected + 1) % 3;
      if (e.code === 'Enter') startMission(state.selected);
    } else if (state.mode === 'fly') {
      if (e.code === 'KeyP' || e.code === 'Escape') { state.mode = 'pause'; FG.Audio.quiet(); }
      if (e.code === 'KeyR') startMission(state.selected);
    } else if (state.mode === 'pause') {
      if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter') state.mode = 'fly';
      if (e.code === 'KeyR') startMission(state.selected);
      if (e.code === 'KeyQ') toTitle();
    } else if (state.mode === 'done' || state.mode === 'crash') {
      if (e.code === 'Enter' || e.code === 'KeyR') startMission(state.selected);
      if (e.code === 'KeyQ' || e.code === 'Escape') toTitle();
    }
    if (e.code === 'KeyM') state.muted = FG.Audio.toggleMute();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * FG.W / r.width,
             y: (e.clientY - r.top) * FG.H / r.height };
  }
  canvas.addEventListener('mousemove', function (e) {
    var p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; mouse.active = true;
  });
  canvas.addEventListener('mousedown', function (e) {
    FG.Audio.unlock();
    var p = canvasPos(e); mouse.down = true;
    if (state.mode === 'title') {
      for (var i = 0; i < state.cardRects.length; i++) {
        var c = state.cardRects[i];
        if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
          if (state.selected === c.index) startMission(c.index);
          else { state.selected = c.index; FG.Audio.click(); }
          return;
        }
      }
      startMission(state.selected);
    } else if (state.mode === 'done' || state.mode === 'crash') startMission(state.selected);
  });
  window.addEventListener('mouseup', function () { mouse.down = false; });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    state.plane.throttle = FG.clamp(state.plane.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
  }, { passive: false });

  function toTitle() {
    state.mode = 'title';
    state.mission = FG.MISSIONS[state.selected];
    state.plane = FG.Aircraft.fresh(state.mission);
    state.plane.z = 1500; state.plane.y = 150;
    state.rings = FG.World.makeRings(state.mission);
    state.nextRing = 2; state.snapCam = true;
    FG.Audio.quiet();
  }

  function readInput(dt) {
    var pitch = 0, roll = 0;
    if (keys.ArrowUp) pitch += 1;
    if (keys.ArrowDown) pitch -= 1;
    if (keys.ArrowLeft) roll -= 1;
    if (keys.ArrowRight) roll += 1;
    if (pitch === 0 && roll === 0 && mouse.active && state.mode === 'fly') {
      roll = FG.clamp((mouse.x - FG.W / 2) / 330, -1, 1);
      pitch = FG.clamp((FG.H * 0.46 - mouse.y) / 240, -1, 1);
      if (Math.abs(roll) < 0.06) roll = 0;
      if (Math.abs(pitch) < 0.06) pitch = 0;
    }
    var p = state.plane, rate = (keys.ShiftLeft || keys.ShiftRight) ? 0.35 : 0.75;
    if (keys.KeyW) p.throttle = FG.clamp(p.throttle + rate * dt, 0, 1);
    if (keys.KeyS) p.throttle = FG.clamp(p.throttle - rate * dt, 0, 1);
    if (keys.ControlLeft || keys.ControlRight)
      p.throttle = FG.clamp(p.throttle - 0.35 * dt, 0, 1);
    return { pitch: pitch, roll: roll, brake: !!keys.Space };
  }

  // ---- mission logic -------------------------------------------------------
  function updateFly(dt) {
    var p = state.plane, prevZ = p.z, prevY = p.y;
    FG.Aircraft.step(p, readInput(dt), dt);
    state.elapsed += dt;
    if (state.timeLeft > 0) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) { state.timeLeft = 0; finish(false, 'OUT OF TIME'); return; }
    }
    // Ring threading: crossing the ring plane inside its radius scores.
    var ring = state.rings[state.nextRing];
    if (ring && prevZ < ring.z && p.z >= ring.z) {
      var dx = p.x - ring.x, dy = p.y - ring.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= ring.r) {
        ring.passed = true; state.ringsDone++; state.combo++;
        var centreBonus = Math.round((1 - dist / ring.r) * 60);
        var gained = 100 * Math.max(1, state.combo) + centreBonus;
        state.score += gained;
        showBanner('RING ' + state.ringsDone + ' / ' + state.mission.rings,
          '+' + gained + (state.combo > 1 ? '   combo ×' + state.combo : '') +
          (centreBonus > 45 ? '   dead centre!' : ''), 1.7);
        FG.Audio.ring(state.combo);
      } else {
        ring.missed = true; state.combo = 0;
        showBanner('MISSED', 'Combo lost — next ring ahead', 1.5);
        FG.Audio.miss();
      }
      state.nextRing++;
      if (state.nextRing >= state.rings.length && state.mission.rings > 0)
        showBanner('ALL RINGS DONE', 'Now land on runway 36 to bank the score', 3);
    }
    // Ground contact: landing, rollout, or crash.
    if (p.y <= 2.2 && p.vy <= 0) {
      var R = FG.RUNWAY;
      var onRunway = p.z >= R.z0 - 40 && p.z <= R.z1 && Math.abs(p.x) <= R.halfWidth;
      var sink = -p.vy, bankDeg = Math.abs(p.bank) * 57.3;
      if (!onRunway && p.z < R.z0 - 400 && state.mission.rings > 0 && sink < 4 && p.speed < 46) {
        // Gentle field landing before the runway: survivable, no bonus.
        p.y = 2.2; p.onGround = true; rollout(dt);
        if (p.speed < 3) finish(true, 'FIELD LANDING');
        return;
      }
      if (onRunway && sink < 6.5 && bankDeg < 14 && p.speed < 62) {
        if (!p.onGround) touchdownScore(sink);
        p.y = 2.2; p.onGround = true; rollout(dt);
        if (p.speed < 3 || p.z > R.z1 - 60) finish(true, 'LANDED');
        return;
      }
      crash(onRunway ? 'Too hard / too fast on touchdown' : 'You put her down in the valley');
      return;
    }
    if (p.z > FG.COURSE_END) finish(state.ringsDone > 0, 'END OF THE VALLEY');
    void prevY;
  }
  function rollout(dt) {
    var p = state.plane;
    p.throttle = FG.smooth(p.throttle, 0, 2, dt);
    p.speed = Math.max(0, p.speed - (keys.Space ? 14 : 6.5) * dt);
    p.z += p.speed * dt; p.vy = 0; p.pitch = FG.smooth(p.pitch, 0, 3, dt);
    p.bank = FG.smooth(p.bank, 0, 3, dt);
    p.x = FG.smooth(p.x, FG.clamp(p.x, -20, 20), 0.7, dt);
  }
  function touchdownScore(sink) {
    var p = state.plane, R = FG.RUNWAY;
    var soft = Math.round(FG.clamp(300 - sink * 55, 0, 300));
    var centre = Math.round(FG.clamp(200 - Math.abs(p.x) * 11, 0, 200));
    var zoneDist = Math.abs((p.z - R.z0) - 300);
    var zone = Math.round(FG.clamp(250 - zoneDist * 0.55, 0, 250));
    var speedPts = Math.round(FG.clamp(150 - Math.abs(p.speed * 1.944 - 68) * 2.2, 0, 150));
    state.touchdown = { soft: soft, centre: centre, zone: zone, speed: speedPts,
                        sink: sink, total: soft + centre + zone + speedPts };
    state.score += state.touchdown.total;
    showBanner('TOUCHDOWN', '+' + state.touchdown.total + ' landing points', 2.4);
    FG.Audio.thump(sink > 3.5);
  }
  function finish(success, heading) {
    state.mode = 'done';
    var grade = state.score >= 2600 ? 'S — VALLEY ACE' : state.score >= 1900 ? 'A — SMOOTH OPERATOR'
      : state.score >= 1200 ? 'B — STEADY HANDS' : state.score >= 600 ? 'C — KEEP PRACTISING'
      : 'D — THE VALLEY WINS THIS TIME';
    var lines = ['Score  ' + state.score + '      Grade  ' + grade];
    if (state.mission.rings)
      lines.push('Rings threaded  ' + state.ringsDone + ' / ' + state.mission.rings);
    if (state.touchdown) {
      var t = state.touchdown;
      lines.push('Landing: softness ' + t.soft + ' · centreline ' + t.centre +
                 ' · zone ' + t.zone + ' · speed ' + t.speed);
    }
    lines.push('Flight time  ' + Math.floor(state.elapsed / 60) + ':' +
               FG.fmt(state.elapsed % 60, 2) + '   Fuel left  ' + Math.round(state.plane.fuel) + '%');
    state.result = { heading: heading, lines: lines, success: success };
    FG.Audio.quiet(); if (success) FG.Audio.fanfare();
  }
  function crash(why) {
    state.mode = 'crash';
    state.result = { heading: 'CRASHED', success: false,
      lines: [why, 'Score kept  ' + Math.floor(state.score / 2) + ' of ' + state.score,
              'Rings threaded  ' + state.ringsDone + ' / ' + state.mission.rings] };
    state.score = Math.floor(state.score / 2);
    FG.Audio.quiet(); FG.Audio.thump(true);
  }

  // ---- autopilot for title backdrop & screenshot presets -------------------
  function autopilot(dt, target) {
    var p = state.plane;
    var wantBank = FG.clamp((target.x - p.x) * 0.006, -0.55, 0.55);
    var wantPitch = FG.clamp((target.y - p.y) * 0.004, -0.24, 0.24);
    p.bank = FG.smooth(p.bank, wantBank, 1.6, dt);
    p.pitch = FG.smooth(p.pitch, wantPitch, 1.6, dt);
    p.throttle = FG.smooth(p.throttle, target.throttle || 0.72, 1.2, dt);
    var keep = { x: p.x, y: p.y, z: p.z };
    FG.Aircraft.step(p, { pitch: p.pitch / 0.42, roll: p.bank / 1.05, brake: false }, dt);
    if (target.hold) { p.x = keep.x; p.y = keep.y; p.z = keep.z; }
  }

  function setupShot(name) {
    // Deterministic staged moments for screenshots; normal play unaffected.
    if (name === 'title') { toTitle(); state.selected = 0; return; }
    startMission(name === 'landing' ? 2 : 0);
    var p = state.plane;
    if (name === 'cover') {
      p.x = -14; p.y = 128; p.z = 1980; p.speed = 54; p.throttle = 0.78;
      p.bank = -0.34; p.pitch = 0.05; p.heading = 352; p.fuel = 86;
      state.rings[0].passed = true; state.rings[1].passed = true;
      state.nextRing = 2; state.ringsDone = 2; state.combo = 2; state.score = 1240;
      var r = state.rings[2]; r.x = 2; r.y = 132; r.z = 2240;
      state.banner = null;
    } else if (name === 'ring') {
      p.x = 8; p.y = 116; p.z = 2620; p.speed = 57; p.throttle = 0.8;
      p.bank = 0.42; p.pitch = 0.08; p.heading = 8; p.fuel = 79;
      state.rings[0].passed = state.rings[1].passed = state.rings[2].passed = true;
      state.nextRing = 4; state.ringsDone = 4; state.combo = 4; state.score = 2380;
      var r2 = state.rings[3]; r2.passed = true; r2.x = 4; r2.y = 118; r2.z = 2660;
      var r3 = state.rings[4]; r3.x = 90; r3.y = 150; r3.z = 3180;
      showBanner('RING 4 / 12', '+460   combo ×4   dead centre!', 9999);
    } else if (name === 'landing') {
      p.x = -18; p.y = 58; p.z = 7660; p.speed = 38; p.throttle = 0.42;
      p.bank = 0.07; p.pitch = -0.06; p.heading = 359; p.fuel = 64;
      state.score = 860; state.banner = null;
    }
    state.snapCam = true;
    state.shotHold = true;
  }

  // ---- main loop -------------------------------------------------------------
  var last = performance.now();
  function frame(nowMs) {
    var dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
    var time = nowMs / 1000, p = state.plane;
    if (state.mode === 'title') {
      autopilot(dt, { x: Math.sin(time * 0.14) * 90, y: 150 + Math.sin(time * 0.2) * 26 });
      if (p.z > 5200) { p.z = 1200; state.snapCam = true; }
    } else if (state.mode === 'fly') {
      if (state.shotHold) {
        // Hold the staged moment, with just prop spin and a breath of motion.
        p.propAngle += (6 + p.throttle * 46) * dt;
        p.smoke.push({ x: p.x, y: p.y - 1.2, z: p.z - 16 - Math.random() * 60, life: Math.random() * 1.2, seed: Math.random() });
        if (p.smoke.length > 40) p.smoke.shift();
        for (var i = p.smoke.length - 1; i >= 0; i--) {
          p.smoke[i].life += dt; if (p.smoke[i].life > 1.6) p.smoke.splice(i, 1);
        }
      } else updateFly(dt);
      FG.Audio.update(p.throttle, p.speed, p.stalled, dt);
    }
    FG.Render.scene(ctx, state, time, state.mode === 'pause' ? 0.0001 : dt);
    if (state.mode === 'title') FG.Hud.title(ctx, state, time);
    else {
      FG.Hud.hud(ctx, state, time);
      if (state.mode === 'pause')
        FG.Hud.overlay(ctx, 'PAUSED',
          ['Mission  ' + state.mission.name, 'Score  ' + state.score],
          'P / ENTER — resume      R — restart      Q — missions');
      if ((state.mode === 'done' || state.mode === 'crash') && state.result)
        FG.Hud.overlay(ctx, state.result.heading, state.result.lines,
          'ENTER — fly again      Q — missions');
    }
    requestAnimationFrame(frame);
  }

  function fit() {
    var scale = Math.min(window.innerWidth / FG.W, window.innerHeight / FG.H);
    canvas.style.width = Math.floor(FG.W * scale) + 'px';
    canvas.style.height = Math.floor(FG.H * scale) + 'px';
  }
  window.addEventListener('resize', fit); fit();

  toTitle();
  if (shot) setupShot(shot);
  requestAnimationFrame(frame);
})();
