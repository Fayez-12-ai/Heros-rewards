// Run: node --test tests/store.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../site/js/content.js";
import * as S from "../site/js/store.js";

const day = n => { const d = new Date(Date.UTC(2026, 11, 28)); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
/* The old app's own arithmetic, to compare against */
const oldAward = (k, p) => { const a = S.levelInfo(k.xp).l; k.xp += p; k.stars += p; const b = S.levelInfo(k.xp).l; if (b > a) k.stars += 10 * (b - a); };
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
function oldFamily(kidsN = 3) {
  const old = { v: 2, lang: "ar", pinHash: "a".repeat(64), games: { on: true, cap: 30 }, hidden: ["b1"], custom: [{ id: "u1", icon: "⭐", title: "قطة", cat: "social", pts: 10, type: "main", kid: "all" }], rewards: [{ id: "r1", icon: "📱", en: "x", ar: "س", cost: 60 }], kids: [], log: [], redeem: [] };
  for (let i = 0; i < kidsN; i++) {
    const k = { id: "kid" + i, name: "K" + i, age: 7, avatar: "🦁", xp: 0, stars: 0, seen: 1 }; old.kids.push(k);
    for (let j = 0; j < 40; j++) oldAward(k, 15);                       // history already pruned from the log
    for (let d = 45; d >= 0; d--) for (const x of ["b1", "b2", "b3"]) { const s = d === 0 && x === "b3" ? "p" : "a"; old.log.push({ id: `e${i}${d}${x}`, k: k.id, t: x, d: day(d), day: day(d), s, p: 15, c: "smart" }); if (s === "a") oldAward(k, 15); }
    for (let r = 0; r < 4; r++) { const c = 60 + rnd(50); k.stars -= c; old.redeem.push({ id: `rd${i}${r}`, k: k.id, title: "x", cost: c, day: day(r), given: r > 1 }); }
  }
  return old;
}
const totals = raw => S.view(raw).kids.map(k => [k.id, k.stars, k.xp]);

test("moving the old data keeps every star, XP and entry", () => {
  const old = oldFamily(), raw = S.fromLegacy(old, "ar", 5), v = S.view(raw);
  assert.deepEqual(totals(raw), old.kids.map(k => [k.id, k.stars, k.xp]));
  assert.equal(v.log.length, old.log.length); assert.equal(v.redeem.length, old.redeem.length);
  assert.equal(v.custom.length, 1); assert.deepEqual(v.hidden, ["b1"]); assert.equal(v.pinHash, old.pinHash);
});
test("awards match the old arithmetic, including level-up stars", () => {
  const k = { xp: 0, stars: 0 }; let raw = S.fresh("ar"); raw.kids.a = { name: "A", age: 7, avatar: "🦁", base: { xp: 0, stars: 0 } };
  for (let i = 0; i < 300; i++) { const p = 5 + rnd(45); oldAward(k, p); raw = S.applyOps(raw, [[["log", "e" + i], S.packEntry({ k: "a", t: "b1", d: day(1), day: day(1), p, c: "smart" })], [["ok", "e" + i], p]]); }
  assert.deepEqual(totals(raw), [["a", k.stars, k.xp]]);
});
test("the same approval applied twice counts once, and approval beats withdrawal", () => {
  let raw = S.fromLegacy(oldFamily(1), "ar", 5); const e = S.view(raw).log.find(x => x.s === "p"), ok = [[["ok", e.id], e.p]];
  const once = totals(S.applyOps(raw, ok));
  assert.deepEqual(totals(S.applyOps(S.applyOps(raw, ok), ok)), once);
  assert.deepEqual(totals(S.applyOps(S.applyOps(raw, ok), [[["off", e.id], true]])), once);
  assert.deepEqual(totals(S.applyOps(S.applyOps(raw, [[["off", e.id], true]]), ok)), once);
});
test("folding old entries never changes the totals", () => {
  let raw = S.fromLegacy(oldFamily(), "ar", 5); const before = totals(raw), n = Object.keys(raw.log).length;
  for (const cut of [day(40), day(20), day(1)]) { raw = S.applyOps(raw, S.compactOps(raw, cut)); assert.deepEqual(totals(raw), before); }
  assert.ok(Object.keys(raw.log).length < n / 10); assert.equal(S.view(raw).log.filter(e => e.s === "p").length, 3);
  assert.deepEqual(S.compactOps(raw, day(1)), []);
});
test("a late write from an old app adds only what is new, once", () => {
  const old = oldFamily(1); let raw = S.fromLegacy(old, "ar", 5);
  raw = S.applyOps(raw, [[["log", "new1"], S.packEntry({ k: "kid0", t: "bonus:effort", d: day(0), day: day(0), p: 10, c: "smart" })], [["ok", "new1"], 10], [["rewards", "r1"], { gone: true }]]);
  const before = totals(raw)[0];
  old.log.push({ id: "late", k: "kid0", t: "b2x", d: day(0), day: day(0), s: "a", p: 20, c: "smart" }); oldAward(old.kids[0], 20);
  raw = S.applyOps(raw, S.importOps(raw, old, 9, day(40))); const after = totals(raw)[0];
  assert.equal(after[2], before[2] + 20); assert.equal(raw.legacy, 9); assert.equal(S.view(raw).rewards.length, 0);
  assert.deepEqual(totals(S.applyOps(raw, S.importOps(raw, old, 10, day(40))))[0], after);
});
test("folded purchases are not brought back by an old app", () => {
  const old = oldFamily(1); old.redeem.push({ id: "past", k: "kid0", title: "x", cost: 50, day: day(44), given: true }); old.kids[0].stars -= 50;
  let raw = S.fromLegacy(old, "ar", 5); raw = S.applyOps(raw, S.compactOps(raw, day(42))); const t0 = totals(raw);
  assert.deepEqual(totals(S.applyOps(raw, S.importOps(raw, old, 9, day(40)))), t0);
});
test("backup restores the same family, without the PIN; bad files are refused", () => {
  const raw = S.fromLegacy(oldFamily(), "ar", 5), file = JSON.parse(JSON.stringify(S.toBackup(raw)));
  assert.ok(!JSON.stringify(file).includes(raw.pinHash));
  const other = S.fresh("en"); other.pinHash = "b".repeat(64); const back = S.applyOps(other, S.backupOps(file));
  assert.deepEqual(totals(back), totals(raw)); assert.equal(back.pinHash, other.pinHash);
  for (const bad of [null, [], {}, { app: "kids-rewards", v: 3, data: {} }, { app: "x", v: 3, data: file.data }]) assert.equal(S.backupOps(bad), null);
});
test("age follows the date of birth, with old records still working", () => {
  assert.equal(S.ageOn("2020-12-29", "2026-12-28"), 5); assert.equal(S.ageOn("2020-12-29", "2026-12-29"), 6); assert.equal(S.ageOn("2020-02-29", "2026-03-01"), 6);
  for (const bad of ["", null, "2020-13-01", "x"]) assert.ok(Number.isNaN(S.ageOn(bad, "2026-12-28")));
  const raw = S.fresh("ar"); raw.kids = { a: { name: "A", age: 5, born: "2020-12-29" }, b: { name: "B", age: 7 } };
  assert.deepEqual(S.view(raw, "2026-12-28").kids.map(k => k.age), [5, 7]); assert.deepEqual(S.view(raw, "2027-12-30").kids.map(k => k.age), [7, 7]);
});
test("a changed built-in task: applied here, invisible to 1.3, original can come back", () => {
  let raw = S.fresh("ar"); raw.kids = { a: { name: "A", age: 5 } };
  const id = CATALOG[0].id; raw = S.applyOps(raw, [[["custom", id], { icon: "🦷", pts: 25, type: "side", kid: "gone-child", name: "x" }]]);
  const v = S.view(raw); assert.deepEqual(v.edits[id], { icon: "🦷", cat: CATALOG[0].cat, pts: 25, type: "side", kid: "all", title: "x" });
  assert.ok(!v.custom.some(c => c.id === id)); assert.equal(raw.custom[id].title, undefined);
  assert.deepEqual(S.view(S.applyOps(raw, [[["custom", id], S.DEL]])).edits[id], undefined);
});
test("broken data does not break the screens", () => {
  assert.doesNotThrow(() => S.view(S.clean({ kids: { a: null, b: { name: 5 }, "<img>": { name: "x", age: 3 } }, log: { a: 5, b: "x|y" }, ok: { zz: 5 }, redeem: [], games: "x" })));
  assert.equal(S.view(S.clean({ kids: { "<img>": { name: "x", age: 3 } } })).kids.length, 0);
});
