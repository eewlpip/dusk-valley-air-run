// Dusk Valley Air Run — an original arcade flight game.
// config.js: shared constants, palette, missions and small math helpers.
// Everything is drawn with Canvas 2D software projection; no assets, no network.
'use strict';
var FG = window.FG = {};

FG.W = 1280; FG.H = 720;               // fixed internal resolution, letterboxed by CSS
FG.HORIZON = 300;                      // screen y of the horizon line
FG.FOCAL = 760;                        // projection focal length in pixels

FG.PAL = {
  skyTop: '#1d2447', skyMid: '#5a3d6e', skyLow: '#c65d3b', skyGlow: '#ffb35c',
  sun: '#ffd98a', fog: '#8a5a63',
  mtnFar: '#4a4468', mtnNear: '#37304f', snow: '#f4e9e2',
  fieldA: '#5d7a3a', fieldB: '#7d9448', fieldC: '#b39a4e', fieldD: '#4c6b3f',
  river: '#3e7ea6', riverHi: '#9fd4e8', road: '#8d8272',
  pine: '#23402c', pineHi: '#35603f', trunk: '#4a3524',
  ring: '#ffcf4d', ringHi: '#fff3c4', ringNext: '#7df0c8',
  plane: '#e8722a', planeDark: '#b34d16', cream: '#f7ead2', canopy: '#9fd8e8',
  panel: 'rgba(16,18,28,0.88)', panelEdge: '#3c4358',
  hud: '#b8ffd9', hudDim: 'rgba(184,255,217,0.55)', amber: '#ffb35c', red: '#ff5a4d',
  ink: '#f5eedd'
};

FG.MISSIONS = [
  { id: 1, name: 'RING LINE', sub: 'Thread 12 golden rings, then land',
    rings: 12, ringAlt: [70, 190], time: 0, fuel: 100, startZ: 0, startAlt: 150 },
  { id: 2, name: 'LOW VALLEY', sub: '10 low rings against the clock',
    rings: 10, ringAlt: [26, 70], time: 150, fuel: 80, startZ: 0, startAlt: 90 },
  { id: 3, name: 'GREASE IT', sub: 'Precision landing: soft and centred',
    rings: 0, ringAlt: [0, 0], time: 0, fuel: 60, startZ: 6400, startAlt: 210 }
];

FG.RUNWAY = { z0: 8200, z1: 9500, halfWidth: 26, heading: 360 };
FG.COURSE_END = 9800;

FG.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
FG.lerp = function (a, b, t) { return a + (b - a) * t; };
FG.smooth = function (a, b, rate, dt) { return a + (b - a) * (1 - Math.exp(-rate * dt)); };
// Deterministic hash -> [0,1). World dressing is placed by hash so every run
// (and every screenshot preset) sees the same valley.
FG.hash = function (n) {
  var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
FG.fmt = function (n, pad) {
  var s = String(Math.round(Math.abs(n)));
  while (s.length < pad) s = '0' + s;
  return (n < 0 ? '-' : '') + s;
};
