/* ---------- INTRO: problem (0–13.08s) → reveal (13.08–22.2s) ---------- */
var D = 22.2;
var I = app.project.items.addComp("Intro", 1080, 1920, 1, D, 30); I.motionBlur = true;
var PEND = 13.5;

/* --- problem scene --- */
var pbg = bg(I, "problem bg", [540, 900], C.cream, C.creamDeep); life(pbg, 0, PEND);

var room = shape(I, "room", "rect", { size: [960, 940], r: 56, fill: C.white, x: 540, y: 970 }); hard(room, 12);
var fl1 = shape(I, "floor", "rect", { size: [954, 240], r: 52, fill: C.floor, x: 540, y: 1320 });
var fl2 = shape(I, "floor top", "rect", { size: [954, 120], fill: C.floor, x: 540, y: 1260 });
var fl3 = shape(I, "floor line", "rect", { size: [954, 6], fill: C.ink, x: 540, y: 1200 });
var roomParts = [room, fl1, fl2, fl3];

var toys = [["bear", 166, 1366, -20], ["puzzle", 406, 1354, 0], ["car", 586, 1374, 15], ["sock", 674, 1362, 0]], toyL = [];
for (var i = 0; i < toys.length; i++) { var tl = img(I, toys[i][0], toys[i][1], toys[i][2], 96, toys[i][3]); pop(tl, .55 + i * .08); toyL.push(tl); }
var kid = img(I, "kid", 256, 1224, 200); pop(kid, .45);
var phone = img(I, "phone", 368, 1228, 92); pop(phone, .62);
T(phone, "Rotation").expression = "value + 7*Math.sin(time*5)";
var mom = img(I, "woman", 822, 1180, 240); pop(mom, .35);
var outline = shape(I, "room outline", "rect", { size: [960, 940], r: 56, stroke: C.ink, sw: 6, x: 540, y: 970 });
roomParts.push(outline);
for (var i = 0; i < roomParts.length; i++) { keys(T(roomParts[i], "Opacity"), [[0, 0], [.35, 100]], 40); }

/* battery: outline + draining fill */
var bnub = shape(I, "batt nub", "rect", { size: [10, 28], r: 3, fill: C.ink, x: 780, y: 592 });
var bout = shape(I, "batt", "rect", { size: [172, 80], r: 16, fill: C.white, stroke: C.ink, sw: 6, x: 874, y: 592 });
var bfill = I.layers.addShape(); bfill.name = "batt fill";
var bg1 = bfill.property("Contents").addProperty("ADBE Vector Group");
var br = bg1.property("Contents").addProperty("ADBE Vector Shape - Rect"); br.property("Size").setValue([148, 56]); br.property("Roundness").setValue(8); br.property("Position").setValue([-74, 0]);
var bf = bg1.property("Contents").addProperty("ADBE Vector Graphic - Fill");
T(bfill, "Position").setValue([874 + 74, 592]);
keys(T(bfill, "Scale"), [[7.1, [100, 100]], [8.3, [20, 100]]], 60);
var bcol = bf.property("Color"); bcol.setValueAtTime(0, C.leaf); bcol.setValueAtTime(7.5, C.sun); bcol.setValueAtTime(7.9, C.coral);
for (var k = 1; k <= 3; k++) bcol.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD);
var batt = [bnub, bout, bfill];
for (var i = 0; i < batt.length; i++) keys(T(batt[i], "Opacity"), [[.4, 0], [.7, 100]], 40);

/* moods + zz */
function mood(name, emoji, x, y) {
  var c = app.project.items.addComp(name, 150, 150, 1, D, 30);
  shape(c, "disc", "ellipse", { size: [124, 124], fill: C.white, stroke: C.ink, sw: 6, x: 75, y: 70 });
  img(c, emoji, 75, 70, 84);
  var l = I.layers.add(c); T(l, "Position").setValue([x, y]); hard(l, 6); l.base = 100; return l;
}
var pm = mood("mood worried", "worried", 628, 1078); pop(pm, 3.8); life(pm, 3.8, 7.6);
var pm2 = mood("mood weary", "weary", 628, 1078); pop(pm2, 7.6); life(pm2, 7.6, PEND);
T(pm2, "Rotation").expression = "value + 6*Math.sin(time*8)";
var km = mood("mood eyeroll", "eyeroll", 420, 1040); pop(km, 9.0); life(km, 9.0, PEND);
var zz = img(I, "zz", 300, 1010, 90); pop(zz, 9.25); life(zz, 9.25, PEND);
T(zz, "Position").expression = "[value[0] + 6*Math.sin(time*2), value[1] - 14*Math.abs(Math.sin(time*3))]";

/* speech bubbles */
var B = [["رتّب غرفتك!", 960, 600, 2.15], ["صلِّ في وقتك!", 780, 740, 3.65], ["اترك الجوال!", 920, 880, 5.15]];
for (var i = 0; i < B.length; i++) {
  var bc = bubbleComp("bubble " + (i + 1), B[i][0], D);
  var bl = I.layers.add(bc.comp); bl.base = 100;
  T(bl, "Anchor Point").setValue([bc.W - 86, bc.H - 20]);           /* scale from the tail */
  T(bl, "Position").setValue([B[i][1] - 74, B[i][2] + 12 + 112 + 44]);
  hard(bl, 8); pop(bl, B[i][3]);
  T(bl, "Rotation").expression = "time > 6.8 ? value + 3*Math.sin(time*7+" + i + ") : value";
  T(bl, "Scale").expression = "if (time > 6.8) { var k = 1 + .045*Math.sin(time*9+" + i * 2 + "); [value[0]*k, value[1]*k]; } else value";
  life(bl, null, PEND);
}

