/* How a family is stored (v3) and how it becomes the `state` the screens use. Pure functions, no DOM, no Firebase.

   Every action writes only its own small fields, so two phones never overwrite each other:
     kids.<id>     {name, born?, age, avatar, theme?, seen, base:{xp, stars, c}, run?:{end, n}}   (deleted: {gone:true})
     log.<entry>   "kid|task|period|day|points|category"                    (what was claimed)
     ok.<entry>    stars given          -> approved. Approval always wins.
     off.<entry>   true                 -> withdrawn or not accepted
     redeem.<id>   {k, title, cost, day, given, ask?, ok?, no?}
                   ask: needs a parent's yes (from 1.5). ok: accepted. no: refused, so its stars are back. Accepting wins over refusing.
     custom.<id>, rewards.<id>, hidden.<task>, games, lang, pinHash, pinReset
   A family's change to a built-in task is kept as custom.<built-in id> with `name` (only if renamed) instead of `title`:
   versions before 1.4 skip entries without a title, so they go on showing the original.
   Stars and XP are never stored as a running total: they are base + approved entries - spending.
   base.c is the level curve the child is on: 2 = the harder one from 1.5. base without it is on the first curve until compactOps()
   moves it, which keeps the stars exactly and may lower the level.
   run = days in a row that ended on `end`, kept because the log itself only goes back KEEP_DAYS.
   A claim's id is made from kid + task + period, so the same task on two phones is one entry.
   Entries are short strings (not maps) because Firestore indexes every nested field and caps that per document. */
import { CATS, AVATARS, CATALOG, defaults } from "./content.js";
import { valid as validTheme } from "./theme.js";

export const DEL = { __op: "del" }, NOW = { __op: "now" };
export const KEEP_DAYS = 45;
const MAPS = ["kids", "log", "ok", "off", "custom", "rewards", "redeem", "hidden"];
const ID = /^[\w:-]{1,80}$/;
const BUILT = new Map(CATALOG.map(c => [c.id, c]));
const isMap = v => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, d = 0) => Number.isFinite(v) ? v : d;
const str = (v, n) => typeof v === "string" ? v.slice(0, n) : "";

const CURVE = 2;
/* Points needed to finish level l. Level 100 takes 106,920 points in all (33,066 on the first curve). */
export const needFor = (l, c = CURVE) => c === 1 ? 40 + 6 * (l - 1) : 100 + 20 * (l - 1);
export function levelInfo(xp, c = CURVE) { let l = 1, rem = xp; while (l < 100) { const n = needFor(l, c); if (rem < n) return { l, rem, need: n }; rem -= n; l++; } return { l: 100, rem: 0, need: 0 }; }
/* 10 bonus stars for every level gained between two XP totals */
const levelStars = (from, to, c) => 10 * (levelInfo(to, c).l - levelInfo(from, c).l);
const curveOf = base => base && base.c === CURVE ? CURVE : 1;
export const levelOf = kid => levelInfo(kid.xp, kid.c);

/* ---------- days in a row ---------- */
const dayBefore = day => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
const counts = e => !e.t.startsWith("game:");
/* Days in a row up to and including `day`, continuing into the stored run */
function rowOfDays(days, run, day) {
  let n = 0;
  for (;;) { if (run && run.end === day) return n + run.n; if (!days.has(day)) return n; n++; day = dayBefore(day); }
}
export function streakOf(kid, log, today) {
  const days = new Set(log.filter(e => e.k === kid.id && e.s === "a" && counts(e)).map(e => e.day));
  return rowOfDays(days, kid.run, today) || rowOfDays(days, kid.run, dayBefore(today));      // today may still be open
}
const cleanRun = r => isMap(r) && /^\d{4}-\d\d-\d\d$/.test(r.end || "") && r.n > 0 ? { end: r.end, n: Math.floor(num(r.n)) } : null;

export const claimId = (kid, task, period) => `${kid}_${task}_${period}`;
export const packEntry = e => [e.k, e.t, e.d, e.day, e.p, e.c].join("|");
function unpack(s) {
  if (typeof s !== "string") return null;
  const [k, t, d, day, p, c] = s.split("|");
  return ID.test(k) && ID.test(t || "") && /^w?\d{4}-\d\d-\d\d$/.test(d || "") && /^\d{4}-\d\d-\d\d$/.test(day || "") && CATS.includes(c) ? { k, t, d, day, p: num(Number(p)), c } : null;
}

