// Deny Everything — the golden retriever sofa cushion.
//
// One editorial cartoon, no caption needed: a golden retriever sits
// bolt upright and immensely proud in the crater of a sofa cushion
// that has plainly exploded. White stuffing erupts around him like a
// throne, drifts across the floor, hangs in the air and sits on his
// head like a little hat. One paw is raised in a serene "stop, not
// me" gesture, his eyes are fixed innocently on something fascinating
// off to the left, and a tuft of fluff is still stuck to his cheek.
// The cushion confesses; the dog denies everything.
//
// Drawn entirely in code on a 1024x1024 canvas with bold ink outlines
// and a limited punchy palette. Node's standard library only (zlib
// for the PNG data), no network, no clock, and the only "randomness"
// is a seeded generator with a fixed seed, so two runs produce
// byte-identical output. Shapes render at double size and are
// averaged down, which softens every edge.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SIZE = 1024;
const SS = 2; // supersampling, averaged away at the end
const W = SIZE * SS;

// --- palette: teal wall, rust sofa, golden dog, white fluff ----------
const INK = [56, 34, 26]; // warm near-black outline
const WALL_TOP = [64, 128, 130];
const WALL_LOW = [44, 102, 108];
const WALL_PANEL = [86, 150, 150];
const FLOOR = [146, 96, 58];
const FLOOR_DARK = [112, 70, 40];
const RUG = [214, 164, 96];
const RUG_RING = [178, 92, 62];
const SOFA = [196, 84, 58]; // rust upholstery
const SOFA_DARK = [154, 58, 40];
const SOFA_LIGHT = [222, 116, 78];
const SOFA_DEEP = [120, 42, 30];
const LINING = [240, 196, 150]; // torn cushion lining
const CRATER = [92, 34, 26];
const GOLD = [232, 168, 76]; // retriever coat
const GOLD_LIGHT = [246, 196, 110];
const GOLD_DARK = [198, 128, 48];
const GOLD_DEEP = [166, 100, 36];
const CREAM = [252, 232, 196];
const FLUFF = [255, 253, 248];
const FLUFF_SHADE = [206, 220, 228];
const FLUFF_DEEP = [172, 194, 206];
const NOSE = [52, 36, 34];
const TONGUE = [238, 128, 128];
const BLUSH = [244, 156, 120];
const LEAF = [92, 150, 92];
const FRAME = [96, 62, 38];

// --- tiny rasteriser with alpha blending -----------------------------
const px = new Uint8Array(W * W * 3);

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function put(x, y, c, alpha = 1) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  if (alpha >= 1) {
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  } else if (alpha > 0) {
    px[i] = Math.round(px[i] * (1 - alpha) + c[0] * alpha);
    px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + c[1] * alpha);
    px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + c[2] * alpha);
  }
}

// Coordinates are in final 1024 space; scaling happens here. `paint`
// is either a colour or a function (x, y) => colour for gradients,
// and may return [r, g, b, alpha] to fade an edge.
function eachPixel(x0, y0, x1, y1, test, paint) {
  const ax = Math.max(0, Math.floor(x0 * SS));
  const bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS));
  const by = Math.min(W - 1, Math.ceil(y1 * SS));
  const isFn = typeof paint === "function";
  for (let y = ay; y <= by; y++) {
    for (let x = ax; x <= bx; x++) {
      const qx = x / SS, qy = y / SS;
      if (!test(qx, qy)) continue;
      const c = isFn ? paint(qx, qy) : paint;
      put(x, y, c, c.length > 3 ? c[3] : 1);
    }
  }
}

function rect(x, y, w, h, paint) {
  eachPixel(x, y, x + w, y + h,
    (qx, qy) => qx >= x && qx < x + w && qy >= y && qy < y + h, paint);
}

function ellipse(cx, cy, rx, ry, paint) {
  eachPixel(cx - rx, cy - ry, cx + rx, cy + ry, (qx, qy) => {
    const dx = (qx - cx) / rx, dy = (qy - cy) / ry;
    return dx * dx + dy * dy <= 1;
  }, paint);
}

