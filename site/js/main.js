import { T, RANKS, CATALOG, AVATARS, ICONS, REWARD_ICONS, CATS, CATCOLOR, BONUS } from "./content.js";
import * as B from "./backend.js";
import * as G from "./games.js";
import * as TH from "./theme.js";
import * as S from "./store.js";
import { vowelled } from "./speech.js";
import { DEL, NOW, levelOf } from "./store.js";

/* ---------- helpers ---------- */
const APP_VERSION = "1.5";
const LANG_KEY = "kr-lang", DEMO_OLD = "kr-demo", DEMO_KEY = "kr-demo3", DEMO_ON = "kr-demo-on";
const kidKey = () => "kr-kid:" + (user ? user.uid : "");
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, "0");
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dkey(new Date());
const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return "w" + dkey(d); };
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dkey(d); };

/* ---------- state ---------- */
let raw = S.fresh(ls.get(LANG_KEY));              // the data as stored (store.js)
let state = S.view(raw);                          // the same data, shaped for the screens. Read only: change it with commit()
const ui = { phase: "boot", view: "kid", kid: null, modal: null, authTab: "in", msg: null, busy: false, note: "", game: null, gameRes: null };
let user = null, unsub = null, deferred = false, installEvt = null, serverOk = false;
const t = k => T[state.lang][k];

const RESET_WAIT = 24 * 3600 * 1000;
/* The only way to change data. ops = [[path, value], ...]; only those fields are written, here and in the cloud. */
function commit(ops) {
  if (!user || ui.phase !== "app") return false;  // never write before the family's data has arrived
  raw = S.applyOps(raw, ops); state = S.view(raw);
  ls.set(LANG_KEY, state.lang);
  if (user.demo) { ls.set(DEMO_KEY, JSON.stringify(raw)); return true; }
  B.change(user.uid, ops).catch(e => { ui.note = e && e.code === "permission-denied" ? "denied" : "offline"; render(); });
  return true;
}

/* ---------- sessions ---------- */
const LOAD_WAIT = 15000;
let loadTimer = null;
/* The family could not be read: show it, and keep saving switched off (commit() only works in phase "app"). */
function loadFailed(code) {
  clearTimeout(loadTimer);
  ui.loadErr = code === "permission-denied" ? "denied" : "offline";
  ui.phase = "loadfail"; ui.view = "kid"; ui.modal = null; ui.game = null; voice.stop(); render();
}
function startFamily() {
  if (unsub) { unsub(); unsub = null; }
  clearTimeout(loadTimer);
  ui.note = ""; ui.phase = "loading"; ui.view = "kid"; ui.modal = null; ui.kid = ls.get(kidKey()); render();
  if (user.demo) {
    const read = k => { try { return JSON.parse(ls.get(k)); } catch (e) { return null; } };
    const lang = state.lang, now = read(DEMO_KEY);
    raw = now ? S.clean(now) : S.fromLegacy(read(DEMO_OLD), lang);
    raw = S.applyOps(raw, S.compactOps(raw, daysAgo(S.KEEP_DAYS))); raw.lang = lang; state = S.view(raw);
    ui.phase = "app"; render(); return;
  }
  settled = false;
  loadTimer = setTimeout(() => { if (ui.phase === "loading") loadFailed("timeout"); }, LOAD_WAIT);
  unsub = B.watchFamily(user.uid, (data, meta) => {
    if (!data) {
      if (meta.fromCache) return;                 // wait for the server before deciding anything
      if (ui.phase === "app") { leave(); return; }  // the account was deleted on another device
      settle(); return;                           // first time on this storage: move the old data over, or start a new family
    }
    clearTimeout(loadTimer);
    raw = S.clean(data, state.lang);
    const inc = S.view(raw), same = JSON.stringify(inc) === JSON.stringify(state);
    state = inc; ls.set(LANG_KEY, state.lang);
    if (!meta.fromCache) { settle(); applyReset(); }
    if (ui.phase !== "app") { ui.phase = "app"; render(); } else if (!same) safeRender();
  }, err => { unsub = null; loadFailed(err && err.code); });
}
/* Once per session, online: create the family's record if needed, bring in anything an old app version saved, fold old entries. */
let settled = false;
function settle() {
  if (settled) return; settled = true;
  const who = user, lang = state.lang, cut = daysAgo(S.KEEP_DAYS);
  B.settle(who.uid, (home, old, at) => {
    if (!home) return { create: S.fromLegacy(old, lang, at) };
    let cur = S.clean(home); const ops = old && at > cur.legacy ? S.importOps(cur, old, at, daysAgo(S.KEEP_DAYS - 5)) : [];
    if (ops.length) { cur = S.applyOps(cur, ops); return { ops }; }     // folding can wait for the next start
    return { ops: S.compactOps(cur, cut) };
  }).catch(e => { settled = false; if (user === who && ui.phase === "loading") loadFailed(e && e.code); });
}
/* A new PIN asked for with Google starts working after 24 hours. The server's clock decides (firestore.rules). */
let resetTried = 0;
function applyReset() {
  const q = raw.pinReset; if (!q || Date.now() < q.at + RESET_WAIT || Date.now() - resetTried < 60000) return;
  resetTried = Date.now(); const who = user;
  B.settle(who.uid, home => home && home.pinReset ? { ops: [[["pinHash"], home.pinReset.hash], [["pinReset"], DEL]] } : null)
    .then(() => { if (user === who) lock.clear(); }).catch(() => {});
}
function stopFamily() {
  clearTimeout(loadTimer);
  if (unsub) { unsub(); unsub = null; }
  raw = S.fresh(state.lang); state = S.view(raw);
  Object.assign(ui, { view: "kid", kid: null, modal: null, note: "", edit: null, authTab: "in" });
}
function enterDemo() { ls.set(DEMO_ON, "1"); user = { uid: "demo", demo: true }; startFamily(); }
async function leave() {
  if (user && user.demo) { ls.del(DEMO_ON); stopFamily(); user = null; ui.phase = "auth"; ui.msg = null; render(); return; }
  stopFamily(); user = null; ui.phase = "auth"; ui.msg = null; render();
  try { await B.signOut(); } catch (e) {}
}