export function fresh(lang) {
  const d = defaults(), rewards = {};
  d.rewards.forEach(({ id, ...r }) => { rewards[id] = r; });
  return { v: 3, lang: lang === "en" ? "en" : "ar", pinHash: "", games: { ...d.games }, kids: {}, log: {}, ok: {}, off: {}, custom: {}, rewards, redeem: {}, hidden: {}, legacy: 0 };
}
/* Make sure the shape is right whatever arrives. */
export function clean(raw, lang) {
  const f = fresh(lang), r = isMap(raw) ? raw : {}, out = { ...f, ...Object.fromEntries(Object.keys(f).filter(k => k in r).map(k => [k, r[k]])) };
  MAPS.forEach(m => { if (!isMap(out[m])) out[m] = {}; });
  if (!isMap(out.games)) out.games = f.games;
  out.games = { on: out.games.on !== false, cap: num(out.games.cap, 30) };
  out.lang = out.lang === "en" ? "en" : "ar"; out.pinHash = str(out.pinHash, 64); out.legacy = num(out.legacy); out.v = 3;
  if (isMap(r.pinReset) && typeof r.pinReset.hash === "string") out.pinReset = { hash: r.pinReset.hash, at: num(r.pinReset.at, Date.now()) };
  return out;
}

/* Age in whole years on a given day ("YYYY-MM-DD" both). Children added before 1.4 have only `age`. */
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const ageOn = (born, day) => !DATE.test(born || "") ? NaN : day.slice(0, 4) - born.slice(0, 4) - (day.slice(5) < born.slice(5) ? 1 : 0);
const localDay = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

/* ---------- stored data -> what the screens use ---------- */
const items = (map, ok) => Object.keys(map).filter(id => ID.test(id) && isMap(map[id]) && !map[id].gone && ok(map[id], id)).sort().map(id => ({ ...map[id], id }));
export function view(raw, day = localDay()) {
  const log = [];
  for (const id of Object.keys(raw.log)) {
    const e = ID.test(id) ? unpack(raw.log[id]) : null; if (!e) continue;
    const given = raw.ok[id];
    if (Number.isFinite(given)) log.push({ ...e, id, p: given, s: "a" });
    else if (raw.off[id] !== true) log.push({ ...e, id, s: "p" });
  }
  log.sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.id < b.id ? -1 : 1);
  const redeem = items(raw.redeem, r => typeof r.k === "string" && Number.isFinite(r.cost)).map(r => ({ id: r.id, k: r.k, title: str(r.title, 80), cost: r.cost, day: str(r.day, 10), given: r.given === true, s: r.given === true || r.ok === true || r.ask !== true ? "ok" : r.no === true ? "no" : "ask" }));
  const got = {}, spent = {};
  log.forEach(e => { if (e.s === "a") got[e.k] = (got[e.k] || 0) + e.p; });
  redeem.forEach(r => { if (r.s !== "no") spent[r.k] = (spent[r.k] || 0) + r.cost; });
  const kids = items(raw.kids, k => typeof k.name === "string" && k.name && Number.isFinite(k.age)).map(k => {
    const b = isMap(k.base) ? k.base : {}, x0 = num(b.xp), s0 = num(b.stars), g = got[k.id] || 0, xp = x0 + g, c = curveOf(b);
    const now = ageOn(k.born, day), ok = now >= 0 && now < 100;
    const kid = { id: k.id, name: k.name.slice(0, 40), age: ok ? now : k.age, born: ok ? k.born : "", avatar: str(k.avatar, 16) || AVATARS[0], seen: num(k.seen, 1), xp, c, run: cleanRun(k.run), stars: s0 + g + levelStars(x0, xp, c) - (spent[k.id] || 0) };
    if (validTheme(k.theme)) kid.theme = { ...k.theme };
    return kid;
  });
  const edits = {}, alive = new Set(kids.map(k => k.id));
  items(raw.custom, (c, id) => BUILT.has(id) && !c.title).forEach(c => {
    const o = BUILT.get(c.id), name = str(c.name, 80);
    edits[c.id] = { icon: str(c.icon, 16) || o.icon, cat: CATS.includes(c.cat) ? c.cat : o.cat, pts: num(c.pts, o.pts), type: c.type === "side" ? "side" : "main", kid: alive.has(c.kid) ? c.kid : "all", ...(name ? { title: name } : {}) };
  });
  const custom = items(raw.custom, (c, id) => !BUILT.has(id) && typeof c.title === "string" && c.title).map(c => ({ id: c.id, icon: str(c.icon, 16) || "⭐", title: c.title.slice(0, 80), cat: CATS.includes(c.cat) ? c.cat : CATS[0], pts: num(c.pts, 10), type: c.type === "side" ? "side" : "main", kid: ID.test(c.kid) ? c.kid : "all" }));
  const rewards = items(raw.rewards, r => Number.isFinite(r.cost) && !!(r.title || r.ar)).map(r => ({ id: r.id, icon: str(r.icon, 16), cost: r.cost, ...(r.title ? { title: str(r.title, 80) } : { en: str(r.en, 80), ar: str(r.ar, 80) }) })).sort((a, b) => a.cost - b.cost);
  return { lang: raw.lang, pinHash: raw.pinHash, pinReset: raw.pinReset || null, games: { ...raw.games }, kids, log, custom, edits, rewards, redeem, hidden: Object.keys(raw.hidden).filter(id => raw.hidden[id] === true) };
}