function circle(cx, cy, r, paint) { ellipse(cx, cy, r, r, paint); }

// Ellipse with a bold ink outline: the cartoon workhorse.
function ellipseO(cx, cy, rx, ry, paint, ow = 6) {
  ellipse(cx, cy, rx + ow, ry + ow, INK);
  ellipse(cx, cy, rx, ry, paint);
}

function rrect(x, y, w, h, r, paint) {
  eachPixel(x, y, x + w, y + h, (qx, qy) => {
    const cx = Math.max(x + r, Math.min(x + w - r, qx));
    const cy = Math.max(y + r, Math.min(y + h - r, qy));
    const dx = qx - cx, dy = qy - cy;
    return dx * dx + dy * dy <= r * r;
  }, paint);
}

function rrectO(x, y, w, h, r, paint, ow = 6) {
  rrect(x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, INK);
  rrect(x, y, w, h, r, paint);
}

function polygon(points, paint) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  eachPixel(x0, y0, x1, y1, (qx, qy) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      if (yi > qy !== yj > qy &&
          qx < ((xj - xi) * (qy - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, paint);
}

// Thick line with round ends: legs, tail strokes, seams, brows.
function capsule(x1, y1, x2, y2, r, paint) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  eachPixel(Math.min(x1, x2) - r, Math.min(y1, y2) - r,
    Math.max(x1, x2) + r, Math.max(y1, y2) + r, (qx, qy) => {
      let t = ((qx - x1) * dx + (qy - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = qx - (x1 + t * dx), ey = qy - (y1 + t * dy);
      return ex * ex + ey * ey <= r * r;
    }, paint);
}

function capsuleO(x1, y1, x2, y2, r, paint, ow = 6) {
  capsule(x1, y1, x2, y2, r + ow, INK);
  capsule(x1, y1, x2, y2, r, paint);
}

// Polygon with inked edges (torn fabric flaps, ears, the crooked frame).
function polygonO(points, paint, ow = 5) {
  polygon(points, paint);
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    capsule(a[0], a[1], b[0], b[1], ow / 2 + 1.5, INK);
  }
}

// An arc drawn as a chain of small capsules: smiles, brows, stitching.
function arc(cx, cy, rx, ry, a0, a1, r, paint) {
  const steps = 30;
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const p = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    if (prev) capsule(prev[0], prev[1], p[0], p[1], r, paint);
    prev = p;
  }
}

// Seeded generator: the same fluff in the same places every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Soft elliptical shadow, darkest in the middle, fading out.
function shadow(cx, cy, rx, ry, strength) {
  ellipse(cx, cy, rx, ry, (qx, qy) => {
    const dx = (qx - cx) / rx, dy = (qy - cy) / ry;
    const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
    return [30, 24, 20, strength * (1 - d) * (1 - d)];
  });
}

// One puff of cushion stuffing: a cluster of overlapping lobes, shaded
// underneath, with a couple of ink curls so it reads as fluff, not snow.
function puff(cx, cy, r, seed, outline = true) {
  const rand = rng(seed);
  const lobes = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.7;
    const d = r * (0.42 + rand() * 0.25);
    lobes.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.78,
      r * (0.5 + rand() * 0.28)]);
  }
  if (outline) {
    for (const [x, y, lr] of lobes) circle(x, y + 3, lr + 4, INK);
    circle(cx, cy + 3, r * 0.72 + 4, INK);
  }
  for (const [x, y, lr] of lobes) circle(x, y + lr * 0.34, lr, FLUFF_SHADE);
  for (const [x, y, lr] of lobes) circle(x, y, lr, FLUFF);
  circle(cx, cy, r * 0.72, FLUFF);
  circle(cx - r * 0.22, cy - r * 0.3, r * 0.34, [255, 255, 255]);
  const fr = rng(seed * 13 + 5);
  for (let k = 0; k < 3; k++) {
    const fx = cx + (fr() - 0.5) * r * 1.1;
    const fy = cy + (fr() - 0.5) * r * 0.9;
    capsule(fx, fy, fx + r * 0.22, fy - r * 0.1,
      Math.max(1.6, r * 0.035), [...FLUFF_DEEP, 0.5]);
  }
}

