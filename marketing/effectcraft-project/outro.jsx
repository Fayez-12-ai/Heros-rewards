/* ---------- OUTRO: starts at 75.988s of the video, transparent until the star wipe covers it ---------- */
var OD = OUTRO_D;
var O = app.project.items.addComp("Outro", 1080, 1920, 1, OD, 30); O.motionBlur = true;

var w2 = starWipe(O, 0, C.sun); life(w2, 0, 1.2);
var obg = bg(O, "end bg", [540, 520], C.sunLight, C.sunDeep); life(obg, .62, OD);
var ob = sunburst(O, .62); T(ob, "Position").setValue([540, 470]); life(ob, .62, OD);

/* drifting sparkles */
for (var i = 0; i < 12; i++) {
  var x0 = 70 + (i * 83) % 940, per = 5 + (i % 4), ph = i * 1.37;
  var sp = img(O, i % 3 ? "sparkles" : "star", x0, 1900, 40 + (i * 13) % 34);
  T(sp, "Position").expression = "var u = ((time+" + ph + ") % " + per + ")/" + per + "; [" + x0 + " + 34*Math.sin(time*1.7+" + ph + "), 1980 - u*2100]";
  T(sp, "Opacity").expression = "var u = ((time+" + ph + ") % " + per + ")/" + per + "; Math.max(0, 75*Math.sin(u*Math.PI)) * Math.min(1, Math.max(0, time-1.4))";
  T(sp, "Rotation").expression = "time*" + (30 + i * 7);
  life(sp, 1.4, OD);
}

var oh = shape(O, "halo", "ellipse", { size: [520, 520], fill: C.white, x: 540, y: 470, op: 0 });
blur(oh, [[0, 70]]); keys(T(oh, "Opacity"), [[.8, 0], [1.3, 70]], 40);
T(oh, "Scale").expression = "var k = 1 + .07*Math.sin(time*2.4); [value[0]*k, value[1]*k]"; life(oh, .8, OD);

var ol = O.layers.add(logoComp("logo end", OD)); ol.threeDLayer = true; ol.base = 100;
T(ol, "Position").setValue([540, 470, 0]); hard(ol, 16);
pop(ol, .72); keys(T(ol, "Y Rotation"), [[.72, 180], [1.42, 0]], 60);
/* two stars fly in on "نجمةً بعد نجمة" and the logo pulses as each lands */
var S = T(ol, "Scale"); var bump = [5.05, 5.95];
for (var i = 0; i < 2; i++) { keys(S, [[bump[i], [100, 100, 100]], [bump[i] + .1, [114, 114, 114]], [bump[i] + .32, [100, 100, 100]]], 50); }
T(ol, "Z Rotation").expression = "6*Math.sin(time*2)";
life(ol, .72, OD);

burst(O, .7, 540, 470, ["party", "star", "sparkles", "glowstar"], 18, 640, 96, 240);

var ot = txt(O, "مكافآت الأبطال", BALOO, 140, C.ink, 540, 830); ot.base = 100;
pop(ot, 1.15); blur(ot, [[1.15, 24], [1.5, 0]]); life(ot, 1.15, OD);
var oe = txt(O, "Kids Rewards", BALOO, 62, C.ink, 540, 945); fadeUp(oe, 1.9, 30, .45); life(oe, 1.9, OD);
var og = txt(O, "نزرع العادات الحلوة، نجمة ورا نجمة", READEX, 50, C.ink, 540, 1045); fadeUp(og, 2.75, 36, .55); life(og, 2.75, OD);

var fly = [[4.3, 170], [5.2, 910]];
for (var i = 0; i < 2; i++) {
  var f = img(O, "glowstar", fly[i][1], 1300, 120); f.motionBlur = true; var t0 = fly[i][0];
  keys(T(f, "Position"), [[t0, [fly[i][1], 1300]], [t0 + .42, [(fly[i][1] + 540) / 2, 760]], [t0 + .75, [540, 470]]], 30);
  keys(T(f, "Scale"), [[t0, [0, 0]], [t0 + .15, [f.base, f.base]], [t0 + .62, [f.base, f.base]], [t0 + .78, [0, 0]]], 40);
  keys(T(f, "Rotation"), [[t0, 0], [t0 + .78, 360]], false); life(f, t0, t0 + .8);
  burst(O, t0 + .74, 540, 470, ["sparkles"], 6, 220, 50, 90);
}

/* feature chips */
var F = [["مجاني", "check", 395, 1185], ["بدون إعلانات", "noentry", 735, 1185], ["عربي و English", "globe", 365, 1300], ["للجوال والتابلت", "phone", 735, 1300]];
var chipsW = [];
for (var i = 0; i < F.length; i++) {
  var fc = pillComp("feat " + i, F[i][0], { size: 40, fg: C.ink, bg: C.white, stroke: C.ink, sw: 6, padX: 28, h: 78, icon: F[i][1], isz: 46, dur: OD });
  chipsW.push(fc.W);
}
/* lay out two chips per row, centred, 24px apart */
for (var r = 0; r < 2; r++) {
  var wa = chipsW[r * 2] - 20, wb = chipsW[r * 2 + 1] - 20, tot = wa + wb + 24, left = 540 - tot / 2;
  F[r * 2 + 1][2] = left + wb / 2; F[r * 2][2] = left + wb + 24 + wa / 2;   /* RTL: first chip on the right */
}
for (var i = 0; i < F.length; i++) {
  var comps = app.project.items; var fc2 = null;
  for (var j = 1; j <= comps.length; j++) { if (comps[j].name == "feat " + i) fc2 = comps[j]; }
  var fl = O.layers.add(fc2); T(fl, "Position").setValue([F[i][2], F[i][3]]); hard(fl, 6); fl.base = 100;
  pop(fl, 5.35 + i * .14); life(fl, 5.35, OD);
}

var cta = pillComp("cta", "جرّبه الحين ببلاش!", { font: BALOO, size: 60, fg: C.white, bg: C.grape, stroke: C.ink, sw: 6, padX: 48, h: 108, dur: OD });
var cl = O.layers.add(cta.comp); T(cl, "Position").setValue([540, 1450]); hard(cl, 8); cl.base = 100; pop(cl, 5.95);
T(cl, "Scale").expression = "if (time > 6.6) { var k = 1 + .045*Math.sin((time-6.6)*5); [value[0]*k, value[1]*k]; } else value";
life(cl, 5.95, OD);
var url = pillComp("url", "fayez-12-ai.github.io/Heros-rewards", { font: READEX, size: 38, fg: C.white, bg: C.ink, padX: 36, h: 76, r: 24, dur: OD });
var ul = O.layers.add(url.comp); T(ul, "Position").setValue([540, 1590]); fadeUp(ul, 6.5, 30, .45); life(ul, 6.5, OD);

for (var i = 0; i < SUBS_OUTRO.length; i++) sub(O, 100 + i, SUBS_OUTRO[i], OD);
writeLn("outro layers: " + O.numLayers);
