import { T, RANKS, CATALOG, AVATARS, ICONS, CATS, CATCOLOR, BONUS, defaults } from "./content.js";
import * as B from "./backend.js";
import * as G from "./games.js";
import * as TH from "./theme.js";

/* ---------- helpers ---------- */
const APP_VERSION = "1.2 (voice + themes)";
const LANG_KEY = "kr-lang", DEMO_KEY = "kr-demo", DEMO_ON = "kr-demo-on";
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
let state = defaults();
state.lang = ls.get(LANG_KEY) === "en" ? "en" : "ar";
const ui = { phase: "boot", view: "kid", kid: null, modal: null, authTab: "in", msg: null, busy: false, note: "", game: null, gameRes: null };
let user = null, unsub = null, deferred = false, installEvt = null, serverOk = false;
const t = k => T[state.lang][k];

function normalize(d) {
  const s = Object.assign(defaults(), d || {});
  for (const k of ["kids", "log", "custom", "hidden", "redeem", "rewards"]) if (!Array.isArray(s[k])) s[k] = [];
  if (s.lang !== "en") s.lang = "ar";
  if (typeof s.pinHash !== "string") s.pinHash = "";
  if (!s.games || typeof s.games !== "object") s.games = { on: true, cap: 30 };
  s.kids.forEach(k => { if (k && "theme" in k && !TH.valid(k.theme)) delete k.theme; });
  return s;
}
function save() {
  const cut = daysAgo(45);
  state.log = state.log.filter(e => e.s === "p" || e.day >= cut);
  state.redeem = state.redeem.filter(r => !r.given || r.day >= cut);
  ls.set(LANG_KEY, state.lang);
  if (!user) return;
  if (user.demo) { ls.set(DEMO_KEY, JSON.stringify(state)); return; }
  if (ui.phase !== "app") return;                // never write before the family's data has arrived
  B.saveFamily(user.uid, JSON.parse(JSON.stringify(state))).catch(e => {
    ui.note = e && e.code === "permission-denied" ? "denied" : "offline"; render();
  });
}

/* ---------- sessions ---------- */
const LOAD_WAIT = 15000;
let loadTimer = null;
/* The family could not be read: show it, and keep saving switched off (save() only works in phase "app"). */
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
    let saved = null; try { saved = JSON.parse(ls.get(DEMO_KEY)); } catch (e) {}
    const lang = state.lang; state = normalize(saved || { lang }); state.lang = lang;
    ui.phase = "app"; render(); return;
  }
  loadTimer = setTimeout(() => { if (ui.phase === "loading") loadFailed("timeout"); }, LOAD_WAIT);
  unsub = B.watchFamily(user.uid, (data, meta) => {
    if (meta.hasPendingWrites) return;
    if (!data) {
      if (meta.fromCache) return;                 // wait for the server before deciding the family is new
      clearTimeout(loadTimer);
      if (ui.phase !== "app") { const lang = state.lang; state = defaults(); state.lang = lang; ui.phase = "app"; save(); render(); }
      return;
    }
    clearTimeout(loadTimer);
    const inc = normalize(data);
    if (ui.phase === "app" && JSON.stringify(inc) === JSON.stringify(state)) return;
    state = inc; ls.set(LANG_KEY, state.lang);
    if (ui.phase !== "app") { ui.phase = "app"; render(); } else safeRender();
  }, err => { unsub = null; loadFailed(err && err.code); });
}
function stopFamily() {
  clearTimeout(loadTimer);
  if (unsub) { unsub(); unsub = null; }
  const lang = state.lang; state = defaults(); state.lang = lang;
  Object.assign(ui, { view: "kid", kid: null, modal: null, note: "", edit: null, authTab: "in" });
}
function enterDemo() { ls.set(DEMO_ON, "1"); user = { uid: "demo", demo: true }; startFamily(); }
async function leave() {
  if (user && user.demo) { ls.del(DEMO_ON); stopFamily(); user = null; ui.phase = "auth"; ui.msg = null; render(); return; }
  stopFamily(); user = null; ui.phase = "auth"; ui.msg = null; render();
  try { await B.signOut(); } catch (e) {}
}