// A drift of stuffing: overlapping puffs along a wavy line.
function drift(cx, cy, halfW, r, seed, count) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = cx - halfW + t * halfW * 2 + (rand() - 0.5) * r * 0.8;
    const y = cy + Math.sin(t * Math.PI * 2.3 + seed) * r * 0.42 +
      (rand() - 0.5) * r * 0.85;
    puff(x, y, r * (0.62 + rand() * 0.75), seed * 31 + i * 7 + 1);
  }
}

// Small four-point sparkle: ironic innocence, radiating.
function sparkle(cx, cy, r, color = [255, 226, 150]) {
  polygon([[cx, cy - r], [cx + r * 0.24, cy - r * 0.24],
           [cx + r, cy], [cx + r * 0.24, cy + r * 0.24],
           [cx, cy + r], [cx - r * 0.24, cy + r * 0.24],
           [cx - r, cy], [cx - r * 0.24, cy - r * 0.24]], color);
}

// --- the room ---------------------------------------------------------
rect(0, 0, SIZE, 772, (qx, qy) => mix(WALL_TOP, WALL_LOW, qy / 772));
// Quiet wall panelling so the sofa pops against it.
for (const px0 of [36, 268, 756]) {
  rrect(px0, 44, 196, 640, 14, [...WALL_PANEL, 0.35]);
  rrect(px0 + 14, 58, 168, 612, 10, [...WALL_TOP, 0.35]);
}
rect(0, 756, SIZE, 18, [36, 84, 88]); // skirting board
// Floorboards.
rect(0, 774, SIZE, 250, (qx, qy) =>
  mix(FLOOR, FLOOR_DARK, Math.min(1, (qy - 774) / 250)));
for (let y = 826; y < SIZE; y += 52) rect(0, y, SIZE, 4, [92, 56, 32, 0.55]);
for (const [fx, fy] of [[180, 800], [620, 800], [400, 852], [840, 852],
                        [140, 904], [560, 904], [900, 956], [300, 956]]) {
  rect(fx, fy, 4, 48, [92, 56, 32, 0.45]);
}
// Rug under the sofa, mostly buried in evidence.
ellipseO(512, 918, 452, 92, RUG, 5);
ellipse(512, 918, 398, 72, RUG_RING);
ellipse(512, 918, 344, 54, RUG);

// A picture hanging crooked on the wall — collateral damage.
shadow(196, 214, 128, 108, 0.28);
polygonO([[92, 118], [292, 92], [312, 268], [112, 296]], FRAME, 6);
polygon([[112, 134], [276, 112], [292, 250], [128, 274]],
  (qx, qy) => mix([252, 232, 190], [238, 196, 150], (qy - 110) / 170));
circle(238, 152, 24, [246, 176, 84]); // painted sun
polygon([[118, 252], [176, 196], [224, 238], [262, 208], [288, 246],
         [128, 272]], [120, 160, 104]); // painted hills
capsule(196, 104, 196, 66, 3, INK); // the wire it hangs by, barely
circle(196, 62, 7, INK);
// A crack in the wall beside it, radiating from the blast.
capsule(330, 150, 362, 188, 3, [36, 84, 88]);
capsule(362, 188, 352, 228, 3, [36, 84, 88]);
capsule(362, 188, 398, 204, 3, [36, 84, 88]);

// --- the sofa ---------------------------------------------------------
shadow(512, 872, 470, 52, 0.4);
// Backrest with three cushions; the middle one slumps, deflated.
rrectO(118, 348, 788, 356, 76,
  (qx, qy) => mix(SOFA_LIGHT, SOFA, Math.min(1, (qy - 348) / 356)), 7);
rrectO(150, 382, 226, 252, 52, SOFA, 5);
rrectO(648, 382, 226, 252, 52, SOFA, 5);
// The middle back cushion: sagging, wrinkled, half-empty.
polygonO([[404, 396], [620, 396], [634, 560], [588, 644], [436, 644],
          [390, 560]], SOFA_DARK, 5);
