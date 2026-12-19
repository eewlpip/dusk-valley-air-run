// aircraft.js: the little orange prop plane — arcade flight model plus the
// chase-view vector drawing (banking wings, spinning prop disc, smoke trail).
'use strict';

FG.Aircraft = (function () {
  function fresh(mission) {
    return {
      x: 0, y: mission.startAlt, z: mission.startZ,
      speed: 52,            // m/s
      throttle: 0.72, pitch: 0, bank: 0, heading: 0, // heading deg, 0 = north up-valley
      vy: 0, fuel: mission.fuel, stalled: false, propAngle: 0,
      smoke: [], onGround: false
    };
  }

  // input: {pitch:-1..1 (up positive), roll:-1..1, throttleDelta, brake}
  function step(p, input, dt) {
    var targetBank = input.roll * 1.05;                    // ~60 degrees
    p.bank = FG.smooth(p.bank, targetBank, 3.2, dt);
    var targetPitch = input.pitch * 0.42;
    p.pitch = FG.smooth(p.pitch, targetPitch, 2.6, dt);

    // Throttle / drag / gravity along the flight path.
    var thrust = p.fuel > 0 ? p.throttle * 15.5 : 0;
    var drag = 0.0026 * p.speed * p.speed + (input.brake ? 7 : 0);
    var gravity = Math.sin(p.pitch) * 9.8;
    p.speed += (thrust - drag - gravity) * dt;
    p.speed = FG.clamp(p.speed, 0, 88);

    p.stalled = p.speed < 27 && !p.onGround;
    var lift = FG.clamp((p.speed - 22) / 26, 0, 1);
    var climb = Math.sin(p.pitch) * p.speed * lift - (p.stalled ? 13 : 0);
    p.vy = FG.smooth(p.vy, climb, 2.2, dt);

    // Bank turns the nose and slides the plane across the valley.
    p.heading += Math.sin(p.bank) * 26 * dt * FG.clamp(p.speed / 50, 0.4, 1.4);
    p.heading = ((p.heading % 360) + 360) % 360;
    var lateral = Math.sin(p.bank) * p.speed * 0.62;
    // Gentle valley walls: steer back toward the centreline far out.
    if (Math.abs(p.x) > 620) lateral -= Math.sign(p.x) * (Math.abs(p.x) - 620) * 0.05;
    p.x += lateral * dt;
    p.y += p.vy * dt;
    p.z += Math.cos(p.bank * 0.35) * p.speed * dt;
    if (p.y > 620) { p.y = 620; p.vy = Math.min(p.vy, 0); }

    if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - p.throttle * dt * 0.55);
    else p.throttle = FG.smooth(p.throttle, 0, 1.5, dt);
    p.propAngle += (6 + p.throttle * 46) * dt;

    // Exhaust puffs for the renderer.
    if (!p.onGround && p.throttle > 0.15) {
      p.smoke.push({ x: p.x, y: p.y - 1.2, z: p.z - 16, life: 0, seed: Math.random() });
      if (p.smoke.length > 90) p.smoke.shift();
    }
    for (var i = p.smoke.length - 1; i >= 0; i--) {
      p.smoke[i].life += dt; p.smoke[i].y += dt * 1.6;
      if (p.smoke[i].life > 1.6) p.smoke.splice(i, 1);
    }
    return p;
  }

  // Draw the plane from behind-above. (cx, cy) is its screen anchor; the whole
  // airframe rolls with bank and pitches a little with climb, so the player
  // reads attitude from the plane itself as well as the instruments.
  function draw(ctx, p, cx, cy, scale, time) {
    var P = FG.PAL, s = scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.bank * 0.82);
    ctx.scale(s, s * (1 - Math.abs(p.pitch) * 0.22));
    ctx.translate(0, p.pitch * 26);

    // Soft shadow blob is drawn by the renderer on the ground; here: tailplane.
    ctx.fillStyle = P.planeDark;
    poly(ctx, [[-58, 26], [58, 26], [44, 40], [-44, 40]]);       // tailplane
    ctx.fillStyle = P.plane;
    poly(ctx, [[-7, -6], [7, -6], [5, 34], [-5, 34]]);           // fin base
    poly(ctx, [[-4, -34], [4, -34], [6, 2], [-6, 2]]);           // vertical fin
    ctx.fillStyle = P.cream;
    poly(ctx, [[-4, -34], [4, -34], [4.6, -24], [-4.6, -24]]);   // fin flash

    // Main wing with dihedral, cream tips, dark aileron lines.
    var droop = Math.sin(p.bank) * 14;
    wing(ctx, -1, droop); wing(ctx, 1, droop);

    // Fuselage: tapered body, cream belly stripe, canopy bubble.
    var body = ctx.createLinearGradient(0, -70, 0, 44);
    body.addColorStop(0, '#f58a3c'); body.addColorStop(0.55, P.plane);
    body.addColorStop(1, P.planeDark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -74);
    ctx.bezierCurveTo(17, -58, 19, -18, 13, 22);
    ctx.bezierCurveTo(9, 40, -9, 40, -13, 22);
    ctx.bezierCurveTo(-19, -18, -17, -58, 0, -74);
    ctx.fill();
    ctx.fillStyle = P.cream;
    ctx.beginPath(); ctx.ellipse(0, 8, 12.5, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.plane;
    ctx.beginPath(); ctx.ellipse(0, 2, 12.5, 20, 0, 0, Math.PI * 2); ctx.fill();
    var glass = ctx.createLinearGradient(-9, -46, 9, -14);
    glass.addColorStop(0, '#dff6ff'); glass.addColorStop(0.5, P.canopy);
    glass.addColorStop(1, '#4d7d99');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -32, 8.6, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-3, -39, 2.4, 6, -0.35, 0, Math.PI * 2); ctx.fill();
    // Pilot silhouette under the glass.
    ctx.fillStyle = 'rgba(46,32,24,0.55)';
    ctx.beginPath(); ctx.ellipse(0, -22, 5.4, 4.2, 0, 0, Math.PI * 2); ctx.fill();

    // Propeller disc at the nose: translucent blur + two blade hints.
    ctx.save(); ctx.translate(0, -76);
    ctx.fillStyle = 'rgba(240,230,210,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 0, 46, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,30,0.55)'; ctx.lineWidth = 4;
    for (var b = 0; b < 2; b++) {
      var a = p.propAngle + b * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -42, Math.sin(a) * -11);
      ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = P.cream;
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Fixed gear legs + wheels, nav lights (red left, green right, blinking tail).
    ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 6); ctx.lineTo(-24, 30);
    ctx.moveTo(16, 6); ctx.lineTo(24, 30); ctx.stroke();
    ctx.fillStyle = '#241d18';
    ctx.beginPath(); ctx.ellipse(-25, 34, 6, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(25, 34, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
    navLight(ctx, -172, 8 + droop, '#ff4d4d');
    navLight(ctx, 172, 8 - droop, '#4dff88');
    if (Math.sin(time * 6) > 0.55) navLight(ctx, 0, 42, '#ffffff');
    ctx.restore();
  }

  function wing(ctx, dir, droop) {
    var P = FG.PAL, tipY = 6 - dir * droop;
    ctx.fillStyle = P.plane;
    poly(ctx, [[dir * 10, -16], [dir * 172, tipY - 8], [dir * 176, tipY + 4], [dir * 12, 16]]);
    ctx.fillStyle = P.cream;
    poly(ctx, [[dir * 138, tipY - 6.4], [dir * 172, tipY - 8], [dir * 176, tipY + 4], [dir * 140, tipY + 5.6]]);
    ctx.strokeStyle = 'rgba(90,40,10,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * 60, -8 - dir * droop * 0.3); ctx.lineTo(dir * 62, 12 - dir * droop * 0.3);
    ctx.moveTo(dir * 104, -5 - dir * droop * 0.6); ctx.lineTo(dir * 106, 9 - dir * droop * 0.6);
    ctx.stroke();
  }
  function poly(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fill();
  }
  function navLight(ctx, x, y, color) {
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return { fresh: fresh, step: step, draw: draw };
})();