/* ---------- changes: a list of [path, value] ---------- */
export function applyOps(raw, ops) {
  const out = structuredClone(raw), real = v => v === NOW ? Date.now() : isMap(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, real(x)])) : v;
  for (const [path, value] of ops) {
    let o = out; path.slice(0, -1).forEach(p => { if (!isMap(o[p])) o[p] = {}; o = o[p]; });
    const last = path[path.length - 1];
    if (value === DEL) delete o[last]; else o[last] = real(value);
  }
  return out;
}

/* ---------- the old single-record format ---------- */
export function fromLegacy(old, lang, at) {
  const raw = fresh((old && old.lang) || lang), arr = k => old && Array.isArray(old[k]) ? old[k].filter(isMap) : [];
  raw.legacy = at || 0;
  if (!old) return raw;
  if (typeof old.pinHash === "string") raw.pinHash = old.pinHash;
  if (isMap(old.games)) raw.games = { on: old.games.on !== false, cap: num(old.games.cap, 30) };
  if (Array.isArray(old.hidden)) old.hidden.forEach(id => { if (ID.test(id)) raw.hidden[id] = true; });
  const put = (map, x) => { const { id, ...rest } = x; if (ID.test(id || "")) map[id] = JSON.parse(JSON.stringify(rest)); };
  arr("custom").forEach(c => put(raw.custom, c));
  if (Array.isArray(old.rewards)) { raw.rewards = {}; arr("rewards").forEach(r => put(raw.rewards, r)); }
  const kids = arr("kids").filter(k => ID.test(k.id || "")), known = new Set(kids.map(k => k.id)), got = {}, spent = {};
  arr("redeem").forEach(r => { if (known.has(r.k)) { put(raw.redeem, r); spent[r.k] = (spent[r.k] || 0) + num(r.cost); } });
  arr("log").forEach(e => {
    if (!known.has(e.k) || !unpack(packEntry(e))) return;
    let id = /^(game|bonus):/.test(e.t) ? e.id : claimId(e.k, e.t, e.d);
    if (id in raw.log) id = e.id;
    if (!ID.test(id || "")) return;
    raw.log[id] = packEntry(e);
    if (e.s === "a") { raw.ok[id] = num(e.p); got[e.k] = (got[e.k] || 0) + num(e.p); }
  });
  kids.forEach(k => {
    // Choose the base so that base + entries - spending gives exactly the totals the family has today.
    const g = got[k.id] || 0, x0 = num(k.xp) - g, stars = num(k.stars) - g - levelStars(x0, num(k.xp), CURVE) + (spent[k.id] || 0);
    raw.kids[k.id] = { name: String(k.name || "?"), age: num(k.age, 6), avatar: k.avatar || AVATARS[0], seen: levelInfo(num(k.xp)).l, base: { xp: x0, stars, c: CURVE } };
    if (validTheme(k.theme)) raw.kids[k.id].theme = { ...k.theme };
  });
  return raw;
}
/* A phone still on the old app wrote to the old record after we moved: add what is new there, change nothing else. */
export function importOps(raw, old, at, cut) {
  const o = fromLegacy(old, raw.lang, at), ops = [], isNew = {};
  for (const id in o.kids) if (!raw.kids[id]) { ops.push([["kids", id], o.kids[id]]); isNew[id] = true; }
  const gone = id => raw.kids[id] && raw.kids[id].gone;
  for (const id in o.log) {
    const e = unpack(o.log[id]); if (gone(e.k) || (!isNew[e.k] && e.day < cut)) continue;
    if (!(id in raw.log)) ops.push([["log", id], o.log[id]]);
    if (id in o.ok && !(id in raw.ok)) ops.push([["ok", id], o.ok[id]]);
  }
  for (const id in o.redeem) { const r = o.redeem[id]; if (!(id in raw.redeem) && !gone(r.k) && (isNew[r.k] || r.day >= cut)) ops.push([["redeem", id], r]); }
  for (const m of ["custom", "rewards"]) for (const id in o[m]) if (!(id in raw[m])) ops.push([[m, id], o[m][id]]);
  ops.push([["legacy"], at]);
  return ops;
}
/* Fold entries older than `cut` into each child's base and run, and move children to the current level curve. Must run in a transaction so it happens once. */
export function compactOps(raw, cut) {
  const ops = [], xp = {}, spent = {}, days = {}, drop = (m, id) => { if (id in raw[m]) ops.push([[m, id], DEL]); };
  for (const id of new Set([...Object.keys(raw.log), ...Object.keys(raw.ok), ...Object.keys(raw.off)])) {
    const e = unpack(raw.log[id]), done = Number.isFinite(raw.ok[id]);
    if (e && (e.day >= cut || (!done && raw.off[id] !== true))) continue;      // recent, or still waiting for a parent
    if (e && done) { xp[e.k] = (xp[e.k] || 0) + raw.ok[id]; if (counts(e)) (days[e.k] = days[e.k] || new Set()).add(e.day); }
    ["log", "ok", "off"].forEach(m => drop(m, id));
  }
  for (const id in raw.redeem) { const r = raw.redeem[id]; if (isMap(r) && r.given && r.day < cut) { spent[r.k] = (spent[r.k] || 0) + num(r.cost); drop("redeem", id); }
    else if (isMap(r) && r.no === true && !r.ok && !r.given && r.day < cut) drop("redeem", id); }
  const now = Object.fromEntries(view(raw).kids.map(k => [k.id, k.xp])), last = cut > "0001" ? dayBefore(cut) : "";
  for (const id in raw.kids) {
    const k = raw.kids[id]; if (!isMap(k) || k.gone || !(id in now)) continue;
    const b = isMap(k.base) ? k.base : {}, c = curveOf(b), x0 = num(b.xp), x1 = x0 + (xp[id] || 0);
    if (days[id]) { const n = rowOfDays(days[id], cleanRun(k.run), last); if (n) ops.push([["kids", id, "run"], { end: last, n }]); }
    if (c === CURVE && !(id in xp) && !(id in spent)) continue;
    let stars = num(b.stars) + (xp[id] || 0) + levelStars(x0, x1, c) - (spent[id] || 0);
    if (c !== CURVE) { stars += levelStars(x1, now[id], c) - levelStars(x1, now[id], CURVE); ops.push([["kids", id, "seen"], levelInfo(now[id]).l]); }
    ops.push([["kids", id, "base"], { xp: x1, stars, c: CURVE }]);
  }
  return ops;
}

/* ---------- backup file ---------- */
export function toBackup(raw) {
  const { pinHash, pinReset, legacy, ...data } = raw;       // the PIN stays out of the file
  return { app: "kids-rewards", v: 3, saved: new Date().toISOString(), data };
}
export function backupOps(file) {
  if (!isMap(file) || file.app !== "kids-rewards" || file.v !== 3 || !isMap(file.data) || !isMap(file.data.kids)) return null;
  let raw = clean(file.data);
  if (!view(raw).kids.length) return null;
  raw = applyOps(raw, compactOps(raw, "0000-00-00"));       // a file from before 1.5: only moves the levels
  return [...MAPS, "games"].map(m => [[m], raw[m]]);
}