arc(512, 470, 86, 34, Math.PI * 0.12, Math.PI * 0.88, 5,
  [...SOFA_DEEP, 0.8]); // sag crease
arc(512, 540, 96, 38, Math.PI * 0.12, Math.PI * 0.88, 5,
  [...SOFA_DEEP, 0.65]);
for (const bx of [263, 761]) { // buttons on the intact cushions
  circle(bx, 508, 11, SOFA_DEEP);
  circle(bx - 3, 504, 4, SOFA_LIGHT);
}
// Seat base and front rail.
rrectO(138, 648, 748, 196, 44,
  (qx, qy) => mix(SOFA, SOFA_DARK, Math.min(1, (qy - 648) / 196)), 7);
rect(168, 796, 688, 7, [...SOFA_DEEP, 0.7]); // front seam
for (let x = 196; x <= 828; x += 42) { // stitch dashes
  capsule(x, 812, x + 20, 812, 3, [...LINING, 0.75]);
}
// Short wooden legs, one kicked askew.
for (const [lx, tilt] of [[196, 0], [812, 0]]) {
  polygonO([[lx, 838], [lx + 34, 838], [lx + 28 + tilt, 892],
            [lx + 6 + tilt, 892]], FRAME, 4);
}
polygonO([[452, 838], [486, 838], [512, 884], [480, 896]], FRAME, 4);
// Arms, plump and innocent; stuffing already colonising both.
rrectO(62, 486, 168, 348, 66,
  (qx, qy) => mix(SOFA_LIGHT, SOFA_DARK, Math.min(1, (qy - 486) / 348)), 7);
rrectO(794, 486, 168, 348, 66,
  (qx, qy) => mix(SOFA_LIGHT, SOFA_DARK, Math.min(1, (qy - 486) / 348)), 7);
ellipse(146, 540, 62, 40, [...SOFA_LIGHT, 0.65]);
ellipse(878, 540, 62, 40, [...SOFA_LIGHT, 0.65]);
arc(146, 640, 52, 110, Math.PI * 1.15, Math.PI * 1.85, 5,
  [...SOFA_DEEP, 0.6]);
arc(878, 640, 52, 110, Math.PI * 1.15, Math.PI * 1.85, 5,
  [...SOFA_DEEP, 0.6]);

ellipse(146, 668, 54, 116, [...SOFA_DEEP, 0.28]);
ellipse(878, 668, 54, 116, [...SOFA_DEEP, 0.28]);
arc(263, 508, 92, 104, Math.PI * 0.15, Math.PI * 0.85, 4, [...SOFA_DEEP, 0.5]);
arc(761, 508, 92, 104, Math.PI * 0.15, Math.PI * 0.85, 4, [...SOFA_DEEP, 0.5]);
// The two surviving seat cushions, shoved apart by the blast.
rrectO(196, 616, 238, 92, 34, SOFA_LIGHT, 6);
rrectO(590, 616, 238, 92, 34, SOFA_LIGHT, 6);
arc(315, 656, 88, 24, Math.PI * 0.1, Math.PI * 0.9, 4,
  [...SOFA_DARK, 0.55]);
arc(709, 656, 88, 24, Math.PI * 0.1, Math.PI * 0.9, 4,
  [...SOFA_DARK, 0.55]);

// --- the exploded cushion --------------------------------------------
// The crater: dark hollow where the middle cushion used to be.
ellipseO(512, 688, 176, 76, CRATER, 6);
ellipse(512, 700, 138, 52, [70, 26, 20]);
// A flap flopped over the front rail, stitches ripped out.
polygonO([[428, 724], [596, 724], [612, 806], [566, 772], [540, 824],
          [500, 778], [462, 818], [440, 770], [414, 800]], SOFA_DARK, 5);
polygonO([[446, 738], [580, 738], [590, 788], [560, 760], [538, 798],
          [502, 762], [468, 794], [452, 758], [434, 782]], LINING, 3);