/* ---------- game rules ---------- */
const rankOf = l => { let r = RANKS[0]; for (const x of RANKS) if (l >= x[0]) r = x; return state.lang === "en" ? r[1] : r[2]; };
const rankAt = l => { const r = RANKS.find(x => x[0] === l); return r ? (state.lang === "en" ? r[1] : r[2]) : ""; };
const kidById = id => state.kids.find(k => k.id === id);
const curKid = () => kidById(ui.kid) || state.kids[0];
function tasksFor(kid, all) {
  const age = Math.min(12, Math.max(3, kid.age));      // younger and older children get the nearest group's tasks
  const cat = CATALOG.map(built).filter(c => (c.kid && c.kid !== "all" ? c.kid === kid.id : age >= c.lo && age <= c.hi) && (all || !state.hidden.includes(c.id)));
  return cat.concat(state.custom.filter(c => c.kid === "all" || c.kid === kid.id));
}
/* A built-in task with this family's changes, if any */
const built = c => state.edits[c.id] ? { ...c, ...state.edits[c.id], edited: true } : c;
const isBuilt = id => CATALOG.some(c => c.id === id);
const findTask = id => CATALOG.filter(c => c.id === id).map(built)[0] || state.custom.find(c => c.id === id);
const taskName = x => x.title || x[state.lang];
const period = task => task.type === "side" ? weekKey() : today();
const entry = (kid, task) => state.log.find(e => e.k === kid.id && e.t === task.id && (e.d === period(task) || e.day === today()));
/* ops for something that is approved the moment it happens (games, bonus) */
const instant = (kid, what, pts, cat) => { const id = uid(); return [[["log", id], S.packEntry({ k: kid.id, t: what, d: today(), day: today(), p: pts, c: cat })], [["ok", id], pts]]; };
const streak = kid => S.streakOf(kid, state.log, today());
const gt = k => G.GT[state.lang][k];
const gameStarsToday = kid => state.log.filter(e => e.k === kid.id && e.t.startsWith("game:") && e.day === today()).reduce((a, e) => a + e.p, 0);
function creditGame() {
  const g = ui.game, kid = curKid();
  if (!g || !g.done || ui.gameRes) return;
  const left = Math.max(0, state.games.cap - gameStarsToday(kid));
  const stars = Math.min(g.score * G.STARS_PER_POINT, left);
  ui.gameRes = { stars, capped: state.games.cap > 0 && left <= 0 };
  if (stars > 0) {
    const cat = G.GAMES.find(x => x.id === g.id).cat;
    commit(instant(kid, "game:" + g.id, stars, cat));
  }
}
function gameCorner(kid) {
  if (!state.games.on) return "";
  const got = gameStarsToday(kid), cap = state.games.cap;
  return `<section class="card corner"><h2>${gt("corner")} <small>${cap > 0 ? gt("cornerSub")(Math.min(got, cap), cap) : gt("cornerOff")}</small></h2>
   <div class="gtiles">${G.GAMES.map(x => `<button class="gtile" data-act="gameStart" data-id="${x.id}"><span>${esc(x.icon)}</span>${gt(x.id)}</button>`).join("")}</div></section>`;
}
async function hashPin(pin) {
  const data = new TextEncoder().encode(`kids-rewards:${user.uid}:${pin}`);
  const h = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
/* Wrong-PIN counter. Kept on the device, so refreshing or reopening the app does not clear it. */
const LOCK_STEPS = [60000, 300000, 900000];       // 1, 5, then 15 minutes
const lock = {
  key: () => "kr-lock:" + (user ? user.uid : ""),
  read() { let v = null; try { v = JSON.parse(ls.get(lock.key())); } catch (e) {} return Object.assign({ fails: 0, rounds: 0, until: 0, len: 0 }, v || {}); },
  left() { const v = lock.read(); return Math.max(0, Math.min(v.until - Date.now(), v.len)); },   // capped, in case the clock was moved back
  fail() {
    const v = lock.read(); v.fails++;
    if (v.fails >= 5) { v.len = LOCK_STEPS[Math.min(v.rounds, LOCK_STEPS.length - 1)]; v.until = Date.now() + v.len; v.rounds++; v.fails = 0; }
    ls.set(lock.key(), JSON.stringify(v));
  },
  clear() { ls.del(lock.key()); }
};
const lockText = ms => { const s = Math.ceil(ms / 1000); return t("pinLocked")(`${Math.floor(s / 60)}:${pad(s % 60)}`); };
setInterval(() => { const el = $("#lock-left"); if (!el) return; const ms = lock.left(); if (ms > 0) el.textContent = lockText(ms); else render(); }, 1000);
const errText = e => { const m = t("err"); return m[e && e.code] || m.generic; };

/* ---------- read aloud ---------- */
const synth = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined" ? window.speechSynthesis : null;
if (synth) { synth.getVoices(); if ("onvoiceschanged" in synth) synth.onvoiceschanged = () => synth.getVoices(); }
function pickVoice(lang) {
  const vs = synth.getVoices(), norm = v => (v.lang || "").replace("_", "-").toLowerCase(), base = lang.slice(0, 2);
  return vs.find(v => norm(v) === lang.toLowerCase() && /google|natural|online|enhanced|premium/i.test(v.name))
    || vs.find(v => norm(v) === lang.toLowerCase()) || vs.find(v => norm(v).startsWith(base)) || null;
}
const sayBtn = (id, name) => `<button type="button" class="say" data-act="say" data-id="${esc(id)}" aria-label="${esc(t("listen")(name))}" title="${esc(t("listen")(name))}">🔊</button>`;
function speak(text) {
  if (!synth) { toast(t("noVoice")); return; }
  try {
    const lang = state.lang === "ar" ? "ar-SA" : "en-US", u = new SpeechSynthesisUtterance(state.lang === "ar" ? vowelled(text) : text);
    u.lang = lang; u.rate = 0.88; u.pitch = 1.1;
    const v = pickVoice(lang);
    if (v) u.voice = v; else if (synth.getVoices().length) toast(t("noVoiceLang"));
    const busyNow = synth.speaking || synth.pending;
    synth.cancel();                                    // never let two readings overlap
    if (busyNow) setTimeout(() => synth.speak(u), 60); else synth.speak(u);
  } catch (e) { toast(t("noVoice")); }
}

/* ---------- recorded game voices (Good choices) ---------- */
const MUTE_KEY = "kr-game-mute";
const voice = {
  muted: ls.get(MUTE_KEY) === "1", el: null, queue: [],
  url: name => `audio/choices/${state.lang}/${name}.mp3`,
  cur() { const g = ui.game; return g && g.id === "choices" && !g.done ? g.qs[g.i] : null; },
  play(names) {
    this.stop(); if (this.muted || typeof Audio === "undefined") return;
    this.queue = names.slice();
    if (!this.el) { this.el = new Audio(); this.el.addEventListener("ended", () => this.next()); this.el.addEventListener("error", () => this.next()); }
    this.next();
  },
  next() {
    const n = this.queue.shift(); if (!n || !this.el) return;
    this.el.src = this.url(n);
    const p = this.el.play(); if (p && p.catch) p.catch(() => {});
  },
  stop() { this.queue = []; if (this.el) { this.el.pause(); this.el.removeAttribute("src"); } if (synth) synth.cancel(); },
  sid: q => "s" + String(q.sid + 1).padStart(2, "0"),
  question() { const q = this.cur(); if (q && q.sid !== undefined) this.play([this.sid(q) + "-q", "ask"]); },
  feedback() { const g = ui.game, q = this.cur(); if (q && q.sid !== undefined) this.play([g.picked === q.answer ? "g" + (g.cheer || 0) : "oops"]); },
  say(id) {
    const q = this.cur(); if (!q || q.sid === undefined) return;
    if (this.muted) { this.muted = false; ls.set(MUTE_KEY, ""); }   // tapping 🔊 means the child wants to hear it
    if (id === "q") return this.play([this.sid(q) + "-q"]);
    const i = Number(id.split(":")[1]); if (q.order[i] === undefined) return;
    this.play([this.sid(q) + "-" + "abc"[q.order[i]]]);
  }
};

/* ---------- colour themes ---------- */
const pickColors = th => Object.fromEntries(TH.KEYS.map(k => [k, th[k]]));
function themePanel() {
  const k = curKid(), cur = TH.colorsOf(k.theme), sel = k.theme ? k.theme.id : "";
  const sw = th => `<span class="sw" aria-hidden="true">${["bg", "card", "primary", "accent", "text"].map(c => `<i style="background:${th[c]}"></i>`).join("")}</span>`;
  return `<h2>🎨 ${t("themeTitle")}</h2><p class="muted">${esc(t("themeFor")(k.name))}</p>
   <h3>${t("themeReady")}</h3>
   <div class="themes">${TH.THEMES.map(th => `<button type="button" class="theme-opt" data-act="themePick" data-id="${th.id}" aria-pressed="${sel === th.id}">${sw(th)}<span>${th.icon} ${th[state.lang]}</span></button>`).join("")}</div>
   <h3>${t("themeCustom")}</h3>
   <div class="pickers">${TH.KEYS.map(c => `<label><input type="color" data-theme-key="${c}" value="${cur[c].toLowerCase()}">${t("c_" + c)}</label>`).join("")}</div>
   <div class="two"><button type="button" class="btn" data-act="themeReset">${t("themeReset")}</button><button type="button" class="btn sun" data-act="close">${t("themeDone")}</button></div>`;
}
/* Colour pickers: show each change at once, save when the child settles on a colour. */
function themeInput(e, done) {
  const el = e.target.closest && e.target.closest("[data-theme-key]"); if (!el) return;
  const k = curKid(); if (!k) return;
  k.theme = Object.assign({}, pickColors(TH.colorsOf(k.theme)), { id: "custom", [el.dataset.themeKey]: el.value.toUpperCase() });
  TH.apply(k.theme);
  if (done) { ACT.themeSave(); render(); }
}
document.addEventListener("input", e => themeInput(e, false));
document.addEventListener("change", e => themeInput(e, true));

const resetTime = () => new Date(state.pinReset.at + RESET_WAIT).toLocaleString(state.lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en", { weekday: "long", hour: "numeric", minute: "2-digit" });
document.addEventListener("change", async e => {
  const el = e.target; if (el.id !== "restore-file" || !el.files[0]) return;
  let file = null; try { file = JSON.parse(await el.files[0].text()); } catch (x) {}
  const ops = S.backupOps(file); el.value = "";
  if (!ops) { toast(t("restoreBad")); return; }
  ui.modal = { type: "restore", ops, names: S.view(S.applyOps(raw, ops)).kids.map(k => k.name).join("، "), day: String(file.saved || "").slice(0, 10) }; render();
});

/* ---------- views ---------- */
function header() {
  const inApp = ui.phase === "app" && state.pinHash && state.kids.length;
  const install = installEvt ? `<button class="btn small" data-act="install">${t("install")}</button>` : "";
  return `<header class="top"><div class="brand"><i aria-hidden="true">★</i>${t("brand")}</div>
  ${install}<button class="btn small" data-act="lang" lang="${state.lang === "ar" ? "en" : "ar"}">${t("langBtn")}</button>
  ${inApp ? (ui.view === "parent" ? `<button class="btn small sun" data-act="kids">${t("backKids")}</button>` : `<button class="btn small" data-act="theme">🎨 ${t("themeBtn")}</button><button class="btn small" data-act="gate">🔒 ${t("parents")}</button>`) : ""}
  </header>
  ${user && user.demo && ui.phase === "app" ? `<p class="note">${t("demoBadge")}</p>` : ""}
  ${inApp && state.pinReset ? `<div class="note reset" role="status"><span>${t("resetPending")(resetTime())}</span>${ui.view === "parent" ? ` <button class="btn small danger" data-act="cancelReset">${t("resetCancel")}</button>` : ""}</div>` : ""}
  ${ui.note ? `<p class="note err" role="alert">${t(ui.note)}</p>` : ""}`;
}
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.navigator.standalone);
function authView() {
  const tab = ui.authTab, cfg = B.configured && serverOk, dis = ui.busy ? "disabled" : "";
  const msg = ui.msg ? `<p class="note ${ui.msg.ok ? "ok" : "err"}" role="alert">${esc(ui.msg.text)}</p>` : "";
  let form = "";
  if (!cfg) form = `<p class="note">${t(B.configured ? "connectFail" : "setupNeeded")}</p>`;
  else if (tab === "reset") form = `<h2>${t("resetTitle")}</h2><p class="muted">${t("resetSub")}</p>${msg}
    <form class="stack" data-form="reset"><label>${t("email")}<input name="email" type="email" required autocomplete="email" dir="ltr"></label>
    <button class="btn sun" type="submit" ${dis}>${t("sendLink")}</button></form>
    <p><button class="btn ghost" data-act="tab" data-id="in">${t("backSignIn")}</button></p>`;
  else form = `<div class="tabs" role="tablist">
      <button role="tab" aria-selected="${tab === "in"}" data-act="tab" data-id="in">${t("signIn")}</button>
      <button role="tab" aria-selected="${tab === "up"}" data-act="tab" data-id="up">${t("signUp")}</button></div>${msg}
    <form class="stack" data-form="${tab === "in" ? "signIn" : "signUp"}">
      ${tab === "up" ? `<label>${t("parentName")}<input name="name" maxlength="40" autocomplete="name"></label>` : ""}
      <label>${t("email")}<input name="email" type="email" required autocomplete="email" dir="ltr"></label>
      <label>${t("password")}<input name="password" type="password" required minlength="${tab === "up" ? 8 : 1}" autocomplete="${tab === "up" ? "new-password" : "current-password"}" dir="ltr">
        ${tab === "up" ? `<small class="muted">${t("pwHint")}</small>` : ""}</label>
      ${tab === "up" ? `<label>${t("password2")}<input name="password2" type="password" required minlength="8" autocomplete="new-password" dir="ltr"></label>` : ""}
      <button class="btn sun" type="submit" ${dis}>${t(tab === "in" ? "signIn" : "signUp")}</button>
    </form>
    ${tab === "in" ? `<p><button class="btn ghost" data-act="tab" data-id="reset">${t("forgot")}</button></p>` : ""}
    <div class="divider"><span>${t("or")}</span></div>
    <button class="btn wide" data-act="google" ${dis}><span class="g">G</span> ${t("google")}</button>`;
  return `<section class="card landing"><div class="logo" aria-hidden="true">★</div>
    <h1>${t("brand")}</h1><p class="lead">${t("tagline")}</p>
    <ul class="feats">${t("features").map(f => `<li>${f}</li>`).join("")}</ul></section>
  <section class="card">${form}</section>
  <section class="card demo"><h2>${t("demo")}</h2><p class="muted">${t("demoSub")}</p><button class="btn grape" data-act="demo">${t("demo")}</button></section>
  ${isIOS() ? `<p class="muted center">${t("iosInstall")}</p>` : ""}
  <footer class="foot"><a href="privacy.html">${t("privacy")}</a> · <span class="muted">v${APP_VERSION}</span></footer>`;
}
function pinForm(kind) {
  return `<form class="stack" data-form="${kind}">
    <label>${t("pinNew")}<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="pin" dir="ltr"></label>
    <label>${t("pinConfirm")}<input name="pin2" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="pin" dir="ltr"></label>
    ${ui.msg ? `<p class="note err" role="alert">${esc(ui.msg.text)}</p>` : ""}
    <button class="btn sun" type="submit">${t("confirm")}</button></form>`;
}
function kidChips() {
  const cur = curKid();
  return `<nav class="kids">${state.kids.map(k => `<button class="chip" data-act="pick" data-id="${k.id}" aria-pressed="${k.id === cur.id}"><span>${esc(k.avatar)}</span>${esc(k.name)}</button>`).join("")}</nav>`;
}
/* Add a task, or edit one the parent added (x). */
function taskForm(x) {
  const opt = (arr, f) => arr.map(f).join(""), sel = c => c ? "selected" : "", v = x || { cat: CATS[0], pts: 10, type: "main", kid: "all" };
  const icons = x && !ICONS.includes(x.icon) ? [x.icon, ...ICONS] : ICONS, pts = [...new Set([5, 10, 15, 20, 25, 30, 40, 50, v.pts])].sort((a, b) => a - b), base = !!x && isBuilt(x.id);
  return `<form class="form" data-form="${x ? "taskEdit" : "task"}" ${x ? `data-key="${esc(x.id)}"` : ""}>
    ${x ? `<input type="hidden" name="id" value="${esc(x.id)}">` : ""}
    <label>${t("title")}<input name="title" required maxlength="60" autocomplete="off" value="${esc(x ? taskName(x) : "")}"></label>
    <label>${t("icon")}<select name="icon">${opt(icons, i => `<option ${sel(i === v.icon)}>${esc(i)}</option>`)}</select></label>
    <label>${t("category")}<select name="cat">${opt(CATS, c => `<option value="${c}" ${sel(c === v.cat)}>${t(c)}</option>`)}</select></label>
    <label>${t("points")}<select name="pts">${opt(pts, p => `<option ${sel(p === v.pts)}>${p}</option>`)}</select></label>
    <label>${t("type")}<select name="type"><option value="main" ${sel(v.type === "main")}>${t("main")}</option><option value="side" ${sel(v.type === "side")}>${t("sideT")}</option></select></label>
    <label>${t("forWho")}<select name="kid"><option value="all">${t(base ? "everyAge" : "everyone")}</option>${opt(state.kids, k => `<option value="${k.id}" ${sel(k.id === v.kid)}>${esc(k.name)}</option>`)}</select></label>
    <button class="btn sun" type="submit">${t(x ? "save" : "add")}</button>${x ? `<button class="btn" type="button" data-act="editTask" data-id="">${t("cancel")}</button>` : ""}${base && x.edited ? `<button class="btn" type="button" data-act="resetTask" data-id="${esc(x.id)}">${t("original")}</button>` : ""}</form>`;
}
/* Add a child, or edit one (x). Stars, level and history are never touched here. */
function kidForm(x) {
  const sel = x ? x.avatar : AVATARS[0], faces = AVATARS.includes(sel) ? AVATARS : [sel, ...AVATARS];
  return `<form class="form" data-form="${x ? "kidEdit" : "kid"}" ${x ? `data-key="${esc(x.id)}"` : ""}>
   ${x ? `<input type="hidden" name="id" value="${esc(x.id)}">` : ""}
   <label>${t("name")}<input name="name" required maxlength="20" autocomplete="off" value="${esc(x ? x.name : "")}"></label>
   <label>${t("born")}<input name="born" type="date" max="${today()}" ${x && !x.born ? "" : "required"} value="${esc(x ? x.born : "")}"></label>
   ${x && !x.born ? `<p class="muted">${t("bornHint")(x.age)}</p>` : ""}
   <div class="pick" role="radiogroup" aria-label="${t("avatar")}">${faces.map(a => `<label><input type="radio" name="avatar" value="${esc(a)}" ${a === sel ? "checked" : ""}><span>${esc(a)}</span></label>`).join("")}</div>
   <button class="btn sun" type="submit">${t(x ? "save" : "addChild")}</button>${x ? `<button class="btn" type="button" data-act="editKid" data-id="">${t("cancel")}</button>` : ""}</form>`;
}
/* Name, birth date and picture from the form, or null (with a message) when something is wrong. */
function kidFields(f, old) {
  const name = f.name.trim(), born = f.born || "", age = born ? S.ageOn(born, today()) : old ? old.age : NaN;
  if (!name) return null;
  // Any age is welcome: this only catches a future date or a mistyped year.
  if (!(age >= 0 && age < 100) && !(old && old.born === born)) { toast(t("bornBad")); return null; }
  return { name, age, ...(born ? { born } : {}), avatar: AVATARS.includes(f.avatar) ? f.avatar : old ? old.avatar : AVATARS[0] };
}
function rewardForm(x) {
  const icon = (x && x.icon) || "🎁", icons = REWARD_ICONS.includes(icon) ? REWARD_ICONS : [icon, ...REWARD_ICONS];
  return `<form class="form" data-form="${x ? "rewardEdit" : "reward"}" ${x ? `data-key="${esc(x.id)}"` : ""}>
    ${x ? `<input type="hidden" name="id" value="${esc(x.id)}">` : ""}
    <label>${t("title")}<input name="title" required maxlength="60" autocomplete="off" value="${esc(x ? taskName(x) : "")}"></label>
    <label>${t("icon")}<select name="icon">${icons.map(i => `<option ${i === icon ? "selected" : ""}>${esc(i)}</option>`).join("")}</select></label>
    <label>${t("cost")}<input name="cost" type="number" min="${x ? Math.min(10, x.cost) : 10}" max="5000" value="${x ? x.cost : 100}" inputmode="numeric" required></label>
    <button class="btn sun" type="submit">${t(x ? "save" : "add")}</button>${x ? `<button class="btn" type="button" data-act="editReward" data-id="">${t("cancel")}</button>` : ""}</form>`;
}
function onboarding() {
  if (!state.pinHash) return `<section class="card"><h1 class="h-xl">${t("pinSetTitle")}</h1><p>${t("pinSetSub")}</p>${pinForm("pinSet")}</section>`;
  return `<section class="card"><h1 class="h-xl">${t("welcome")}</h1><p>${t("welcomeSub")}</p>${kidForm()}</section>`;
}
function trail(kid, L) {
  const from = Math.max(1, L - 2), to = Math.min(100, L + 8); let h = "";
  for (let i = from; i <= to; i++) {
    const mile = i % 10 === 0, cls = ["stop", i < L ? "done" : i === L ? "now" : "", mile ? "mile" : ""].join(" ");
    h += `<li class="${cls}"><span class="dot">${i === L ? esc(kid.avatar) : i}</span><b>${i === L ? `${t("lvlShort")} ${i}` : mile ? rankAt(i) : ""}</b></li>`;
  }
  if (to < 100) h += `<li class="gap" aria-hidden="true">···</li><li class="stop mile"><span class="dot">100</span><b>${t("crown")}</b></li>`;
  return `<section class="card"><h2>${t("trail")}</h2><div class="trail"><ol>${h}</ol></div></section>`;
}
function taskRow(kid, x) {
  const e = entry(kid, x), st = e ? e.s : "";
  const act = st === "a" ? `<span class="state">✓ ${t("approved")}</span>`
    : st === "p" ? `<span class="state">⏳ ${t("waiting")}</span><button class="btn ghost small" data-act="unclaim" data-id="${e.id}">${t("undo")}</button>`
    : `<button class="btn ${x.type === "side" ? "grape" : "sun"}" data-act="claim" data-id="${x.id}">${t("done")}</button>`;
  return `<li class="task ${st === "a" ? "ok" : st === "p" ? "wait" : ""}"><span class="ico">${esc(x.icon)}</span>
   <div><h3>${esc(taskName(x))}</h3><div class="meta"><span class="pill c-${x.cat}">${t(x.cat)}</span><span class="pts">+${x.pts} ★</span></div></div>
   <div class="act">${act}</div>${sayBtn("t:" + x.id, taskName(x))}</li>`;
}
/* What became of the child's reward requests. A refusal stays for three days. */
function myAsks(kid) {
  const mine = state.redeem.filter(r => r.k === kid.id && !r.given && (r.s !== "no" || r.day >= daysAgo(3)));
  return mine.length ? `<ul class="asks">${mine.map(r => `<li class="${r.s}"><strong>${esc(r.title)}</strong> ${t({ ask: "askWait", ok: "askOk", no: "askBack" }[r.s])}</li>`).join("")}</ul>` : "";
}
function kidView() {
  const kid = curKid(), li = levelOf(kid), all = tasksFor(kid), main = all.filter(x => x.type === "main"), side = all.filter(x => x.type === "side");
  const doneN = main.filter(x => { const e = entry(kid, x); return e && e.s === "a"; }).length, pct = li.need ? Math.round(li.rem / li.need * 100) : 100;
  return `${kidChips()}
  <section class="card hero"><div class="avatar">${esc(kid.avatar)}</div>
   <div class="hero-top"><div><h1>${esc(kid.name)}</h1><div class="rank">${rankOf(li.l)}</div></div>
    <div class="lvl"><small>${t("level")}</small>${li.l}</div></div>
   <div class="bar"><div class="track"><div class="fill" style="width:${pct}%"></div></div><p>${li.need ? t("toNext")(li.rem, li.need) : t("top")}</p></div>
   <div class="stats"><span class="stat">★ ${Math.max(0, kid.stars)} ${t("stars")}</span><span class="stat">🔥 ${streak(kid)} ${t("streak")}</span></div>
  </section>
  ${trail(kid, li.l)}
  <section class="card"><h2>${t("today")} <small>${t("todaySub")(doneN, main.length)}</small></h2><ul class="tasks">${main.map(x => taskRow(kid, x)).join("")}</ul></section>
  <section class="card side"><h2>${t("side")} <small>${t("sideSub")}</small></h2><ul class="tasks">${side.map(x => taskRow(kid, x)).join("")}</ul></section>
  ${gameCorner(kid)}
  <section class="card"><h2>${t("shop")} <small>${t("shopSub")}</small></h2>${myAsks(kid)}<div class="shop">${state.rewards.map(r => {
    const short = r.cost - kid.stars;
    return `<div class="prize"><div class="ttl"><span class="ico">${esc(r.icon || "🎁")}</span>${sayBtn("r:" + r.id, taskName(r))}</div><h3>${esc(taskName(r))}</h3><span class="pts">★ ${r.cost}</span>
    ${short > 0 ? `<span class="muted">${t("need")(short)}</span>` : `<button class="btn leaf small" data-act="buy" data-id="${r.id}">${t("get")}</button>`}</div>`;
  }).join("")}</div></section>`;
}
function logName(e) { if (e.t.startsWith("game:")) return `🎮 ${gt(e.t.slice(5))}`; if (e.t.startsWith("bonus:")) return `${t("bonusLog")}: ${t(e.t.slice(6))}`; const x = findTask(e.t); return x ? taskName(x) : "—"; }
function parentView() {
  const kid = curKid(), pend = state.log.filter(e => e.s === "p" && kidById(e.k)), due = state.redeem.filter(r => !r.given && r.s === "ok" && kidById(r.k)), asks = state.redeem.filter(r => r.s === "ask" && kidById(r.k));
  const since = daysAgo(6), opt = (arr, f) => arr.map(f).join("");
  return `
  <section class="card"><h2>${t("approvals")}</h2>
   ${pend.length ? pend.map(e => { const k = kidById(e.k); return `<div class="row"><span class="big-ico">${esc(k.avatar)}</span><div class="grow"><strong>${esc(k.name)}</strong><br>${esc(logName(e))} <span class="pts">+${e.p} ★</span></div>
    <button class="btn leaf small" data-act="approve" data-id="${e.id}">${t("approve")}</button><button class="btn small" data-act="reject" data-id="${e.id}">${t("reject")}</button></div>`; }).join("")
    + (pend.length > 1 ? `<p><button class="btn sun" data-act="approveAll">${t("approveAll")}</button></p>` : "") : `<p class="muted">${t("noApprovals")}</p>`}
  </section>
  ${asks.length ? `<section class="card"><h2>${t("asks")} <small>${t("asksSub")}</small></h2>${asks.map(r => { const k = kidById(r.k); return `<div class="row"><span class="big-ico">${esc(k.avatar)}</span><div class="grow"><strong>${esc(k.name)}</strong><br>${esc(r.title)} <span class="pts">${r.cost} ★</span></div><span class="acts"><button class="btn leaf small" data-act="askYes" data-id="${r.id}">${t("approve")}</button><button class="btn small" data-act="askNo" data-id="${r.id}">${t("refuse")}</button></span></div>`; }).join("")}</section>` : ""}
  ${due.length ? `<section class="card"><h2>${t("deliver")}</h2>${due.map(r => { const k = kidById(r.k); return `<div class="row"><span class="big-ico">${esc(k.avatar)}</span><div class="grow"><strong>${esc(k.name)}</strong><br>${esc(r.title)}</div><button class="btn small leaf" data-act="given" data-id="${r.id}">${t("given")}</button></div>`; }).join("")}</section>` : ""}
  <section class="card"><h2>${t("bonus")} <small>${t("bonusSub")}</small></h2>${kidChips()}
   <div class="row">${BONUS.map(b => `<button class="btn small" data-act="bonus" data-id="${b}">${t(b)} +10 ★</button>`).join("")}</div></section>
  <section class="card"><h2>${t("week")} <small>${t("weekSub")}</small></h2>
   ${state.kids.map(k => { const sums = {}; CATS.forEach(c => sums[c] = 0); state.log.forEach(e => { if (e.k === k.id && e.s === "a" && e.day >= since && sums[e.c] !== undefined) sums[e.c] += e.p; });
    const max = Math.max(50, ...Object.values(sums));
    return `<div class="row block"><strong>${esc(k.avatar)} ${esc(k.name)}</strong>${CATS.map(c => `<div class="meter"><span>${t(c)}</span><div><i style="width:${sums[c] / max * 100}%;background:${CATCOLOR[c]}"></i></div><span>${sums[c]}</span></div>`).join("")}</div>`; }).join("")}
  </section>
  <section class="card"><h2>${t("children")}</h2>
   ${state.kids.map(k => ui.edit === "k:" + k.id ? `<div class="row block editing">${kidForm(k)}</div>` : `<div class="row"><span class="big-ico">${esc(k.avatar)}</span><div class="grow"><strong>${esc(k.name)}</strong> · ${t("years")(k.age)}<br><span class="muted">${t("level")} ${levelOf(k).l} · ★ ${Math.max(0, k.stars)}</span></div><span class="acts"><button class="btn small" data-act="editKid" data-id="${k.id}">${t("edit")}</button><button class="btn small" data-act="delKid" data-id="${k.id}">${t("remove")}</button></span></div>`).join("")}
   <details><summary>${t("addChild")}</summary>${kidForm()}</details></section>
  <section class="card"><h2>${t("tasksFor")(esc(kid.name))} <small>${t("tasksSub")}</small></h2>
   ${tasksFor(kid, true).map(x => { const custom = !isBuilt(x.id), off = state.hidden.includes(x.id);
    if (ui.edit === x.id) return `<div class="row block editing">${taskForm(x)}</div>`;
    return `<div class="row"><span>${esc(x.icon)}</span><div class="grow">${esc(taskName(x))} <span class="muted">· ${t(x.type === "side" ? "sideT" : "main")} · +${x.pts}</span></div>
    <span class="acts">${custom ? `<button class="btn small" data-act="editTask" data-id="${x.id}">${t("edit")}</button><button class="btn small" data-act="delTask" data-id="${x.id}">${t("del")}</button>` : `<button class="btn small" data-act="editTask" data-id="${x.id}">${t("edit")}</button><button class="btn small ${off ? "" : "sun"}" data-act="toggleTask" data-id="${x.id}" aria-pressed="${!off}">${t(off ? "off" : "on")}</button>`}</span></div>`; }).join("")}
   <details><summary>${t("newTask")}</summary>${taskForm()}</details></section>
  <section class="card"><h2>${t("rewards")}</h2>
   ${state.rewards.map(r => ui.edit === "r:" + r.id ? `<div class="row block editing">${rewardForm(r)}</div>` : `<div class="row"><span>${esc(r.icon || "🎁")}</span><div class="grow">${esc(taskName(r))} <span class="muted">· ★ ${r.cost}</span></div><span class="acts"><button class="btn small" data-act="editReward" data-id="${r.id}">${t("edit")}</button><button class="btn small" data-act="delReward" data-id="${r.id}">${t("del")}</button></span></div>`).join("")}
   <details><summary>${t("newReward")}</summary>${rewardForm()}</details></section>
  <section class="card"><h2>🎮 ${t("gamesSet")} <small>${t("gamesSetSub")}</small></h2>
   <div class="row"><div class="grow">${t("gamesOn")}</div><button class="btn small ${state.games.on ? "sun" : ""}" data-act="gamesToggle" aria-pressed="${state.games.on}">${t(state.games.on ? "on" : "off")}</button></div>
   <div class="row caprow"><div class="grow">${t("gamesCap")}</div>${[0, 10, 20, 30, 50].map(n => `<button class="btn small ${state.games.cap === n ? "sun" : ""}" data-act="gamesCap" data-id="${n}" aria-pressed="${state.games.cap === n}">${n === 0 ? t("noStars") : n}</button>`).join("")}</div></section>
  <section class="card"><h2>${t("tips")}</h2><ul class="tips">${t("tipList").map(x => `<li>${x}</li>`).join("")}</ul></section>
  <section class="card"><h2>${t("account")}</h2>
   <p>${user.demo ? t("demoBadge") : `${t("signedInAs")} <bdi dir="ltr">${esc(user.email || user.displayName || "")}</bdi>`}</p>
   <div class="row"><button class="btn small" data-act="changePin">${t("changePin")}</button>
    <button class="btn small" data-act="signOut">${t(user.demo ? "leaveDemo" : "signOut")}</button>
    <button class="btn small danger" data-act="delAcc">${t("deleteAcc")}</button></div>
   <h3>${t("backupTitle")}</h3><p class="muted">${t("backupSub")}</p>
   <div class="row"><button class="btn small" data-act="backup">${t("backup")}</button><label class="btn small file">${t("restore")}<input id="restore-file" type="file" accept="application/json,.json"></label></div>
   <p><a href="privacy.html">${t("privacy")}</a> · <span class="muted">v${APP_VERSION}</span></p></section>`;
}
function modalHTML() {
  if (ui.game) return `<div class="gwrap" role="dialog" aria-modal="true"><div class="gin">${G.view(ui.game, state.lang, ui.gameRes || {}, ui.game.id === "choices" ? { on: !voice.muted } : null)}</div></div>`;
  let m = ui.modal;
  if (!m && ui.phase === "app" && ui.view === "kid" && state.kids.length) { const k = curKid(), l = levelOf(k).l; if (l > (k.seen || 1)) m = { type: "up", level: l }; }
  if (!m) return "";
  const err = ui.msg && !ui.msg.ok ? `<p class="note err" role="alert">${esc(ui.msg.text)}</p>` : "";
  let body = "";
  if (m.type === "gate") {
    const wait = lock.left();
    body = `<h2>🔒 ${t("pinEnter")}</h2><form class="stack" data-form="gate">
      <input id="gate-pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="pin" aria-label="${t("pinEnter")}" dir="ltr" ${wait > 0 ? "disabled" : ""}>
      ${wait > 0 ? `<p class="note err" id="lock-left">${lockText(wait)}</p>` : err}
      <div class="two"><button class="btn sun" type="submit" ${wait > 0 ? "disabled" : ""}>${t("enter")}</button><button class="btn" type="button" data-act="close">${t("cancel")}</button></div></form>
      <button class="btn ghost small" data-act="pinForgot">${t("pinForgot")}</button>`;
  }
  // Not a password field on purpose: browsers fill saved passwords into those, which would let a child through.
  const typedPw = `<form class="stack" data-form="reauthPin" autocomplete="off"><input name="typed" type="text" class="secret" required autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" aria-label="${t("password")}" placeholder="${t("password")}" dir="ltr"><button class="btn sun" type="submit" ${ui.busy ? "disabled" : ""}>${t("confirm")}</button></form>`;
  if (m.type === "pinForgot") body = `<h2>${t("pinForgot")}</h2><p>${t(B.googleOnly(user) ? "pinForgotGoogle" : "pinForgotSub")}</p>${err}${B.googleOnly(user) ? `<button class="btn sun" data-act="reauthPin">${t("confirmGoogle")}</button>` : typedPw}<button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "pinDelay") body = `<h2>${t("pinSetTitle")}</h2><p>${t("resetWait")}</p>${pinForm("pinDelay")}<button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "restore") body = `<h2>${t("restore")}</h2><p>${esc(t("restoreAsk")(m.names, m.day))}</p><div class="two"><button class="btn danger" data-act="restoreYes">${t("yes")}</button><button class="btn sun" data-act="close">${t("no")}</button></div>`;
  if (m.type === "pinSet") body = `<h2>${t("pinSetTitle")}</h2>${pinForm("pinChange")}<button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "delAcc") body = user.demo
    ? `<h2>${t("deleteAcc")}</h2><p>${t("deleteDemoAsk")}</p><div class="two"><button class="btn danger" data-act="delDemo">${t("deleteForever")}</button><button class="btn sun" data-act="close">${t("cancel")}</button></div>`
    : `<h2>${t("deleteAcc")}</h2><p>${t("deleteAsk")}</p>${err}${B.googleOnly(user) ? `<button class="btn danger" data-act="delAccGo">${t("deleteForever")}</button>`
      : `<form class="stack" data-form="delAccGo"><input name="password" type="password" required autocomplete="current-password" placeholder="${t("password")}" aria-label="${t("password")}" dir="ltr"><button class="btn danger" type="submit" ${ui.busy ? "disabled" : ""}>${t("deleteForever")}</button></form>`}
      <button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "up") body = `<h2>${t("levelUp")}</h2><div class="big">${m.level}</div><p>${rankOf(m.level)}<br>${t("levelUpSub")(m.level)}</p><button class="btn sun" data-act="seen">${t("hooray")}</button>`;
  if (m.type === "buy") body = `<h2>${esc(m.icon)}</h2><p>${esc(t("buyAsk")(m.title, m.cost))}</p><div class="two"><button class="btn leaf" data-act="buyYes">${t("yes")}</button><button class="btn" data-act="close">${t("no")}</button></div>`;
  if (m.type === "delKid") body = `<p>${esc(t("delAsk")(m.name))}</p><div class="two"><button class="btn danger" data-act="delKidYes">${t("yes")}</button><button class="btn sun" data-act="close">${t("no")}</button></div>`;
  if (m.type === "theme") body = themePanel();
  return `<div class="veil"><div class="dialog${m.type === "theme" ? " theme" : ""}" role="dialog" aria-modal="true">${body}</div></div>`;
}
const formKey = el => `${el.form.dataset.form}:${el.form.dataset.key || ""}.${el.name}`;
function render() {
  deferred = false;
  document.documentElement.lang = state.lang; document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  document.title = t("brand");
  let main;
  if (ui.phase === "boot") main = `<p class="splash">★</p>`;
  else if (ui.phase === "auth") main = authView();
  else if (ui.phase === "loading") main = `<p class="splash">★<br><small>${t("loading")}</small></p>`;
  else if (ui.phase === "loadfail") main = `<section class="card center" role="alert"><p class="splash" aria-hidden="true">☁️</p><h1 class="h-xl">${t("loadFail")}</h1>
    <p>${t(ui.loadErr === "denied" ? "loadFailDenied" : "loadFailSub")}</p>
    <p><button class="btn sun" data-act="retryLoad">${t("retry")}</button></p>
    <p><button class="btn ghost small" data-act="signOut">${t("signOut")}</button></p></section>`;
  else if (!state.pinHash || !state.kids.length) { ui.view = "kid"; main = onboarding(); }
  else main = ui.view === "parent" ? parentView() : kidView();
  // Keep what the user has typed (and open <details>) when the page redraws.
  const kept = {}, open = new Set();
  document.querySelectorAll("#app [data-form] [name]:not([type=radio])").forEach(el => { kept[formKey(el)] = el.value; });
  document.querySelectorAll("#app details[open] summary").forEach(s => open.add(s.textContent));
  $("#app").innerHTML = (ui.phase === "boot" ? "" : header()) + main;
  document.querySelectorAll("#app [data-form] [name]:not([type=radio])").forEach(el => { const v = kept[formKey(el)]; if (v !== undefined) el.value = v; });
  document.querySelectorAll("#app details summary").forEach(s => { if (open.has(s.textContent)) s.parentElement.open = true; });
  TH.apply(ui.phase === "app" && state.pinHash && state.kids.length && ui.view === "kid" ? curKid().theme : null);
  $("#modal").innerHTML = ui.phase === "app" ? modalHTML() : "";
  const g = $("#gate-pin"); if (g && !g.disabled) g.focus();
}
/* Do not wipe a form the parent is typing in when a sync arrives from another device. */
function safeRender() {
  const a = document.activeElement;
  if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { deferred = true; return; }
  render();
}
document.addEventListener("focusout", () => setTimeout(() => { if (deferred && !/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "")) render(); }, 50));
let toastTimer;
function toast(msg) { const el = $("#toast"); el.innerHTML = `<div class="toast">${esc(msg)}</div>`; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.innerHTML = "", 2600); }
async function busy(fn) {
  ui.busy = true; ui.msg = null; render();
  try { await fn(); } catch (e) { if (e && e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") ui.msg = { text: errText(e) }; }
  ui.busy = false; render();
}

/* ---------- actions ---------- */
const ACT = {
  lang() { const l = state.lang === "ar" ? "en" : "ar"; if (!commit([[["lang"], l]])) { raw.lang = state.lang = l; ls.set(LANG_KEY, l); } },
  tab(id) { ui.authTab = id; ui.msg = null; },
  demo() { ui.msg = null; enterDemo(); },
  google() { return busy(() => B.google(state.lang)); },
  install() { if (installEvt) { installEvt.prompt(); installEvt = null; } },
  pick(id) { ui.kid = id; ls.set(kidKey(), id); },
  gate() { ui.msg = null; ui.modal = { type: "gate" }; if (!user.demo) applyReset(); },
  kids() { ui.view = "kid"; ui.edit = null; },
  close() { ui.modal = null; ui.msg = null; },
  pinForgot() {
    ui.msg = null;
    if (user.demo) { ui.modal = { type: "pinSet" }; return; }
    ui.modal = { type: "pinForgot" };
  },
  reauthPin() { return busy(async () => { await B.reauth(); ui.modal = { type: "pinDelay" }; }); },
  changePin() { ui.msg = null; ui.modal = { type: "pinSet" }; },
  signOut() { return leave(); },
  retryLoad() { startFamily(); },
  delAcc() { ui.msg = null; ui.modal = { type: "delAcc" }; },
  delDemo() { ls.del(DEMO_KEY); ls.del(DEMO_OLD); ui.modal = null; return leave(); },
  delAccGo() { return deleteAll(); },
  claim(id) {
    const kid = curKid(), x = findTask(id); if (!x || entry(kid, x)) return;
    const d = period(x), e = S.claimId(kid.id, x.id, d);
    commit([[["log", e], S.packEntry({ k: kid.id, t: x.id, d, day: today(), p: x.pts, c: x.cat })], [["off", e], DEL]]);
  },
  unclaim(id) { if (state.log.some(e => e.id === id && e.s === "p")) commit([[["off", id], true]]); },
  approve(id) { const e = state.log.find(x => x.id === id && x.s === "p"); if (e) commit([[["ok", id], e.p]]); },
  approveAll() { commit(state.log.filter(e => e.s === "p" && kidById(e.k)).map(e => [["ok", e.id], e.p])); },
  reject(id) { ACT.unclaim(id); },
  bonus(id) { const k = curKid(); commit(instant(k, "bonus:" + id, 10, id === "effort" ? "smart" : id === "helping" ? "social" : "morals")); toast(`${k.name} +10 ★`); },
  seen() { const k = curKid(); ui.modal = null; commit([[["kids", k.id, "seen"], levelOf(k).l]]); },
  buy(id) { const r = state.rewards.find(x => x.id === id); if (r) ui.modal = { type: "buy", id, icon: r.icon || "🎁", title: taskName(r), cost: r.cost }; },
  buyYes() { const m = ui.modal, k = curKid(); ui.modal = null; if (!m || k.stars < m.cost) return; commit([[["redeem", uid()], { k: k.id, title: m.title, cost: m.cost, day: today(), given: false, ask: true }]]); toast(t("bought")); },
  askYes(id) { if (state.redeem.some(x => x.id === id && x.s === "ask")) { commit([[["redeem", id, "ok"], true]]); toast(t("askOk")); } },
  askNo(id) { if (state.redeem.some(x => x.id === id && x.s === "ask")) { commit([[["redeem", id, "no"], true]]); toast(t("askBack")); } },
  given(id) { if (state.redeem.some(x => x.id === id)) commit([[["redeem", id, "given"], true]]); },
  delKid(id) { const k = kidById(id); if (k) ui.modal = { type: "delKid", id, name: k.name }; },
  delKidYes() {
    const id = ui.modal.id, ops = [[["kids", id], { gone: true }]]; ui.modal = null;
    for (const e in raw.log) if (raw.log[e].split("|")[0] === id) for (const m of ["log", "ok", "off"]) if (e in raw[m]) ops.push([[m, e], DEL]);
    for (const x in raw.redeem) if (raw.redeem[x].k === id) ops.push([["redeem", x], DEL]);
    state.custom.forEach(c => { if (c.kid === id) ops.push([["custom", c.id], { gone: true }]); });
    if (ui.kid === id) ui.kid = null;
    commit(ops);
  },
  toggleTask(id) { commit([[["hidden", id], state.hidden.includes(id) ? DEL : true]]); },
  resetTask(id) { ui.edit = null; if (state.edits[id]) commit([[["custom", id], DEL]]); toast(t("saved")); },
  editTask(id) { ui.edit = id || null; },
  editKid(id) { ui.edit = id ? "k:" + id : null; },
  editReward(id) { ui.edit = id ? "r:" + id : null; },
  delTask(id) { commit([[["custom", id], { gone: true }], ...state.log.filter(e => e.t === id && e.s === "p").map(e => [["off", e.id], true])]); },
  delReward(id) { commit([[["rewards", id], { gone: true }]]); },
  gameStart(id) { ui.game = G.newGame(id, curKid().age, state.lang); ui.gameRes = null; voice.question(); },
  gameAgain() { ui.game = G.newGame(ui.game.id, curKid().age, state.lang); ui.gameRes = null; voice.question(); },
  gameClose() { ui.game = null; ui.gameRes = null; voice.stop(); },
  g(id) {
    const [what, val] = id.split(":"), g = ui.game, before = g.picked;
    if (G.act(g, what, val) === "wait") setTimeout(() => { if (ui.game === g && g.up.length === 2) { G.act(g, "unflip"); render(); } }, 900);
    if (what === "pick" && before === null && g.picked !== null) voice.feedback();
    if (what === "next") { if (g.done) voice.stop(); else voice.question(); }
    creditGame();
  },
  gsay(id) { voice.say(id); },
  gmute() { voice.muted = !voice.muted; ls.set(MUTE_KEY, voice.muted ? "1" : ""); if (voice.muted) voice.stop(); else voice.question(); },
  say(id) {
    const [kind, key] = [id.slice(0, 1), id.slice(2)];
    const x = kind === "r" ? state.rewards.find(r => r.id === key) : findTask(key);
    if (x) speak(taskName(x));
  },
  theme() { ui.msg = null; ui.modal = { type: "theme" }; },
  themePick(id) { const th = TH.THEMES.find(x => x.id === id), k = curKid(); if (!th || !k) return; k.theme = { id: th.id, ...pickColors(th) }; ACT.themeSave(); },
  themeSave() { const k = curKid(); if (k && TH.valid(k.theme)) commit([[["kids", k.id, "theme"], { ...k.theme }]]); },
  themeReset() { const k = curKid(); if (k) commit([[["kids", k.id, "theme"], DEL]]); },
  gamesToggle() { commit([[["games", "on"], !state.games.on]]); },
  gamesCap(n) { commit([[["games", "cap"], Number(n)]]); },
  cancelReset() { commit([[["pinReset"], DEL]]); toast(t("resetCancelled")); },
  backup() {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.toBackup(raw))], { type: "application/json" }));
    a.download = `kids-rewards-${today()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
  restoreYes() { const m = ui.modal; ui.modal = null; ui.kid = null; if (m && commit(m.ops)) toast(t("restored")); }
};
function deleteAll(pw) {
  return busy(async () => {
    await B.reauth(pw);
    if (unsub) { unsub(); unsub = null; }              // stop listening so the deleted doc is not recreated
    await B.deleteAccount();
    stopFamily(); user = null; ui.phase = "auth"; ui.modal = null;
  });
}
function checkPins(f) {
  if (!/^\d{4}$/.test(f.pin || "")) { ui.msg = { text: t("pinFormat") }; return false; }
  if (f.pin !== f.pin2) { ui.msg = { text: t("pinMismatch") }; return false; }
  return true;
}
const FORM = {
  async signIn(f) { await busy(() => B.signIn(f.email.trim(), f.password)); },
  async signUp(f) {
    if (f.password !== f.password2) { ui.msg = { text: t("pwMismatch") }; return; }
    await busy(() => B.signUp((f.name || "").trim(), f.email.trim(), f.password, state.lang));
  },
  async reset(f) {
    await busy(async () => { await B.resetPassword(f.email.trim(), state.lang); ui.msg = { ok: true, text: t("resetSent") }; });
    if (ui.msg && ui.msg.ok) render();
  },
  async pinSet(f) { if (state.pinHash || !checkPins(f)) return; ui.msg = null; commit([[["pinHash"], await hashPin(f.pin)]]); toast(t("pinSaved")); },
  async pinChange(f) {
    if (!checkPins(f)) return; ui.msg = null; const h = await hashPin(f.pin);
    if (raw.pinReset) commit([[["pinReset"], DEL]]);
    commit([[["pinHash"], h]]); ui.modal = null; ui.view = "parent"; lock.clear(); toast(t("pinSaved"));
  },
  async pinDelay(f) { if (!checkPins(f)) return; ui.msg = null; commit([[["pinReset"], { hash: await hashPin(f.pin), at: NOW }]]); ui.modal = null; toast(t("resetAsked")); },
  async gate(f) {
    if (lock.left() > 0) return;
    if (await hashPin(f.pin || "") === state.pinHash) { ui.modal = null; ui.msg = null; lock.clear(); ui.view = "parent"; touched = Date.now(); window.scrollTo(0, 0); return; }
    lock.fail(); ui.msg = { text: t("pinWrong") };
  },
  async reauthPin(f) { await busy(async () => { await B.reauth(f.typed); ui.modal = { type: "pinSet" }; }); },
  async delAccGo(f) { await deleteAll(f.password); },
  kid(f) { const k = kidFields(f); if (!k) return; const id = uid(); ui.kid = id; ls.set(kidKey(), id); commit([[["kids", id], { ...k, seen: 1, base: { xp: 0, stars: 0, c: 2 } }]]); },
  kidEdit(f) {
    const old = kidById(f.id); if (!old) { ui.edit = null; return; }
    const k = kidFields(f, old); if (!k) return;
    ui.edit = null; commit(Object.entries(k).map(([key, v]) => [["kids", old.id, key], v])); toast(t("saved"));
  },
  task(f) { const title = f.title.trim(); if (!title) return; commit([[["custom", "u" + uid()], { icon: f.icon, title, cat: f.cat, pts: parseInt(f.pts, 10) || 10, type: f.type, kid: f.kid }]]); toast(t("saved")); },
  taskEdit(f) {
    const x = findTask(f.id), title = f.title.trim(); if (!title) return;
    ui.edit = null; if (!x) return;
    if (isBuilt(x.id)) {      // keep both languages unless it was renamed
      const name = title !== taskName(x) ? title : x.title || "";
      commit([[["custom", x.id], { icon: f.icon, cat: f.cat, pts: parseInt(f.pts, 10) || x.pts, type: f.type, kid: f.kid, ...(name ? { name } : {}) }]]); toast(t("saved")); return;
    }
    commit([[["custom", x.id], { icon: f.icon, title, cat: f.cat, pts: parseInt(f.pts, 10) || x.pts, type: f.type, kid: f.kid }]]); toast(t("saved"));
  },
  reward(f) { const title = f.title.trim(), cost = Math.max(10, parseInt(f.cost, 10) || 100); if (!title) return; commit([[["rewards", "u" + uid()], { icon: f.icon, title, cost }]]); toast(t("saved")); },
  rewardEdit(f) {
    const x = state.rewards.find(r => r.id === f.id), title = f.title.trim(), cost = Math.min(5000, Math.max(1, parseInt(f.cost, 10) || 0)); if (!title) return;
    ui.edit = null; if (!x) return;
    // A built-in reward keeps both languages until its name is changed.
    const names = !x.title && title === taskName(x) ? { en: x.en, ar: x.ar } : { title };
    commit([[["rewards", x.id], { icon: f.icon, ...names, cost: cost || x.cost }]]); toast(t("saved"));
  },
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const fn = ACT[b.dataset.act]; if (!fn) return;
  Promise.resolve(fn(b.dataset.id)).finally(render);
});
document.addEventListener("submit", e => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  const fn = FORM[f.dataset.form]; if (!fn) return;
  Promise.resolve(fn(Object.fromEntries(new FormData(f)))).finally(() => { if (!ui.msg || ui.msg.ok) f.reset(); render(); });
});
/* The parents' area closes by itself: 3 minutes without a touch, or a minute away from the app. */
const IDLE = 180000, AWAY = 60000;
let touched = Date.now(), leftAt = 0;
function autoLock() {
  if (ui.view !== "parent" || ui.phase !== "app" || ui.busy) return;
  if (Date.now() - touched < IDLE && !(leftAt && Date.now() - leftAt >= AWAY)) return;
  ui.view = "kid"; ui.edit = null; ui.modal = null; ui.msg = null; render(); window.scrollTo(0, 0); toast(t("autoLocked"));
}
["pointerdown", "keydown", "input", "scroll"].forEach(n => window.addEventListener(n, () => { autoLock(); touched = Date.now(); }, { passive: true, capture: true }));
document.addEventListener("visibilitychange", () => { if (document.hidden) leftAt = Date.now(); else { autoLock(); leftAt = 0; } });
setInterval(autoLock, 5000);
window.addEventListener("online", () => { if (ui.note === "offline") { ui.note = ""; render(); } });
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; render(); });

/* ---------- boot ---------- */
async function boot() {
  render();
  if (ls.get(DEMO_ON)) { enterDemo(); }
  try {
    serverOk = await Promise.race([B.init(), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 12000))]);
  } catch (e) { serverOk = false; }
  if (serverOk) {
    B.onAuth(u => {
      if (user && user.demo) return;
      if (u) { if (user && user.uid === u.uid) return; user = u; ui.msg = null; startFamily(); }
      else { if (user) stopFamily(); user = null; ui.phase = "auth"; render(); }
    });
  } else if (!user) { ui.phase = "auth"; render(); }
}
boot();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
