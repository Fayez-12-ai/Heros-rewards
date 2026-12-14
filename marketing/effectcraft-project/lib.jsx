/* ---------- shared helpers (After Effects-style object model) ---------- */
var C = {
  ink: [0.086, 0.196, 0.29], sun: [1, 0.761, 0.2], cream: [1, 0.965, 0.898], coral: [0.949, 0.345, 0.29],
  leaf: [0.118, 0.604, 0.388], grape: [0.427, 0.298, 0.878], white: [1, 1, 1], floor: [0.953, 0.89, 0.78],
  sunLight: [1, 0.84, 0.42], sunDeep: [1, 0.69, 0.12], creamDeep: [0.98, 0.9, 0.78]
};
var BALOO = "BalooBhaijaan2-ExtraBold", READEX = "ReadexPro-SemiBold", READEXM = "ReadexPro-Medium";

function T(l, n) { return l.property("Transform").property(n); }
var ITEMS = {};
function imp(n) { if (!ITEMS[n]) ITEMS[n] = app.project.importFile(new ImportOptions(new File(ASSETS + "/" + n + ".png"))); return ITEMS[n]; }
function sv(l, s) { return l.threeDLayer ? [s, s, s] : [s, s]; }

function setText(l, font, size, color) {
  var d = l.property("Source Text").value;
  d.font = font; d.fontSize = size; d.fillColor = color; d.justification = ParagraphJustification.CENTER_JUSTIFY;
  l.property("Source Text").setValue(d);
}
var SCR = app.project.items.addComp("_measure", 2000, 600, 1, 1, 30);
function measure(str, font, size) {
  var l = SCR.layers.addText(str); setText(l, font, size, [0, 0, 0]);
  var r = l.sourceRectAtTime(0, false); var o = { width: r.width, height: r.height }; l.remove(); return o;
}
function txt(c, str, font, size, color, x, y) {
  var l = c.layers.addText(str); setText(l, font, size, color);
  var r = l.sourceRectAtTime(0, false);
  T(l, "Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]);
  T(l, "Position").setValue([x, y]); l.name = str.substr(0, 20); return l;
}
function img(c, n, x, y, size, rot) {
  var l = c.layers.add(imp(n)); var s = size / 512 * 100;
  T(l, "Scale").setValue([s, s]); T(l, "Position").setValue([x, y]); if (rot) T(l, "Rotation").setValue(rot);
  l.name = n; l.base = s; return l;
}
function shape(c, name, kind, o) {
  var l = c.layers.addShape(); l.name = name;
  var g = l.property("Contents").addProperty("ADBE Vector Group"); var cs = g.property("Contents"), sh;
  if (kind == "rect") { sh = cs.addProperty("ADBE Vector Shape - Rect"); sh.property("Size").setValue(o.size); sh.property("Roundness").setValue(o.r || 0); }
  else if (kind == "ellipse") { sh = cs.addProperty("ADBE Vector Shape - Ellipse"); sh.property("Size").setValue(o.size); }
  else {
    sh = cs.addProperty("ADBE Vector Shape - Star"); sh.property("Type").setValue(1);
    sh.property("Points").setValue(o.points); sh.property("Outer Radius").setValue(o.outer); sh.property("Inner Radius").setValue(o.inner);
  }
  if (o.stroke) { var st = cs.addProperty("ADBE Vector Graphic - Stroke"); st.property("Color").setValue(o.stroke); st.property("Stroke Width").setValue(o.sw || 6); }
  if (o.fill) { var f = cs.addProperty("ADBE Vector Graphic - Fill"); f.property("Color").setValue(o.fill); l.fillProp = f.property("Color"); }
  T(l, "Position").setValue([o.x, o.y]); if (o.rot) T(l, "Rotation").setValue(o.rot);
  if (o.op !== undefined) T(l, "Opacity").setValue(o.op);
  return l;
}
function hard(l, d) {
  var e = l.property("Effects").addProperty("Drop Shadow");
  e.property("Shadow Color").setValue([C.ink[0], C.ink[1], C.ink[2], 1]); e.property("Opacity").setValue(100);
  e.property("Direction").setValue(180); e.property("Distance").setValue(d || 8); e.property("Softness").setValue(0);
}
function soft(l, d, op) {
  var e = l.property("Effects").addProperty("Drop Shadow");
  e.property("Shadow Color").setValue([0, 0, 0, 1]); e.property("Opacity").setValue(op || 30);
  e.property("Direction").setValue(180); e.property("Distance").setValue(d || 10); e.property("Softness").setValue(24);
}
function blur(l, keysArr) { var e = l.property("Effects").addProperty("Gaussian Blur"); keys(e.property("Blurriness"), keysArr); return e; }
function ramp(l, a, ca, b, cb) {
  var e = l.property("Effects").addProperty("Gradient Ramp");
  e.property("Start of Ramp").setValue(a); e.property("Start Color").setValue([ca[0], ca[1], ca[2], 1]);
  e.property("End of Ramp").setValue(b); e.property("End Color").setValue([cb[0], cb[1], cb[2], 1]);
  e.property("Ramp Shape").setValue(2);
}

/* keyframes with eases */
function EZ(n, inf, sp) { var a = []; for (var i = 0; i < n; i++) a.push(new KeyframeEase(sp || 0, inf)); return a; }
function ezk(p, k, i, o) {
  for (var d = 1; d <= 3; d++) { try { p.setTemporalEaseAtKey(k, EZ(d, i), EZ(d, o)); return; } catch (e) { } }
}
function keys(p, arr, inf) {
  for (var i = 0; i < arr.length; i++) p.setValueAtTime(arr[i][0], arr[i][1]);
  if (inf !== false) for (var k = 1; k <= p.numKeys; k++) ezk(p, k, inf || 66, inf || 66);
}
function life(l, a, b) { if (a !== undefined && a !== null) l.inPoint = a; if (b !== undefined && b !== null) l.outPoint = b; }
function pop(l, t, b) {
  b = b || l.base || 100;
  keys(T(l, "Scale"), [[t, sv(l, 0)], [t + .22, sv(l, b * 1.14)], [t + .34, sv(l, b * .95)], [t + .46, sv(l, b)]], 50);
  keys(T(l, "Opacity"), [[t, 0], [t + .08, 100]], false);
}
function fadeUp(l, t, dy, d) {
  d = d || .5; var p = T(l, "Position"), v = p.value;
  keys(p, [[t, [v[0], v[1] + dy]], [t + d, [v[0], v[1]]]], 75);
  keys(T(l, "Opacity"), [[t, 0], [t + d * .7, 100]], 40);
}
function fadeOut(l, t, d) { keys(T(l, "Opacity"), [[t, 100], [t + (d || .4), 0]], 50); }

/* precomps: speech bubble, pill/chip, logo badge */
function bubbleComp(name, str, dur) {
  var m = measure(str, READEX, 52); var w = Math.round(m.width + 76), h = 112, W = w + 24, H = h + 64;
  var c = app.project.items.addComp(name, W, H, 1, dur, 30), cx = W / 2, cy = 12 + h / 2, tx = W - 12 - 74;
  shape(c, "tail", "rect", { size: [44, 44], fill: C.white, stroke: C.ink, sw: 6, x: tx, y: 12 + h, rot: 45 });
  shape(c, "body", "rect", { size: [w, h], r: 44, fill: C.white, stroke: C.ink, sw: 6, x: cx, y: cy });
  shape(c, "patch", "rect", { size: [46, 12], fill: C.white, x: tx, y: 12 + h - 2 });
  txt(c, str, READEX, 52, C.ink, cx, cy - 2);
  return { comp: c, W: W, H: H };
}
function pillComp(name, str, o) {
  var font = o.font || READEX, size = o.size || 42, padX = o.padX || 34, h = o.h || 84, icon = o.icon, isz = o.isz || size * 1.15;
  var m = measure(str, font, size);
  var w = Math.round(m.width + padX * 2 + (icon ? isz + 14 : 0)), W = w + 20, H = h + 24;
  var c = app.project.items.addComp(name, W, H, 1, o.dur, 30), cx = W / 2, cy = 10 + h / 2;
  shape(c, "body", "rect", { size: [w, h], r: o.r === undefined ? h / 2 : o.r, fill: o.bg, stroke: o.stroke, sw: o.sw || 6, x: cx, y: cy });
  var shift = icon ? (isz + 14) / 2 : 0;
  txt(c, str, font, size, o.fg, cx - shift, cy - 1);
  if (icon) img(c, icon, cx + w / 2 - padX - isz / 2 + 6, cy, isz);
  return { comp: c, W: W, H: H };
}
function logoComp(name, dur, emoji) {
  var c = app.project.items.addComp(name, 430, 430, 1, dur, 30);
  shape(c, "disc", "ellipse", { size: [380, 380], fill: C.white, stroke: C.ink, sw: 10, x: 215, y: 205 });
  img(c, emoji || "star", 215, 200, 236);
  return c;
}
function sub(c, i, cue, dur) {
  var p = pillComp("sub" + i, cue.text, { font: READEXM, size: 44, fg: C.white, bg: C.ink, padX: 36, h: 92, r: 32, dur: dur });
  var l = c.layers.add(p.comp); T(l, "Position").setValue([540, 1820]); T(l, "Opacity").setValue(94);
  life(l, cue.a, cue.b); l.name = "sub " + cue.text.substr(0, 14); return l;
}

/* motion recipes */
function burst(c, t, x, y, names, n, dist, size, spin) {
  for (var i = 0; i < n; i++) {
    var a = i / n * Math.PI * 2 + ((i * 7) % 5) * .09, d = dist * (.65 + .35 * (((i * 37) % 10) / 10));
    var s0 = size * (.65 + .35 * (((i * 53) % 10) / 10));
    var l = img(c, names[i % names.length], x, y, s0); var b = l.base;
    var p = T(l, "Position"); p.setValueAtTime(t, [x, y]); p.setValueAtTime(t + 1.05, [x + Math.cos(a) * d, y + Math.sin(a) * d + 70]);
    ezk(p, 1, 5, 5); ezk(p, 2, 92, 92);
    keys(T(l, "Scale"), [[t, [0, 0]], [t + .14, [b, b]], [t + .75, [b, b]], [t + 1.1, [0, 0]]], 40);
    keys(T(l, "Rotation"), [[t, 0], [t + 1.1, (i % 2 ? 1 : -1) * (spin || 160)]], false);
    l.motionBlur = true; life(l, t, t + 1.15);
  }
}
function starWipe(c, t, color) {
  var l = shape(c, "star wipe", "star", { points: 5, outer: 200, inner: 92, fill: color, x: 540, y: 960 });
  keys(T(l, "Scale"), [[t, [0, 0]], [t + .7, [1500, 1500]]], false); ezk(T(l, "Scale"), 1, 70, 70); ezk(T(l, "Scale"), 2, 20, 20);
  keys(T(l, "Rotation"), [[t, -30], [t + .7, 110]], 60); l.motionBlur = true; return l;
}
function sunburst(c, t) {
  var l = shape(c, "sunburst", "star", { points: 18, outer: 2300, inner: 160, fill: C.white, x: 540, y: 700, op: 0 });
  T(l, "Rotation").expression = "time*7";
  keys(T(l, "Opacity"), [[t, 0], [t + .8, 22]], 50); return l;
}
function bg(c, name, a, ca, cb) { var l = c.layers.addSolid(ca, name, 1080, 1920, 1); ramp(l, a, ca, [540, 2100], cb); return l; }