for (const [sx, sy] of [[452, 752], [492, 746], [532, 746], [568, 754]]) {
  capsule(sx, sy, sx + 14, sy + 10, 3, INK); // dangling ripped stitches
}
// One heroic spring poking out of the crater, boinging.
for (let i = 0; i < 26; i++) {
  const t = i / 26;
  const x = 640 + Math.sin(t * Math.PI * 7) * 17;
  const y = 690 - t * 96;
  circle(x, y, 6.5, [150, 154, 162]);
  circle(x - 2, y - 2, 2.5, [226, 230, 236]);
}
puff(640, 582, 24, 777); // fluff impaled on the spring

// The eruption itself: a throne of stuffing for the culprit.
drift(512, 730, 205, 46, 101, 8);
drift(512, 684, 160, 50, 202, 7);
drift(512, 640, 118, 46, 303, 5);

// --- the dog ----------------------------------------------------------
// Tail first: a great feathery plume curling out to the right,
// wagging hard enough to blur, with fluff caught in the feathers.
for (const [tx, ty, tr, a] of [[742, 700, 58, 0.35], [782, 656, 50, 0.3],
                               [700, 736, 52, 0.4]]) {
  ellipse(tx, ty, tr, tr * 0.62, [...GOLD_LIGHT, a]); // wag blur
}
capsuleO(648, 716, 772, 640, 44,
  (qx, qy) => mix(GOLD, GOLD_LIGHT, Math.min(1, (qx - 648) / 160)), 6);
capsuleO(760, 648, 838, 552, 34, GOLD_LIGHT, 6);
ellipseO(846, 540, 44, 58, CREAM, 6); // cream tail tip
for (let i = 0; i < 5; i++) { // feather strokes
  arc(712 + i * 26, 700 - i * 26, 34, 20, Math.PI * 0.9, Math.PI * 1.7,
    4, [...GOLD_DEEP, 0.55]);
}
puff(824, 600, 26, 909);

// Haunches splayed either side, settling into the stuffing.
ellipseO(382, 668, 96, 118, GOLD, 7);
ellipseO(642, 668, 96, 118, GOLD, 7);
arc(382, 690, 62, 82, Math.PI * 0.75, Math.PI * 1.45, 5,
  [...GOLD_DEEP, 0.6]);
arc(642, 690, 62, 82, Math.PI * 1.55, Math.PI * 2.25, 5,
  [...GOLD_DEEP, 0.6]);

// Body: upright, chest out, the posture of a dog with nothing to hide.
ellipseO(512, 556, 152, 188,
  (qx, qy) => mix(GOLD_LIGHT, GOLD, Math.min(1, (qy - 380) / 360)), 7);
// Cream chest bib with a zigzag feathered edge.
polygon([[512, 404], [586, 470], [560, 520], [592, 576], [556, 636],
         [578, 700], [512, 736], [446, 700], [468, 636], [432, 576],
         [464, 520], [438, 470]], CREAM);
arc(512, 560, 66, 120, Math.PI * 0.25, Math.PI * 0.75, 4,
  [...GOLD_DARK, 0.4]);
// Coat shading down both flanks.
arc(396, 560, 44, 150, Math.PI * 0.72, Math.PI * 1.28, 9,
  [...GOLD_DARK, 0.5]);
arc(628, 560, 44, 150, Math.PI * 1.72, Math.PI * 2.28, 9,
  [...GOLD_DARK, 0.5]);

// Left front leg planted straight and proud, paw flat on the fluff.
capsuleO(446, 596, 438, 742, 37, GOLD, 6);
ellipseO(436, 762, 52, 30, GOLD_LIGHT, 6);
for (const tx of [414, 436, 458]) {
  capsule(tx, 748, tx, 776, 4, INK); // toe separations
}
// Hind paws splayed wide in the stuffing, toes up, utterly relaxed.
ellipseO(330, 782, 66, 36, GOLD_LIGHT, 6);
ellipseO(694, 782, 66, 36, GOLD_LIGHT, 6);
for (const tx of [300, 330, 360]) capsule(tx, 764, tx - 4, 794, 4, INK);
for (const tx of [664, 694, 724]) capsule(tx, 764, tx + 4, 794, 4, INK);

