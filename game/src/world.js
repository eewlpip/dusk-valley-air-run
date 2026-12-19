// world.js: the valley itself — ring course, river, runway, and the
// deterministic dressing (pines, clouds, farmsteads) the renderer projects.
'use strict';

FG.World = (function () {
  // The river meanders down the valley floor; fields and the road key off it.
  function riverX(z) { return Math.sin(z * 0.00045) * 260 + Math.sin(z * 0.0016) * 60; }
  function roadX(z) { return riverX(z) + 210; }

  // Build the ring sequence for a mission. Rings alternate sides and heights
  // so the pilot must keep banking and climbing instead of flying straight.
  function makeRings(mission) {
    var rings = [], n = mission.rings;
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : i / (n - 1);
      var side = (i % 2 === 0 ? 1 : -1) * (60 + FG.hash(i * 7 + mission.id) * 150);
      if (i === 0) side = 0;                       // first ring dead ahead: a kind start
      var alt = FG.lerp(mission.ringAlt[0], mission.ringAlt[1],
                        0.5 + 0.5 * Math.sin(i * 1.35 + mission.id));
      rings.push({
        x: side, y: Math.round(alt), z: 800 + i * 560,
        r: 30, passed: false, missed: false, index: i
      });
    }
    return rings;
  }

  // Pines live in hash-scattered cells; the renderer asks for the slice of
  // forest inside the view frustum each frame. Kept off the runway strip and
  // out of the river.
  function treesIn(zFrom, zTo) {
    var out = [], cell = 85;
    var c0 = Math.floor(zFrom / cell), c1 = Math.ceil(zTo / cell);
    for (var c = c0; c <= c1; c++) {
      for (var k = 0; k < 3; k++) {
        var h1 = FG.hash(c * 31 + k * 101), h2 = FG.hash(c * 57 + k * 77);
        var z = c * cell + h1 * cell;
        var side = h2 < 0.5 ? -1 : 1;
        var x = side * (70 + FG.hash(c * 13 + k * 41) * 780);
        if (z > FG.RUNWAY.z0 - 500 && z < FG.RUNWAY.z1 + 300 && Math.abs(x) < 190) continue;
        if (Math.abs(x - riverX(z)) < 55) continue;
        out.push({ x: x, z: z, h: 15 + FG.hash(c * 7 + k * 3) * 15, seed: c * 3 + k });
      }
    }
    return out;
  }

  // Farmsteads with lit windows — dusk life in the valley.
  function farmsIn(zFrom, zTo) {
    var out = [], cell = 1400;
    for (var c = Math.floor(zFrom / cell); c <= Math.ceil(zTo / cell); c++) {
      var z = c * cell + 500 + FG.hash(c * 91) * 600;
      if (z < zFrom || z > zTo) continue;
      var x = (FG.hash(c * 37) < 0.5 ? -1 : 1) * (240 + FG.hash(c * 53) * 320);
      if (z > FG.RUNWAY.z0 - 600 && Math.abs(x) < 320) continue;
      out.push({ x: x, z: z, seed: c });
    }
    return out;
  }

  // Clouds drift slowly; positions wrap around a long loop of sky.
  function cloudsIn(zFrom, zTo, time) {
    var out = [], cell = 700;
    for (var c = Math.floor(zFrom / cell) - 1; c <= Math.ceil(zTo / cell) + 1; c++) {
      var z = c * cell + FG.hash(c * 17) * 420;
      out.push({
        x: (FG.hash(c * 23) - 0.5) * 1900 + Math.sin(time * 0.02 + c) * 30,
        y: 300 + FG.hash(c * 29) * 190, z: z,
        w: 260 + FG.hash(c * 43) * 380, seed: c
      });
    }
    return out;
  }

  return { riverX: riverX, roadX: roadX, makeRings: makeRings,
           treesIn: treesIn, farmsIn: farmsIn, cloudsIn: cloudsIn };
})();