/* titles */
var chip = pillComp("chip problem", "المشكلة", { size: 40, fg: C.white, bg: C.ink, padX: 38, h: 72, dur: D });
var chipL = I.layers.add(chip.comp); T(chipL, "Position").setValue([540, 150]); chipL.base = 100; pop(chipL, .1); life(chipL, null, PEND);
var title = txt(I, "كل يوم… نفس القصة", BALOO, 92, C.ink, 540, 288);
fadeUp(title, .2, 40, .55); blur(title, [[.2, 30], [.75, 0]]); life(title, null, PEND);
var tired = txt(I, "أوامر كثيرة… وتعب أكثر", BALOO, 72, C.coral, 540, 1580);
fadeUp(tired, 7.3, 50, .5); T(tired, "Rotation").expression = "time > 7.8 ? value + 1.5*Math.sin(time*10) : value"; life(tired, 7.3, PEND);

/* camera push-in + nervous shake, and a draining tint, on adjustment layers */
var cam = I.layers.addSolid([1, 1, 1], "camera move", 1080, 1920, 1); cam.adjustmentLayer = true; life(cam, 0, PEND);
var tf = cam.property("Effects").addProperty("Transform");
var tfn = []; for (var i = 1; i <= tf.numProperties; i++) tfn.push(tf.property(i).name); writeLn("Transform: " + tfn.join(" | "));
keys(tf.property("Scale Height"), [[0, 100], [12.6, 109]], 30); keys(tf.property("Scale Width"), [[0, 100], [12.6, 109]], 30);
tf.property("Position").expression = "var k = Math.max(0, Math.min(1, (time-6.9)/.6)); [value[0] + k*7*Math.sin(time*23), value[1] + k*5*Math.cos(time*19)]";
var dull = I.layers.addSolid([1, 1, 1], "drain colour", 1080, 1920, 1); dull.adjustmentLayer = true; life(dull, 0, PEND);
var tn = dull.property("Effects").addProperty("Tint"); keys(tn.property("Amount to Tint"), [[7.4, 0], [10.5, 35]], 50);

/* star wipe into the reveal */
var sw1 = starWipe(I, 12.65, C.sun); life(sw1, 12.65, 13.9); keys(T(sw1, "Opacity"), [[13.45, 100], [13.85, 0]], 50);

/* --- reveal scene (13.08s → ) --- */
var R0 = 13.08;
var rbg = bg(I, "reveal bg", [540, 650], C.sunLight, C.sunDeep); life(rbg, 13.3, D);
var rb = sunburst(I, 13.3); life(rb, 13.3, D);
rbg.moveAfter(sw1); rb.moveAfter(sw1);

var halo = shape(I, "halo", "ellipse", { size: [520, 520], fill: C.white, x: 540, y: 620, op: 0 });
blur(halo, [[0, 70]]); keys(T(halo, "Opacity"), [[13.5, 0], [14.0, 70]], 40);
T(halo, "Scale").expression = "var k = 1 + .07*Math.sin(time*2.4); [value[0]*k, value[1]*k]"; life(halo, 13.4, D);

/* orbiting rewards (behind the logo) */
var orb = [["trophy", 0], ["gift", 1.57], ["game", 3.14], ["medal", 4.71]];
for (var i = 0; i < orb.length; i++) {
  var ol = img(I, orb[i][0], 540, 620, 116); var ph = orb[i][1];
  T(ol, "Position").expression = "var a = time*.85 + " + ph + "; [540 + Math.cos(a)*350, 620 + Math.sin(a)*250]";
  T(ol, "Scale").expression = "var a = time*.85 + " + ph + "; var s = " + ol.base.toFixed(3) + "*(.88 + .2*Math.sin(a)); [s, s]";
  T(ol, "Rotation").expression = "12*Math.sin(time*2 + " + ph + ")";
  keys(T(ol, "Opacity"), [[14.0 + i * .15, 0], [14.4 + i * .15, 100]], 40); life(ol, 14.0, D);
}

var logo = I.layers.add(logoComp("logo intro", D)); logo.threeDLayer = true; logo.base = 100;
T(logo, "Position").setValue([540, 620, 0]); hard(logo, 16);
pop(logo, 13.45); keys(T(logo, "Y Rotation"), [[13.45, -180], [14.15, 0]], 60); keys(T(logo, "Z Rotation"), [[13.45, -40], [14.2, 0]], 60);
T(logo, "Position").expression = "time > 14.4 ? [value[0], value[1] + 10*Math.sin((time-14.4)*2.2), value[2]] : value";
life(logo, 13.45, D);

burst(I, 13.75, 540, 620, ["star", "sparkles", "glowstar"], 14, 520, 90, 200);

var rt = txt(I, "مكافآت الأبطال", BALOO, 140, C.ink, 540, 1035); rt.base = 100;
pop(rt, 15.25); blur(rt, [[15.25, 24], [15.6, 0]]); life(rt, 15.25, D);
var rs = txt(I, "العادات الحسنة… مغامرة ممتعة!", READEX, 56, C.ink, 540, 1160); fadeUp(rs, 17.0, 40, .55); life(rs, 17.0, D);

/* subtitles on top */
for (var i = 0; i < SUBS_INTRO.length; i++) sub(I, i, SUBS_INTRO[i], D);
writeLn("intro layers: " + I.numLayers);