// Torn fabric flaps peeled back like a banana, lining showing.
polygonO([[340, 716], [272, 612], [318, 634], [296, 536], [352, 614],
          [366, 522], [398, 636], [430, 716]], SOFA, 6);
polygonO([[352, 700], [300, 616], [334, 634], [320, 560], [364, 622],
          [376, 552], [402, 644], [420, 700]], LINING, 3);
polygonO([[684, 716], [752, 612], [706, 634], [728, 536], [672, 614],
          [658, 522], [626, 636], [594, 716]], SOFA, 6);
polygonO([[672, 700], [724, 616], [690, 634], [704, 560], [660, 622],
          [648, 552], [622, 644], [604, 700]], LINING, 3);

// Ears: long, floppy, darker gold, one flipped back by the blast.
polygonO([[398, 252], [322, 300], [306, 452], [344, 540], [404, 520],
          [424, 380]], GOLD_DARK, 7);
polygonO([[626, 252], [702, 300], [724, 420], [700, 512], [632, 500],
          [600, 380]], GOLD_DARK, 7);
arc(362, 420, 30, 96, Math.PI * 0.7, Math.PI * 1.3, 6,
  [...GOLD_DEEP, 0.65]);
arc(662, 410, 30, 88, Math.PI * 1.7, Math.PI * 2.3, 6,
  [...GOLD_DEEP, 0.65]);
puff(330, 520, 24, 515); // fluff stuck to the left ear tip

// Head held high. This is a face that has never seen a cushion.
ellipseO(512, 318, 158, 142,
  (qx, qy) => mix(GOLD_LIGHT, GOLD, Math.min(1, (qy - 190) / 260)), 7);
// Cheek feathering.
polygon([[398, 372], [372, 432], [412, 440], [398, 486], [448, 462],
         [442, 396]], GOLD);
polygon([[626, 372], [652, 432], [612, 440], [626, 486], [576, 462],
         [582, 396]], GOLD);
// Pale blaze up the forehead.
polygon([[512, 196], [544, 300], [512, 352], [480, 300]],
  [...CREAM, 0.55]);

// Muzzle: broad, cream, with the smuggest closed smile in the county.
ellipseO(512, 396, 92, 66, CREAM, 6);
ellipseO(512, 362, 40, 28, NOSE, 5);
ellipse(496, 352, 14, 8, [255, 255, 255, 0.75]); // nose shine
capsule(512, 388, 512, 408, 5, INK);
// Asymmetric smirk: one corner lifted, the other serene.
arc(478, 408, 36, 24, Math.PI * 0.08, Math.PI * 0.62, 6, INK);
arc(548, 404, 38, 28, Math.PI * 0.42, Math.PI * 0.98, 6, INK);
circle(584, 420, 6, INK); // the smirk's full stop
// A single incriminating tuft stuck to the corner of the mouth.
puff(596, 428, 20, 606);
// Cheek blush, faintly guilty.
ellipse(416, 392, 30, 18, [...BLUSH, 0.55]);
ellipse(608, 392, 30, 18, [...BLUSH, 0.55]);

// Eyes fixed hard left at something fascinating that is not a cushion.
for (const ex of [448, 576]) {
  ellipseO(ex, 306, 34, 38, [255, 255, 255], 6);
  circle(ex - 17, 298, 16, NOSE); // pupils dragged left and up
  circle(ex - 22, 291, 6, [255, 255, 255]);
  arc(ex, 292, 34, 26, Math.PI * 1.12, Math.PI * 1.88, 6, GOLD_DARK);
  arc(ex, 282, 36, 30, Math.PI * 1.08, Math.PI * 1.92, 7, INK);
}
// Brows: one raised in injured innocence, one flat with disdain.
arc(448, 252, 42, 26, Math.PI * 1.12, Math.PI * 1.88, 8, GOLD_DEEP);
capsule(534, 262, 618, 254, 8, GOLD_DEEP);
// Forehead wrinkles of a dog protesting too much.
arc(512, 232, 58, 22, Math.PI * 1.15, Math.PI * 1.85, 4,
  [...GOLD_DEEP, 0.55]);