/* ---------- game rules ---------- */
const needFor = l => 40 + 6 * (l - 1);
function levelInfo(xp) { let l = 1, rem = xp; while (l < 100) { const n = needFor(l); if (rem < n) return { l, rem, need: n }; rem -= n; l++; } return { l: 100, rem: 0, need: 0 }; }
const rankOf = l => { let r = RANKS[0]; for (const x of RANKS) if (l >= x[0]) r = x; return state.lang === "en" ? r[1] : r[2]; };
const rankAt = l => { const r = RANKS.find(x => x[0] === l); return r ? (state.lang === "en" ? r[1] : r[2]) : ""; };
const kidById = id => state.kids.find(k => k.id === id);
const curKid = () => kidById(ui.kid) || state.kids[0];
function tasksFor(kid, all) {
  const cat = CATALOG.filter(c => kid.age >= c.lo && kid.age <= c.hi && (all || !state.hidden.includes(c.id)));
  return cat.concat(state.custom.filter(c => c.kid === "all" || c.kid === kid.id));
}
const findTask = id => CATALOG.find(c => c.id === id) || state.custom.find(c => c.id === id);
const taskName = x => x.title || x[state.lang];
const period = task => task.type === "side" ? weekKey() : today();
const entry = (kid, task) => state.log.find(e => e.k === kid.id && e.t === task.id && (e.d === period(task) || e.day === today()));
function award(kid, pts) {
  const before = levelInfo(kid.xp).l; kid.xp += pts; kid.stars += pts;
  const after = levelInfo(kid.xp).l; if (after > before) kid.stars += 10 * (after - before);
}
function streak(kid) {
  const days = new Set(state.log.filter(e => e.k === kid.id && e.s === "a" && !e.t.startsWith("game:")).map(e => e.day));
  let n = 0, i = days.has(today()) ? 0 : 1; while (days.has(daysAgo(i))) { n++; i++; } return n;
}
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
    state.log.push({ id: uid(), k: kid.id, t: "game:" + g.id, d: today(), day: today(), s: "a", p: stars, c: cat });
    award(kid, stars); save();
  }
}
function gameCorner(kid) {
  if (!state.games.on) return "";
  const got = gameStarsToday(kid), cap = state.games.cap;
  return `<section class="card corner"><h2>${gt("corner")} <small>${cap > 0 ? gt("cornerSub")(Math.min(got, cap), cap) : gt("cornerOff")}</small></h2>
   <div class="gtiles">${G.GAMES.map(x => `<button class="gtile" data-act="gameStart" data-id="${x.id}"><span>${x.icon}</span>${gt(x.id)}</button>`).join("")}</div></section>`;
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
  return vs.find(v => norm(v) === lang.toLowerCase() && /google|natural|online/i.test(v.name))
    || vs.find(v => norm(v) === lang.toLowerCase()) || vs.find(v => norm(v).startsWith(base)) || null;
}
const sayBtn = (id, name) => `<button type="button" class="say" data-act="say" data-id="${esc(id)}" aria-label="${esc(t("listen")(name))}" title="${esc(t("listen")(name))}">🔊</button>`;
function speak(text) {
  if (!synth) { toast(t("noVoice")); return; }
  try {
    const lang = state.lang === "ar" ? "ar-SA" : "en-US", u = new SpeechSynthesisUtterance(text);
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
function themeInput(e, commit) {
  const el = e.target.closest && e.target.closest("[data-theme-key]"); if (!el) return;
  const k = curKid(); if (!k) return;
  k.theme = Object.assign({}, pickColors(TH.colorsOf(k.theme)), { id: "custom", [el.dataset.themeKey]: el.value.toUpperCase() });
  TH.apply(k.theme);
  if (commit) { save(); render(); }
}
document.addEventListener("input", e => themeInput(e, false));
document.addEventListener("change", e => themeInput(e, true));

/* ---------- views ---------- */
function header() {
  const inApp = ui.phase === "app" && state.pinHash && state.kids.length;
  const install = installEvt ? `<button class="btn small" data-act="install">${t("install")}</button>` : "";
  return `<header class="top"><div class="brand"><i aria-hidden="true">★</i>${t("brand")}</div>
  ${install}<button class="btn small" data-act="lang" lang="${state.lang === "ar" ? "en" : "ar"}">${t("langBtn")}</button>
  ${inApp ? (ui.view === "parent" ? `<button class="btn small sun" data-act="kids">${t("backKids")}</button>` : `<button class="btn small" data-act="theme">🎨 ${t("themeBtn")}</button><button class="btn small" data-act="gate">🔒 ${t("parents")}</button>`) : ""}
  </header>
  ${user && user.demo && ui.phase === "app" ? `<p class="note">${t("demoBadge")}</p>` : ""}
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
  return `<nav class="kids">${state.kids.map(k => `<button class="chip" data-act="pick" data-id="${k.id}" aria-pressed="${k.id === cur.id}"><span>${k.avatar}</span>${esc(k.name)}</button>`).join("")}</nav>`;
}
/* Add a task, or edit one the parent added (x). */
function taskForm(x) {
  const opt = (arr, f) => arr.map(f).join(""), sel = c => c ? "selected" : "", v = x || { cat: CATS[0], pts: 10, type: "main", kid: "all" };
  const icons = x && !ICONS.includes(x.icon) ? [x.icon, ...ICONS] : ICONS, pts = [5, 10, 15, 20, 25, 30, 40, 50];
  return `<form class="form" data-form="${x ? "taskEdit" : "task"}" ${x ? `data-key="${esc(x.id)}"` : ""}>
    ${x ? `<input type="hidden" name="id" value="${esc(x.id)}">` : ""}
    <label>${t("title")}<input name="title" required maxlength="60" autocomplete="off" value="${esc(v.title)}"></label>
    <label>${t("icon")}<select name="icon">${opt(icons, i => `<option ${sel(i === v.icon)}>${esc(i)}</option>`)}</select></label>
    <label>${t("category")}<select name="cat">${opt(CATS, c => `<option value="${c}" ${sel(c === v.cat)}>${t(c)}</option>`)}</select></label>
    <label>${t("points")}<select name="pts">${opt(pts, p => `<option ${sel(p === v.pts)}>${p}</option>`)}</select></label>
    <label>${t("type")}<select name="type"><option value="main" ${sel(v.type === "main")}>${t("main")}</option><option value="side" ${sel(v.type === "side")}>${t("sideT")}</option></select></label>
    <label>${t("forWho")}<select name="kid"><option value="all">${t("everyone")}</option>${opt(state.kids, k => `<option value="${k.id}" ${sel(k.id === v.kid)}>${esc(k.name)}</option>`)}</select></label>
    <button class="btn sun" type="submit">${t(x ? "save" : "add")}</button>${x ? `<button class="btn" type="button" data-act="editTask" data-id="">${t("cancel")}</button>` : ""}</form>`;
}
function kidForm() {
  return `<form class="form" data-form="kid">
   <label>${t("name")}<input name="name" required maxlength="20" autocomplete="off"></label>
   <label>${t("age")}<input name="age" type="number" min="3" max="12" required inputmode="numeric"></label>
   <div class="pick" role="radiogroup" aria-label="${t("avatar")}">${AVATARS.map((a, i) => `<label><input type="radio" name="avatar" value="${a}" ${i === 0 ? "checked" : ""}><span>${a}</span></label>`).join("")}</div>
   <button class="btn sun" type="submit">${t("addChild")}</button></form>`;
}
function onboarding() {
  if (!state.pinHash) return `<section class="card"><h1 class="h-xl">${t("pinSetTitle")}</h1><p>${t("pinSetSub")}</p>${pinForm("pinSet")}</section>`;
  return `<section class="card"><h1 class="h-xl">${t("welcome")}</h1><p>${t("welcomeSub")}</p>${kidForm()}</section>`;
}
function trail(kid, L) {
  const from = Math.max(1, L - 2), to = Math.min(100, L + 8); let h = "";
  for (let i = from; i <= to; i++) {
    const mile = i % 10 === 0, cls = ["stop", i < L ? "done" : i === L ? "now" : "", mile ? "mile" : ""].join(" ");
    h += `<li class="${cls}"><span class="dot">${i === L ? kid.avatar : i}</span><b>${i === L ? `${t("lvlShort")} ${i}` : mile ? rankAt(i) : ""}</b></li>`;
  }
  if (to < 100) h += `<li class="gap" aria-hidden="true">···</li><li class="stop mile"><span class="dot">100</span><b>${t("crown")}</b></li>`;
  return `<section class="card"><h2>${t("trail")}</h2><div class="trail"><ol>${h}</ol></div></section>`;
}
function taskRow(kid, x) {
  const e = entry(kid, x), st = e ? e.s : "";
  const act = st === "a" ? `<span class="state">✓ ${t("approved")}</span>`
    : st === "p" ? `<span class="state">⏳ ${t("waiting")}</span><button class="btn ghost small" data-act="unclaim" data-id="${e.id}">${t("undo")}</button>`
    : `<button class="btn ${x.type === "side" ? "grape" : "sun"}" data-act="claim" data-id="${x.id}">${t("done")}</button>`;
  return `<li class="task ${st === "a" ? "ok" : st === "p" ? "wait" : ""}"><span class="ico">${x.icon}</span>
   <div><h3>${esc(taskName(x))}</h3><div class="meta"><span class="pill c-${x.cat}">${t(x.cat)}</span><span class="pts">+${x.pts} ★</span></div></div>
   <div class="act">${act}</div>${sayBtn("t:" + x.id, taskName(x))}</li>`;
}
function kidView() {
  const kid = curKid(), li = levelInfo(kid.xp), all = tasksFor(kid), main = all.filter(x => x.type === "main"), side = all.filter(x => x.type === "side");
  const doneN = main.filter(x => { const e = entry(kid, x); return e && e.s === "a"; }).length, pct = li.need ? Math.round(li.rem / li.need * 100) : 100;
  return `${kidChips()}
  <section class="card hero"><div class="avatar">${kid.avatar}</div>
   <div class="hero-top"><div><h1>${esc(kid.name)}</h1><div class="rank">${rankOf(li.l)}</div></div>
    <div class="lvl"><small>${t("level")}</small>${li.l}</div></div>
   <div class="bar"><div class="track"><div class="fill" style="width:${pct}%"></div></div><p>${li.need ? t("toNext")(li.rem, li.need) : t("top")}</p></div>
   <div class="stats"><span class="stat">★ ${kid.stars} ${t("stars")}</span><span class="stat">🔥 ${streak(kid)} ${t("streak")}</span></div>
  </section>
  ${trail(kid, li.l)}
  <section class="card"><h2>${t("today")} <small>${t("todaySub")(doneN, main.length)}</small></h2><ul class="tasks">${main.map(x => taskRow(kid, x)).join("")}</ul></section>
  <section class="card side"><h2>${t("side")} <small>${t("sideSub")}</small></h2><ul class="tasks">${side.map(x => taskRow(kid, x)).join("")}</ul></section>
  ${gameCorner(kid)}
  <section class="card"><h2>${t("shop")} <small>${t("shopSub")}</small></h2><div class="shop">${state.rewards.map(r => {
    const short = r.cost - kid.stars;
    return `<div class="prize"><div class="ttl"><span class="ico">${r.icon || "🎁"}</span>${sayBtn("r:" + r.id, taskName(r))}</div><h3>${esc(taskName(r))}</h3><span class="pts">★ ${r.cost}</span>
    ${short > 0 ? `<span class="muted">${t("need")(short)}</span>` : `<button class="btn leaf small" data-act="buy" data-id="${r.id}">${t("get")}</button>`}</div>`;
  }).join("")}</div></section>`;
}
function logName(e) { if (e.t.startsWith("game:")) return `🎮 ${gt(e.t.slice(5))}`; if (e.t.startsWith("bonus:")) return `${t("bonusLog")}: ${t(e.t.slice(6))}`; const x = findTask(e.t); return x ? taskName(x) : "—"; }
function parentView() {
  const kid = curKid(), pend = state.log.filter(e => e.s === "p" && kidById(e.k)), due = state.redeem.filter(r => !r.given && kidById(r.k));
  const since = daysAgo(6), opt = (arr, f) => arr.map(f).join("");
  return `
  <section class="card"><h2>${t("approvals")}</h2>
   ${pend.length ? pend.map(e => { const k = kidById(e.k); return `<div class="row"><span class="big-ico">${k.avatar}</span><div class="grow"><strong>${esc(k.name)}</strong><br>${esc(logName(e))} <span class="pts">+${e.p} ★</span></div>
    <button class="btn leaf small" data-act="approve" data-id="${e.id}">${t("approve")}</button><button class="btn small" data-act="reject" data-id="${e.id}">${t("reject")}</button></div>`; }).join("")
    + (pend.length > 1 ? `<p><button class="btn sun" data-act="approveAll">${t("approveAll")}</button></p>` : "") : `<p class="muted">${t("noApprovals")}</p>`}
  </section>
  ${due.length ? `<section class="card"><h2>${t("deliver")}</h2>${due.map(r => { const k = kidById(r.k); return `<div class="row"><span class="big-ico">${k.avatar}</span><div class="grow"><strong>${esc(k.name)}</strong><br>${esc(r.title)}</div><button class="btn small leaf" data-act="given" data-id="${r.id}">${t("given")}</button></div>`; }).join("")}</section>` : ""}
  <section class="card"><h2>${t("bonus")} <small>${t("bonusSub")}</small></h2>${kidChips()}
   <div class="row">${BONUS.map(b => `<button class="btn small" data-act="bonus" data-id="${b}">${t(b)} +10 ★</button>`).join("")}</div></section>
  <section class="card"><h2>${t("week")} <small>${t("weekSub")}</small></h2>
   ${state.kids.map(k => { const sums = {}; CATS.forEach(c => sums[c] = 0); state.log.forEach(e => { if (e.k === k.id && e.s === "a" && e.day >= since && sums[e.c] !== undefined) sums[e.c] += e.p; });
    const max = Math.max(50, ...Object.values(sums));
    return `<div class="row block"><strong>${k.avatar} ${esc(k.name)}</strong>${CATS.map(c => `<div class="meter"><span>${t(c)}</span><div><i style="width:${sums[c] / max * 100}%;background:${CATCOLOR[c]}"></i></div><span>${sums[c]}</span></div>`).join("")}</div>`; }).join("")}
  </section>
  <section class="card"><h2>${t("children")}</h2>
   ${state.kids.map(k => `<div class="row"><span class="big-ico">${k.avatar}</span><div class="grow"><strong>${esc(k.name)}</strong> · ${k.age} ${t("years")}<br><span class="muted">${t("level")} ${levelInfo(k.xp).l} · ★ ${k.stars}</span></div><button class="btn small" data-act="delKid" data-id="${k.id}">${t("remove")}</button></div>`).join("")}
   <details><summary>${t("addChild")}</summary>${kidForm()}</details></section>
  <section class="card"><h2>${t("tasksFor")(esc(kid.name))} <small>${t("tasksSub")}</small></h2>
   ${tasksFor(kid, true).map(x => { const custom = !!x.title, off = state.hidden.includes(x.id);
    if (custom && ui.edit === x.id) return `<div class="row block editing">${taskForm(x)}</div>`;
    return `<div class="row"><span>${x.icon}</span><div class="grow">${esc(taskName(x))} <span class="muted">· ${t(x.type === "side" ? "sideT" : "main")} · +${x.pts}</span></div>
    ${custom ? `<button class="btn small" data-act="editTask" data-id="${x.id}">${t("edit")}</button><button class="btn small" data-act="delTask" data-id="${x.id}">${t("del")}</button>` : `<button class="btn small ${off ? "" : "sun"}" data-act="toggleTask" data-id="${x.id}" aria-pressed="${!off}">${t(off ? "off" : "on")}</button>`}</div>`; }).join("")}
   <details><summary>${t("newTask")}</summary>${taskForm()}</details></section>
  <section class="card"><h2>${t("rewards")}</h2>
   ${state.rewards.map(r => `<div class="row"><span>${r.icon || "🎁"}</span><div class="grow">${esc(taskName(r))} <span class="muted">· ★ ${r.cost}</span></div><button class="btn small" data-act="delReward" data-id="${r.id}">${t("del")}</button></div>`).join("")}
   <details><summary>${t("newReward")}</summary><form class="form" data-form="reward">
    <label>${t("title")}<input name="title" required maxlength="60" autocomplete="off"></label>
    <label>${t("cost")}<input name="cost" type="number" min="10" max="5000" step="10" value="100" required></label>
    <button class="btn sun" type="submit">${t("add")}</button></form></details></section>
  <section class="card"><h2>🎮 ${t("gamesSet")} <small>${t("gamesSetSub")}</small></h2>
   <div class="row"><div class="grow">${t("gamesOn")}</div><button class="btn small ${state.games.on ? "sun" : ""}" data-act="gamesToggle" aria-pressed="${state.games.on}">${t(state.games.on ? "on" : "off")}</button></div>
   <div class="row caprow"><div class="grow">${t("gamesCap")}</div>${[0, 10, 20, 30, 50].map(n => `<button class="btn small ${state.games.cap === n ? "sun" : ""}" data-act="gamesCap" data-id="${n}" aria-pressed="${state.games.cap === n}">${n === 0 ? t("noStars") : n}</button>`).join("")}</div></section>
  <section class="card"><h2>${t("tips")}</h2><ul class="tips">${t("tipList").map(x => `<li>${x}</li>`).join("")}</ul></section>
  <section class="card"><h2>${t("account")}</h2>
   <p>${user.demo ? t("demoBadge") : `${t("signedInAs")} <bdi dir="ltr">${esc(user.email || user.displayName || "")}</bdi>`}</p>
   <div class="row"><button class="btn small" data-act="changePin">${t("changePin")}</button>
    <button class="btn small" data-act="signOut">${t(user.demo ? "leaveDemo" : "signOut")}</button>
    <button class="btn small danger" data-act="delAcc">${t("deleteAcc")}</button></div>
   <p><a href="privacy.html">${t("privacy")}</a> · <span class="muted">v${APP_VERSION}</span></p></section>`;
}
function modalHTML() {
  if (ui.game) return `<div class="gwrap" role="dialog" aria-modal="true"><div class="gin">${G.view(ui.game, state.lang, ui.gameRes || {}, ui.game.id === "choices" ? { on: !voice.muted } : null)}</div></div>`;
  let m = ui.modal;
  if (!m && ui.phase === "app" && ui.view === "kid" && state.kids.length) { const k = curKid(), l = levelInfo(k.xp).l; if (l > (k.seen || 1)) m = { type: "up", level: l }; }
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
  if (m.type === "pinSet") body = `<h2>${t("pinSetTitle")}</h2>${pinForm("pinChange")}<button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "delAcc") body = user.demo
    ? `<h2>${t("deleteAcc")}</h2><p>${t("deleteDemoAsk")}</p><div class="two"><button class="btn danger" data-act="delDemo">${t("deleteForever")}</button><button class="btn sun" data-act="close">${t("cancel")}</button></div>`
    : `<h2>${t("deleteAcc")}</h2><p>${t("deleteAsk")}</p>${err}${B.googleOnly(user) ? `<button class="btn danger" data-act="delAccGo">${t("deleteForever")}</button>`
      : `<form class="stack" data-form="delAccGo"><input name="password" type="password" required autocomplete="current-password" placeholder="${t("password")}" aria-label="${t("password")}" dir="ltr"><button class="btn danger" type="submit" ${ui.busy ? "disabled" : ""}>${t("deleteForever")}</button></form>`}
      <button class="btn ghost" data-act="close">${t("cancel")}</button>`;
  if (m.type === "up") body = `<h2>${t("levelUp")}</h2><div class="big">${m.level}</div><p>${rankOf(m.level)}<br>${t("levelUpSub")(m.level)}</p><button class="btn sun" data-act="seen">${t("hooray")}</button>`;
  if (m.type === "buy") body = `<h2>${m.icon}</h2><p>${esc(t("buyAsk")(m.title, m.cost))}</p><div class="two"><button class="btn leaf" data-act="buyYes">${t("yes")}</button><button class="btn" data-act="close">${t("no")}</button></div>`;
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
  lang() { state.lang = state.lang === "ar" ? "en" : "ar"; ls.set(LANG_KEY, state.lang); if (ui.phase === "app") save(); },
  tab(id) { ui.authTab = id; ui.msg = null; },
  demo() { ui.msg = null; enterDemo(); },
  google() { return busy(() => B.google(state.lang)); },
  install() { if (installEvt) { installEvt.prompt(); installEvt = null; } },
  pick(id) { ui.kid = id; ls.set(kidKey(), id); },
  gate() { ui.msg = null; ui.modal = { type: "gate" }; },
  kids() { ui.view = "kid"; ui.edit = null; },
  close() { ui.modal = null; ui.msg = null; },
  pinForgot() {
    ui.msg = null;
    if (user.demo) { ui.modal = { type: "pinSet" }; return; }
    ui.modal = { type: "pinForgot" };
  },
  reauthPin() { return busy(async () => { await B.reauth(); ui.modal = { type: "pinSet" }; }); },
  changePin() { ui.msg = null; ui.modal = { type: "pinSet" }; },
  signOut() { return leave(); },
  retryLoad() { startFamily(); },
  delAcc() { ui.msg = null; ui.modal = { type: "delAcc" }; },
  delDemo() { ls.del(DEMO_KEY); ui.modal = null; return leave(); },
  delAccGo() { return deleteAll(); },
  claim(id) { const kid = curKid(), x = findTask(id); if (!x || entry(kid, x)) return; state.log.push({ id: uid(), k: kid.id, t: x.id, d: period(x), day: today(), s: "p", p: x.pts, c: x.cat }); save(); },
  unclaim(id) { state.log = state.log.filter(e => !(e.id === id && e.s === "p")); save(); },
  approve(id) { const e = state.log.find(x => x.id === id && x.s === "p"); if (!e) return; const k = kidById(e.k); e.s = "a"; if (k) award(k, e.p); save(); },
  approveAll() { state.log.filter(e => e.s === "p").forEach(e => { const k = kidById(e.k); if (k) { e.s = "a"; award(k, e.p); } }); save(); },
  reject(id) { ACT.unclaim(id); },
  bonus(id) { const k = curKid(); state.log.push({ id: uid(), k: k.id, t: "bonus:" + id, d: today(), day: today(), s: "a", p: 10, c: id === "effort" ? "smart" : id === "helping" ? "social" : "morals" }); award(k, 10); save(); toast(`${k.name} +10 ★`); },
  seen() { const k = curKid(); k.seen = levelInfo(k.xp).l; ui.modal = null; save(); },
  buy(id) { const r = state.rewards.find(x => x.id === id); if (r) ui.modal = { type: "buy", id, icon: r.icon || "🎁", title: taskName(r), cost: r.cost }; },
  buyYes() { const m = ui.modal, k = curKid(); ui.modal = null; if (!m || k.stars < m.cost) return; k.stars -= m.cost; state.redeem.push({ id: uid(), k: k.id, title: m.title, cost: m.cost, day: today(), given: false }); save(); toast(t("bought")); },
  given(id) { const r = state.redeem.find(x => x.id === id); if (r) { r.given = true; save(); } },
  delKid(id) { const k = kidById(id); if (k) ui.modal = { type: "delKid", id, name: k.name }; },
  delKidYes() { const id = ui.modal.id; ui.modal = null; state.kids = state.kids.filter(k => k.id !== id); state.log = state.log.filter(e => e.k !== id); state.redeem = state.redeem.filter(e => e.k !== id); state.custom = state.custom.filter(c => c.kid !== id); if (ui.kid === id) ui.kid = null; save(); },
  toggleTask(id) { state.hidden = state.hidden.includes(id) ? state.hidden.filter(x => x !== id) : state.hidden.concat(id); save(); },
  editTask(id) { ui.edit = id || null; },
  delTask(id) { state.custom = state.custom.filter(c => c.id !== id); state.log = state.log.filter(e => !(e.t === id && e.s === "p")); save(); },
  delReward(id) { state.rewards = state.rewards.filter(r => r.id !== id); save(); },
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
  themePick(id) { const th = TH.THEMES.find(x => x.id === id), k = curKid(); if (!th || !k) return; k.theme = { id: th.id, ...pickColors(th) }; save(); },
  themeReset() { const k = curKid(); if (k) { delete k.theme; save(); } },
  gamesToggle() { state.games.on = !state.games.on; save(); },
  gamesCap(n) { state.games.cap = Number(n); save(); }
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
  async pinSet(f) { if (!checkPins(f)) return; ui.msg = null; state.pinHash = await hashPin(f.pin); save(); toast(t("pinSaved")); },
  async pinChange(f) { if (!checkPins(f)) return; ui.msg = null; state.pinHash = await hashPin(f.pin); ui.modal = null; ui.view = "parent"; lock.clear(); save(); toast(t("pinSaved")); },
  async gate(f) {
    if (lock.left() > 0) return;
    if (await hashPin(f.pin || "") === state.pinHash) { ui.modal = null; ui.msg = null; lock.clear(); ui.view = "parent"; window.scrollTo(0, 0); return; }
    lock.fail(); ui.msg = { text: t("pinWrong") };
  },
  async reauthPin(f) { await busy(async () => { await B.reauth(f.typed); ui.modal = { type: "pinSet" }; }); },
  async delAccGo(f) { await deleteAll(f.password); },
  kid(f) { const age = Math.min(12, Math.max(3, parseInt(f.age, 10) || 3)), name = f.name.trim(); if (!name) return; const k = { id: uid(), name, age, avatar: f.avatar || AVATARS[0], xp: 0, stars: 0, seen: 1 }; state.kids.push(k); ui.kid = k.id; ls.set(kidKey(), k.id); save(); },
  task(f) { const title = f.title.trim(); if (!title) return; state.custom.push({ id: "u" + uid(), icon: f.icon, title, cat: f.cat, pts: parseInt(f.pts, 10) || 10, type: f.type, kid: f.kid }); save(); toast(t("saved")); },
  taskEdit(f) {
    const x = state.custom.find(c => c.id === f.id), title = f.title.trim(); if (!title) return;
    ui.edit = null; if (!x) return;
    Object.assign(x, { icon: f.icon, title, cat: f.cat, pts: parseInt(f.pts, 10) || x.pts, type: f.type, kid: f.kid }); save(); toast(t("saved"));
  },
  reward(f) { const title = f.title.trim(), cost = Math.max(10, parseInt(f.cost, 10) || 100); if (!title) return; state.rewards.push({ id: "u" + uid(), icon: "🎁", title, cost }); state.rewards.sort((a, b) => a.cost - b.cost); save(); toast(t("saved")); }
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