// The fluff hat: a perfect little pile balanced on top of his head.
puff(512, 168, 52, 111);
puff(462, 190, 34, 222);
puff(562, 190, 34, 333);
// Ironic sparkles of innocence around the halo of stuffing.
sparkle(372, 196, 24);
sparkle(656, 180, 28);
sparkle(700, 300, 18);
sparkle(330, 316, 16);
puff(238, 470, 20, 2718); // one last puff settling on the armrest

// Right front leg raised: palm out, "stop — I know nothing."
capsuleO(584, 584, 690, 500, 36, GOLD, 6);
ellipseO(722, 466, 52, 60, GOLD_LIGHT, 6); // the raised paw, pad to us
ellipse(722, 488, 27, 21, [196, 120, 104]); // main pad
for (const [tx, ty] of [[686, 442], [714, 426], [744, 426], [766, 446]]) {
  ellipseO(tx, ty, 13, 16, [196, 120, 104], 3); // toe beans
}

// --- fluff absolutely everywhere --------------------------------------
// Airborne puffs still settling from the explosion.
for (const [fx, fy, fr, fs] of [
  [150, 300, 34, 11], [250, 190, 26, 12], [780, 150, 30, 13],
  [880, 260, 38, 14], [120, 430, 28, 15], [910, 420, 26, 16],
  [300, 110, 22, 17], [700, 90, 24, 18], [196, 560, 24, 19],
  [848, 560, 22, 20], [420, 84, 18, 21], [604, 70, 16, 22],
]) puff(fx, fy, fr, fs * 101);
// Puffs colonising the sofa arms and back.
puff(146, 486, 44, 3131);
puff(878, 486, 44, 4141);
puff(238, 368, 30, 5151);
puff(786, 368, 30, 6161);
drift(252, 646, 52, 27, 717, 3);
drift(772, 646, 52, 27, 818, 3);
// The great drift across the floor in front of the sofa.
drift(512, 906, 320, 40, 919, 11);
drift(512, 962, 390, 38, 1020, 11);
puff(96, 952, 40, 1121);
puff(930, 952, 40, 1222);
puff(180, 862, 30, 1323);
puff(844, 862, 30, 1424);
// Fine airborne fibres drifting through the light.
{
  const rand = rng(20261215);
  for (let i = 0; i < 130; i++) {
    const x = 40 + rand() * 944;
    const y = 40 + rand() * 760;
    const r = 2 + rand() * 4.5;
    circle(x, y, r, [...FLUFF, 0.35 + rand() * 0.5]);
  }
}
// A chewed cushion tag on the floor: the smoking gun, ignored.
polygonO([[756, 902], [816, 890], [826, 924], [766, 936]],
  [250, 246, 232], 4);
capsule(772, 910, 808, 902, 3, [150, 140, 120]);
capsule(776, 922, 806, 916, 3, [150, 140, 120]);

// Gentle vignette to keep the eye on the accused.
rect(0, 0, SIZE, SIZE, (qx, qy) => {
  const d = Math.hypot(qx - 512, qy - 500) / 780;
  return [24, 34, 36, Math.max(0, d - 0.74) * 0.55];
});

// --- PNG encoding (Node stdlib only) ----------------------------------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// Average the supersampled canvas down to the final size.
const raw = Buffer.alloc(SIZE * (1 + SIZE * 3));
for (let y = 0; y < SIZE; y++) {
  const row = y * (1 + SIZE * 3);
  raw[row] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          sum += px[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
        }
      }
      raw[row + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // colour type: truecolour RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

if (png.length > 1024 * 1024) {
  throw new Error(`entry.png is ${png.length} bytes, over the 1 MiB gate`);
}
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${SIZE}x${SIZE}, ` +
  `${png.length} bytes)`);
